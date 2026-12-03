from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.routers.auth import get_current_user
from app.schemas import CreateRoomRequest, AddBotRequest, RebuyRequest
from app.multiplayer.manager import manager
from app.engine.table import PlayerStatus
from app.services.chip_service import rebuy_at_table

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


@router.post("/create")
def create_room(req: CreateRoomRequest, current_user: User = Depends(get_current_user)):
    room = manager.create_room(
        host_id=current_user.id,
        room_name=req.room_name.strip(),
        game_mode=req.game_mode,
        max_players=req.max_players,
        small_blind=req.small_blind,
        big_blind=max(req.small_blind * 2, req.big_blind),
        starting_chips=req.starting_chips,
        turn_timeout_seconds=req.turn_timeout_seconds,
        min_buy_in=req.min_buy_in,
        max_buy_in=max(req.min_buy_in, req.max_buy_in)
    )
    # Add host as player (bankroll buy-in is reconciled atomically when taking seat on WS)
    room.add_human_player(current_user.id, current_user.username)
    return {
        "room_code": room.room_code,
        "room_name": room.room_name,
        "game_mode": room.game_mode,
        "host_id": room.host_id,
        "small_blind": room.small_blind,
        "big_blind": room.big_blind,
        "min_buy_in": room.min_buy_in,
        "max_buy_in": room.max_buy_in,
        "turn_timeout_seconds": room.turn_timeout_seconds
    }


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
    # Automatically setup 5 distinct bots + Hero
    room.setup_single_player_table(current_user.id, current_user.username)
    room.start_game()
    return {
        "room_code": room.room_code,
        "room_name": room.room_name,
        "game_mode": room.game_mode,
        "host_id": room.host_id,
        "initial_state": room.get_room_state_for(current_user.id)
    }


@router.get("/list")
def list_rooms(current_user: User = Depends(get_current_user)):
    return [
        {
            "room_code": r.room_code,
            "room_name": r.room_name,
            "game_mode": r.game_mode,
            "player_count": len(r.game.players),
            "max_players": r.max_players,
            "small_blind": r.game.small_blind,
            "big_blind": r.game.big_blind,
            "min_buy_in": r.min_buy_in,
            "max_buy_in": r.max_buy_in,
            "turn_timeout_seconds": r.turn_timeout_seconds,
            "is_started": r.is_started
        }
        for r in manager.rooms.values()
    ]


@router.get("/{room_code}")
def get_room(room_code: str, current_user: User = Depends(get_current_user)):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    return room.get_room_state_for(current_user.id)


@router.post("/{room_code}/add_bot")
def add_bot_to_room(room_code: str, req: AddBotRequest, current_user: User = Depends(get_current_user)):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    if room.host_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the room host can add bots.")
    bot = room.add_bot_player(personality=req.personality, seat_number=req.seat_number)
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
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    if room.game_mode == "tournament":
        raise HTTPException(status_code=400, detail="Rebuy is not permitted in Tournament Mode.")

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
