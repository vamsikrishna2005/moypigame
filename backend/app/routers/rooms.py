import time
from typing import Dict, Tuple
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from app.database import get_db, SessionLocal
from app.models import User
from app.routers.auth import get_current_user
from app.schemas import CreateRoomRequest, AddBotRequest, RebuyRequest
from app.multiplayer.manager import manager
from app.engine.table import PlayerStatus
from app.services.chip_service import rebuy_at_table, cash_out_from_table

router = APIRouter(prefix="/api/rooms", tags=["rooms"])

# Recent create-room deduplication cache: key -> (timestamp, room_code)
_recent_room_creates: Dict[Tuple[str, str], Tuple[float, str]] = {}


def _room_payload(room) -> dict:
    return {
        "room_code": room.room_code,
        "room_name": room.room_name,
        "game_mode": room.game_mode,
        "host_id": room.host_id,
        "max_players": room.max_players,
        "min_players": room.min_players,
        "player_count": len(room.game.players),
        "small_blind": room.small_blind,
        "big_blind": room.big_blind,
        "min_buy_in": room.min_buy_in,
        "max_buy_in": room.max_buy_in,
        "turn_timeout_seconds": room.turn_timeout_seconds,
        "is_started": room.is_started,
    }


@router.post("/create")
def create_room(req: CreateRoomRequest, current_user: User = Depends(get_current_user)):
    clean_name = req.room_name.strip()
    now = time.time()

    # Deduplicate rapid double-clicks or repeated identical create requests within 3s
    dedupe_key = (
        current_user.id,
        req.client_request_id or f"{clean_name}:{req.game_mode}"
    )
    prev = _recent_room_creates.get(dedupe_key)
    if prev and (now - prev[0] < 3.0):
        existing_room = manager.rooms.get(prev[1])
        if existing_room and not existing_room.is_closed:
            return _room_payload(existing_room)

    room = manager.create_room(
        host_id=current_user.id,
        room_name=clean_name,
        game_mode=req.game_mode,
        max_players=req.max_players,
        small_blind=req.small_blind,
        big_blind=max(req.small_blind * 2, req.big_blind),
        starting_chips=req.starting_chips,
        turn_timeout_seconds=req.turn_timeout_seconds,
        min_buy_in=req.min_buy_in,
        max_buy_in=max(req.min_buy_in, req.max_buy_in)
    )
    # Seat creator as host (bankroll buy-in reconciled on WS join_seat)
    room.add_human_player(current_user.id, current_user.username, avatar=current_user.avatar)
    manager.sync_room_in_db(room)
    _recent_room_creates[dedupe_key] = (now, room.room_code)
    return _room_payload(room)


@router.post("/singleplayer")
def create_single_player_room(req: CreateRoomRequest, current_user: User = Depends(get_current_user)):
    room = manager.create_room(
        host_id=current_user.id,
        room_name="Single Player Arena",
        game_mode="practice" if req.game_mode == "practice" else "cash",
        max_players=6,
        small_blind=req.small_blind,
        big_blind=max(req.small_blind * 2, req.big_blind),
        starting_chips=req.starting_chips,
        turn_timeout_seconds=req.turn_timeout_seconds,
        min_buy_in=req.min_buy_in,
        max_buy_in=max(req.min_buy_in, req.max_buy_in)
    )
    room.setup_single_player_table(current_user.id, current_user.username)
    room.start_game()
    manager.sync_room_in_db(room)
    return {
        **_room_payload(room),
        "initial_state": room.get_room_state_for(current_user.id)
    }


@router.get("/list")
def list_rooms(current_user: User = Depends(get_current_user)):
    return [
        {
            "room_code": r.room_code,
            "room_name": r.room_name,
            "host_id": r.host_id,
            "game_mode": r.game_mode,
            "player_count": len(r.game.players),
            "max_players": r.max_players,
            "min_players": r.min_players,
            "small_blind": r.game.small_blind,
            "big_blind": r.game.big_blind,
            "min_buy_in": r.min_buy_in,
            "max_buy_in": r.max_buy_in,
            "turn_timeout_seconds": r.turn_timeout_seconds,
            "is_started": r.is_started,
            "status": "playing" if r.is_started else "waiting",
        }
        for r in manager.rooms.values()
        if not r.is_closed
    ]


@router.get("/{room_code}")
def get_room(room_code: str, current_user: User = Depends(get_current_user)):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room or room.is_closed:
        raise HTTPException(status_code=404, detail="Room not found")
    return room.get_room_state_for(current_user.id)


@router.post("/{room_code}/add_bot")
async def add_bot_to_room(room_code: str, req: AddBotRequest, current_user: User = Depends(get_current_user)):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room or room.is_closed:
        raise HTTPException(status_code=404, detail="Room not found")
    if room.host_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the room host can add bots.")
    async with room.get_lock():
        if len(room.game.players) >= room.max_players:
            raise HTTPException(status_code=400, detail="Table is already full.")
        bot = room.add_bot_player(personality=req.personality, seat_number=req.seat_number)
        manager.sync_room_in_db(room)
        await manager.broadcast_room_state(code)
    return {"status": "ok", "bot": bot.to_dict()}


@router.post("/{room_code}/rebuy")
async def rebuy_chips_at_room(
    room_code: str,
    req: RebuyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room or room.is_closed:
        raise HTTPException(status_code=404, detail="Room not found")
    if room.game_mode == "tournament":
        raise HTTPException(status_code=400, detail="Rebuy is not permitted in Tournament Mode.")

    async with room.get_lock():
        player = room.game.get_player(current_user.id)
        if not player:
            raise HTTPException(status_code=400, detail="You are not seated at this table.")

        try:
            added, bankroll = rebuy_at_table(
                db=db,
                user_id=current_user.id,
                room_code=code,
                current_table_chips=player.chips,
                add_amount=req.amount,
                max_buy_in=room.max_buy_in,
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

        player.chips += added
        if player.status == PlayerStatus.ELIMINATED and (not room.is_started or room.game.street.value == "completed"):
            player.status = PlayerStatus.ACTIVE

        await manager.broadcast_room_state(code)

    return {
        "status": "ok",
        "added": added,
        "table_chips": player.chips,
        "bankroll_chips": bankroll
    }


@router.post("/{room_code}/close")
async def close_room_endpoint(
    room_code: str,
    current_user: User = Depends(get_current_user),
):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room or room.is_closed:
        raise HTTPException(status_code=404, detail="Room not found")
    if room.host_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the host can close the table.")

    async with room.get_lock():
        db = SessionLocal()
        try:
            for p in list(room.game.players):
                if not p.is_ai and p.id in room.charged_buy_ins:
                    cash_out_from_table(db, p.id, code, p.chips)
                    room.charged_buy_ins.discard(p.id)
        finally:
            db.close()

        await manager.broadcast_event(code, {
            "type": "table_closed",
            "message": "The host has closed this table. All chips were returned to your wallet."
        })
        manager.close_room(code)

    return {"status": "ok", "room_code": code}
