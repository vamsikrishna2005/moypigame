from __future__ import annotations
import json
import asyncio
import time
import logging
from collections import defaultdict, deque
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.database import SessionLocal, init_db
from app.models import User
from app.routers import rooms, challenges, stats, auth, tasks
from app.multiplayer.manager import manager
from app.engine.game import Street
from app.engine.table import PlayerStatus
from app.services.history_service import record_completed_hand
from app.services.chip_service import buy_in_to_table, rebuy_at_table, cash_out_from_table

logger = logging.getLogger("poker_server")
logging.basicConfig(level=logging.INFO)

# Create database tables and run migrations
init_db()

app = FastAPI(
    title="Royal Hold'em Poker API",
    description="Full-stack Texas Hold'em game server with AI, real-time multiplayer, chip ledger & tournaments",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Simple sliding-window rate limiter on mutating auth endpoints
_auth_rate_buckets: dict[str, deque[float]] = defaultdict(deque)
AUTH_RATE_LIMIT = 30
AUTH_RATE_WINDOW_SEC = 60.0


@app.middleware("http")
async def auth_rate_limit_middleware(request: Request, call_next):
    path = request.url.path
    if path in ("/api/auth/login", "/api/auth/register", "/api/auth/guest", "/api/auth/claim-chips"):
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        bucket = _auth_rate_buckets[client_ip]
        while bucket and now - bucket[0] > AUTH_RATE_WINDOW_SEC:
            bucket.popleft()
        if len(bucket) >= AUTH_RATE_LIMIT:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many authentication requests. Please wait a moment."}
            )
        bucket.append(now)
    return await call_next(request)


app.include_router(auth.router)
app.include_router(rooms.router)
app.include_router(challenges.router)
app.include_router(stats.router)
app.include_router(tasks.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "poker-server", "active_rooms": len(manager.rooms)}


manager.set_hand_completed_callback(record_completed_hand)


