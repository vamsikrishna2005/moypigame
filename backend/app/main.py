from __future__ import annotations
import json
import asyncio
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends
from fastapi.middleware.cors import CORSMiddleware

from app.database import engine, Base, SessionLocal, init_db
from app.models import User, PlayerStats, HandHistory, Achievement
from app.routers import rooms, challenges, stats, auth
from app.multiplayer.manager import manager
from app.engine.game import Street

# Create database tables and run migrations
init_db()

app = FastAPI(
    title="Advanced Poker API",
    description="Full-stack Texas Hold'em game server with AI, real-time multiplayer, tournaments & challenges",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(rooms.router)
app.include_router(challenges.router)
app.include_router(stats.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "poker-server", "active_rooms": len(manager.rooms)}


def record_hand_in_db(room_code: str, summary: dict):
    """Persists hand summary to DB and updates player stats."""
    db = SessionLocal()
    try:
        winner_id = summary.get("winner_id")
        winner_name = summary.get("winner_name")
        total_pot = summary.get("total_pot", 0)
        awards = summary.get("awards", [])
        if not winner_name and awards:
            winner_name = awards[0].get("player_id")

        community_cards_str = ",".join(
            c.get("display", "") for c in summary.get("community_cards", [])
        )

        hh = HandHistory(
            table_id=room_code,
            hand_number=1,
            hero_id=winner_id or "system",
            hero_cards="",
            community_cards=community_cards_str,
            winner_id=winner_id or "multiple",
            winner_name=winner_name or "Split Pot",
            pot_total=total_pot,
            winning_hand_desc=awards[0].get("reason", "") if awards else "Win",
            actions_json=json.dumps(awards)
        )
        db.add(hh)

        # Update stats if user exists
        if winner_id:
            user_stats = db.query(PlayerStats).filter(PlayerStats.user_id == winner_id).first()
            if user_stats:
                user_stats.hands_played += 1
                user_stats.hands_won += 1
                user_stats.total_chips_won += total_pot
                if summary.get("type") == "showdown":
                    user_stats.showdowns_won += 1

                # Unlock achievements
                if user_stats.hands_won == 1:
                    db.add(Achievement(user_id=winner_id, code="first_win", name="First Blood", description="Won your first poker hand!"))
                if user_stats.hands_won >= 10:
                    db.add(Achievement(user_id=winner_id, code="ten_wins", name="Shark in Training", description="Won 10 hands!"))

        # Update persistent chips for winners
        for award in awards:
            w_id = award.get("player_id")
            if w_id and not str(w_id).startswith("bot_"):
                w_user = db.query(User).filter(User.id == w_id).first()
                if w_user:
                    w_user.chips += award.get("amount", 0)

        db.commit()
    except Exception as e:
        print(f"Error persisting hand: {e}")
        db.rollback()
    finally:
        db.close()


@app.websocket("/ws/{room_code}/{player_id}")
async def websocket_endpoint(websocket: WebSocket, room_code: str, player_id: str):
    code = room_code.upper()
    room = manager.rooms.get(code)
    if not room:
        await websocket.close(code=4004, reason="Room does not exist")
        return

    await manager.connect(websocket, player_id, code)

    # Initial state push
    await websocket.send_json({
        "type": "table_update",
        "data": room.get_room_state_for(player_id)
    })

    try:
        while True:
            text = await websocket.receive_text()
            msg = json.loads(text)
            action_type = msg.get("type")

            if action_type == "join_seat":
                player_name = msg.get("name", f"Player_{player_id[:4]}")
                avatar = msg.get("avatar", "default")
                chips = msg.get("chips")
                room.add_human_player(player_id, player_name, avatar, chips=chips)
                await manager.broadcast_room_state(code)

            elif action_type == "chat":
                chat_text = str(msg.get("message", "")).strip()
                sender_name = msg.get("name", player_id)
                if chat_text:
                    await manager.broadcast_event(code, {
                        "type": "chat_message",
                        "player_id": player_id,
                        "player_name": sender_name,
                        "message": chat_text[:140]
                    })

            elif action_type == "add_bot":
                personality = msg.get("personality", "casual")
                room.add_bot_player(personality)
                await manager.broadcast_room_state(code)

            elif action_type == "start_game":
                if room.start_game():
                    await manager.broadcast_room_state(code)
                    asyncio.create_task(manager.handle_ai_turns(code))

            elif action_type == "next_hand":
                if room.advance_to_next_hand():
                    await manager.broadcast_room_state(code)
                    asyncio.create_task(manager.handle_ai_turns(code))

            elif action_type == "action":
                action = msg.get("action")
                amount = int(msg.get("amount", 0))
                try:
                    room.game.handle_action(player_id, action, amount)
                    await manager.broadcast_room_state(code)

                    # Check if hand ended
                    if room.game.street == Street.COMPLETED and room.game.hand_summary:
                        record_hand_in_db(code, room.game.hand_summary)

                    # Trigger AI turns if next player is AI
                    asyncio.create_task(manager.handle_ai_turns(code))
                except Exception as e:
                    await websocket.send_json({
                        "type": "error",
                        "message": str(e)
                    })

    except WebSocketDisconnect:
        manager.disconnect(player_id)
        await manager.broadcast_room_state(code)
    except Exception as e:
        print(f"WS error for {player_id}: {e}")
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


