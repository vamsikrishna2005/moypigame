from fastapi import APIRouter, HTTPException
from app.schemas import CreateRoomRequest, AddBotRequest
from app.multiplayer.manager import manager

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


@router.post("/create")
def create_room(req: CreateRoomRequest):
    room = manager.create_room(
        host_id=req.host_id,
        room_name=req.room_name,
        game_mode=req.game_mode,
        max_players=req.max_players,
        small_blind=req.small_blind,
        big_blind=req.big_blind,
        starting_chips=req.starting_chips
    )
    # Add host as player
    room.add_human_player(req.host_id, req.host_name)
    return {
        "room_code": room.room_code,
        "room_name": room.room_name,
        "game_mode": room.game_mode,
        "host_id": room.host_id
    }


@router.post("/singleplayer")
def create_single_player_room(req: CreateRoomRequest):
    room = manager.create_room(
        host_id=req.host_id,
        room_name="Single Player Arena",
        game_mode="practice" if req.game_mode == "practice" else "cash",
        max_players=6,
        small_blind=req.small_blind,
        big_blind=req.big_blind,
        starting_chips=req.starting_chips
    )
    # Automatically setup 5 distinct bots + Hero
    room.setup_single_player_table(req.host_id, req.host_name)
    room.start_game()
    return {
        "room_code": room.room_code,
        "room_name": room.room_name,
        "game_mode": room.game_mode,
        "host_id": room.host_id,
        "initial_state": room.get_room_state_for(req.host_id)
    }


@router.get("/list")
def list_rooms():
    return [
        {
            "room_code": r.room_code,
            "room_name": r.room_name,
            "game_mode": r.game_mode,
            "player_count": len(r.game.players),
            "max_players": r.max_players,
            "is_started": r.is_started
        }
        for r in manager.rooms.values()
    ]


@router.get("/{room_code}")
def get_room(room_code: str):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    return room.get_room_state_for(None)


@router.post("/{room_code}/add_bot")
def add_bot_to_room(room_code: str, req: AddBotRequest):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    bot = room.add_bot_player(personality=req.personality, seat_number=req.seat_number)
    return {"status": "ok", "bot": bot.to_dict()}