@app.websocket("/ws/{room_code}/{player_id}")
async def websocket_endpoint(websocket: WebSocket, room_code: str, player_id: str):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room:
        await websocket.close(code=4004, reason="Room does not exist")
        return

    # Strict WebSocket session authentication: block anyone without a valid logged-in session
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=4001, reason="Authentication required. Please log in.")
        return

    db = SessionLocal()
    try:
        db_user = db.query(User).filter(User.id == player_id).first()
        if not db_user or not db_user.session_token or token != db_user.session_token:
            await websocket.close(code=4001, reason="Invalid or expired session token")
            return
    finally:
        db.close()

    await manager.connect(websocket, player_id, code)

    # Initial state push
    await websocket.send_json({
        "type": "table_update",
        "data": room.get_room_state_for(player_id)
    })

    msg_timestamps: deque[float] = deque()

    try:
        while True:
            text = await websocket.receive_text()

            # Per-connection WS rate guard (max 15 messages/sec)
            now = time.time()
            while msg_timestamps and now - msg_timestamps[0] > 1.0:
                msg_timestamps.popleft()
            if len(msg_timestamps) >= 15:
                await websocket.send_json({"type": "error", "message": "Action rate limit exceeded."})
                continue
            msg_timestamps.append(now)

            try:
                msg = json.loads(text)
            except json.JSONDecodeError:
                await websocket.send_json({"type": "error", "message": "Malformed JSON message."})
                continue

            action_type = msg.get("type")

            if action_type == "join_seat":
                player_name = str(msg.get("name", f"Player_{player_id[:4]}")).strip()[:24]
                avatar = str(msg.get("avatar", "avatar_shark"))[:32]
                existing = room.game.get_player(player_id)

                if player_id in room.charged_buy_ins and existing:
                    # Reconnecting or updating avatar without re-charging buy-in
                    existing.name = player_name or existing.name
                    existing.avatar = avatar
                    room.disconnected_players.discard(player_id)
                else:
                    # Authoritative DB buy-in (never trust arbitrary client chip count)
                    requested_buy_in = room.starting_chips
                    raw_req = msg.get("buy_in")
                    if isinstance(raw_req, int) and raw_req > 0:
                        requested_buy_in = raw_req

                    db = SessionLocal()
                    try:
                        actual_buy_in, bankroll = buy_in_to_table(
                            db=db,
                            user_id=player_id,
                            room_code=code,
                            requested_buy_in=requested_buy_in,
                            min_buy_in=room.min_buy_in,
                            max_buy_in=room.max_buy_in,
                        )
                        room.charged_buy_ins.add(player_id)
                        if existing:
                            existing.name = player_name or existing.name
                            existing.avatar = avatar
                            if not room.is_started:
                                existing.chips = actual_buy_in
                        else:
                            room.add_human_player(player_id, player_name, avatar, chips=actual_buy_in)
                        await websocket.send_json({"type": "wallet_sync", "chips": bankroll})
                    except ValueError as e:
                        await websocket.send_json({"type": "error", "message": str(e)})
                        continue
                    finally:
                        db.close()

                await manager.broadcast_room_state(code)

            elif action_type == "rebuy":
                if room.game_mode == "tournament":
                    await websocket.send_json({"type": "error", "message": "Rebuy is disabled in Tournament Mode."})
                    continue
                seat_player = room.game.get_player(player_id)
                if not seat_player:
                    await websocket.send_json({"type": "error", "message": "You must be seated to rebuy."})
                    continue
                add_amt = int(msg.get("amount", room.starting_chips))
                db = SessionLocal()
                try:
                    added, bankroll = rebuy_at_table(
                        db=db,
                        user_id=player_id,
                        room_code=code,
                        current_table_chips=seat_player.chips,
                        add_amount=add_amt,
                        max_buy_in=room.max_buy_in,
                    )
                    seat_player.chips += added
                    if seat_player.status == PlayerStatus.ELIMINATED and (not room.is_started or room.game.street == Street.COMPLETED):
                        seat_player.status = PlayerStatus.ACTIVE
                    await websocket.send_json({"type": "wallet_sync", "chips": bankroll})
                    await manager.broadcast_room_state(code)
                except ValueError as e:
                    await websocket.send_json({"type": "error", "message": str(e)})
                finally:
                    db.close()

            elif action_type == "leave_table":
                seat_player = room.game.get_player(player_id)
                if seat_player:
                    was_active_actor = (
                        room.game.current_actor_idx is not None
                        and room.game.current_actor_idx < len(room.game.players)
                        and room.game.players[room.game.current_actor_idx].id == player_id
                    )
                    if was_active_actor:
                        manager.cancel_turn_timer(code)

                    cash_chips = seat_player.chips
                    was_charged = player_id in room.charged_buy_ins
                    room.charged_buy_ins.discard(player_id)
                    room.disconnected_players.discard(player_id)
                    room.remove_player(player_id)

                    if was_charged:
                        db = SessionLocal()
                        try:
                            new_bankroll = cash_out_from_table(db, player_id, code, cash_chips)
                            if new_bankroll is not None:
                                await websocket.send_json({"type": "wallet_sync", "chips": new_bankroll})
                        finally:
                            db.close()

                    if room.is_started and room.game.street == Street.COMPLETED and room.game.hand_summary:
                        snapshot = [p.to_dict(show_cards=True) for p in room.game.players]
                        record_completed_hand(
                            code,
                            room.game.hand_summary,
                            room.game.hand_number,
                            snapshot,
                            list(room.game.action_history),
                        )
                    elif was_active_actor and room.is_started:
                        manager.schedule_human_turn_timer(code)
                        asyncio.create_task(manager.handle_ai_turns(code))

                    await manager.broadcast_room_state(code)

            elif action_type == "chat":
                chat_text = str(msg.get("message", "")).strip()
                seat_p = room.game.get_player(player_id)
                sender_name = seat_p.name if seat_p else str(msg.get("name", player_id))[:24]
                if chat_text:
                    await manager.broadcast_event(code, {
                        "type": "chat_message",
                        "player_id": player_id,
                        "player_name": sender_name,
                        "message": chat_text[:140]
                    })

            elif action_type == "add_bot":
                if player_id != room.host_id:
                    await websocket.send_json({"type": "error", "message": "Only the table host can add AI opponents."})
                    continue
                personality = str(msg.get("personality", "balanced"))
                room.add_bot_player(personality)
                await manager.broadcast_room_state(code)

            elif action_type == "start_game":
                if player_id != room.host_id:
                    await websocket.send_json({"type": "error", "message": "Only the table host can start the game."})
                    continue
                if room.start_game():
                    manager.schedule_human_turn_timer(code)
                    await manager.broadcast_room_state(code)
                    asyncio.create_task(manager.handle_ai_turns(code))
                else:
                    await websocket.send_json({"type": "error", "message": "Need at least 2 players with chips to start."})

            elif action_type == "next_hand":
                if room.advance_to_next_hand():
                    manager.schedule_human_turn_timer(code)
                    await manager.broadcast_room_state(code)
                    asyncio.create_task(manager.handle_ai_turns(code))
                else:
                    await websocket.send_json({"type": "error", "message": "Need at least 2 players with chips for the next hand. Rebuy chips if empty."})

            elif action_type == "action":
                action = str(msg.get("action", "")).lower().strip()
                try:
                    amount = int(msg.get("amount", 0))
                except (TypeError, ValueError):
                    await websocket.send_json({"type": "error", "message": "Invalid bet amount."})
                    continue

                try:
                    manager.cancel_turn_timer(code)
                    room.game.handle_action(player_id, action, amount)

                    # Check if hand ended
                    if room.game.street == Street.COMPLETED and room.game.hand_summary:
                        snapshot = [p.to_dict(show_cards=True) for p in room.game.players]
                        record_completed_hand(
                            code,
                            room.game.hand_summary,
                            room.game.hand_number,
                            snapshot,
                            list(room.game.action_history),
                        )
                    else:
                        manager.schedule_human_turn_timer(code)

                    await manager.broadcast_room_state(code)

                    # Trigger AI turns if next player is AI
                    asyncio.create_task(manager.handle_ai_turns(code))
                except Exception as e:
                    # Reschedule timer if human still has the turn after an invalid action
                    manager.schedule_human_turn_timer(code)
                    await websocket.send_json({
                        "type": "error",
                        "message": str(e)
                    })

    except WebSocketDisconnect:
        manager.disconnect(player_id)
        await manager.broadcast_room_state(code)
    except Exception as e:
        logger.warning("WS error for %s in %s: %s", player_id, code, e)
        manager.disconnect(player_id)


import os
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi import HTTPException

# Check for frontend build directory
frontend_dist_env = os.getenv("FRONTEND_DIST")
if frontend_dist_env and os.path.exists(frontend_dist_env):
    frontend_dist = os.path.abspath(frontend_dist_env)
else:
    candidates = [
        os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "dist")),
        os.path.abspath(os.path.join(os.getcwd(), "frontend", "dist")),
        os.path.abspath(os.path.join(os.getcwd(), "dist")),
    ]
    frontend_dist = next((c for c in candidates if os.path.exists(c)), candidates[0])

if os.path.exists(frontend_dist):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dist, "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        # Ignore api and ws paths
        if full_path.startswith("api") or full_path.startswith("ws"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        file_path = os.path.join(frontend_dist, full_path)
        if os.path.exists(file_path) and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(frontend_dist, "index.html"))


