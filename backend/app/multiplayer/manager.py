from __future__ import annotations
import asyncio
import json
import secrets
from typing import Dict, Set, Optional, Any
from fastapi import WebSocket
from app.multiplayer.room import GameRoom
from app.ai.decision_maker import decide_action
from app.engine.game import Street


class ConnectionManager:
    def __init__(self):
        # room_code -> GameRoom
        self.rooms: Dict[str, GameRoom] = {}
        # player_id -> WebSocket
        self.connections: Dict[str, WebSocket] = {}
        # player_id -> room_code
        self.player_room: Dict[str, str] = {}
        # room_code -> Set[player_id]
        self.room_members: Dict[str, Set[str]] = {}

    def generate_room_code(self) -> str:
        code = secrets.token_hex(3).upper()
        while code in self.rooms:
            code = secrets.token_hex(3).upper()
        return code

    def create_room(
        self,
        host_id: str,
        room_name: str,
        game_mode: str = "cash",
        max_players: int = 6,
        small_blind: int = 10,
        big_blind: int = 20,
        starting_chips: int = 1000
    ) -> GameRoom:
        code = self.generate_room_code()
        room = GameRoom(
            room_code=code,
            room_name=room_name,
            host_id=host_id,
            game_mode=game_mode,
            max_players=max_players,
            small_blind=small_blind,
            big_blind=big_blind,
            starting_chips=starting_chips
        )
        self.rooms[code] = room
        self.room_members[code] = set()
        return room

    async def connect(self, websocket: WebSocket, player_id: str, room_code: str) -> None:
        await websocket.accept()
        self.connections[player_id] = websocket
        self.player_room[player_id] = room_code
        if room_code not in self.room_members:
            self.room_members[room_code] = set()
        self.room_members[room_code].add(player_id)

    def disconnect(self, player_id: str) -> None:
        if player_id in self.connections:
            del self.connections[player_id]
        room_code = self.player_room.pop(player_id, None)
        if room_code and room_code in self.room_members:
            self.room_members[room_code].discard(player_id)
            # Do not immediately delete room so user can reconnect

    async def broadcast_room_state(self, room_code: str) -> None:
        """Sends sanitized state to each player according to their view."""
        room = self.rooms.get(room_code)
        if not room:
            return

        member_ids = list(self.room_members.get(room_code, set()))
        for pid in member_ids:
            ws = self.connections.get(pid)
            if ws:
                state = room.get_room_state_for(pid)
                try:
                    await ws.send_json({"type": "table_update", "data": state})
                except Exception:
                    pass

    async def broadcast_event(self, room_code: str, event_data: dict) -> None:
        """Sends an arbitrary event (such as chat, emote, or notification) to all members."""
        member_ids = list(self.room_members.get(room_code, set()))
        for pid in member_ids:
            ws = self.connections.get(pid)
            if ws:
                try:
                    await ws.send_json(event_data)
                except Exception:
                    pass

    async def handle_ai_turns(self, room_code: str) -> None:
        """If current actor is an AI, simulate realistic think time and execute action."""
        room = self.rooms.get(room_code)
        if not room or not room.is_started:
            return

        # Check loop while game is active and current actor is an AI
        while (
            room.is_started
            and room.game.street not in (Street.SHOWDOWN, Street.COMPLETED)
            and room.game.current_actor_idx is not None
        ):
            current_actor = room.game.players[room.game.current_actor_idx]
            if not current_actor.is_ai:
                break

            # Realistic think delay
            await asyncio.sleep(0.9)

            # Re-check in case state changed
            if (
                room.game.current_actor_idx is None
                or room.game.players[room.game.current_actor_idx].id != current_actor.id
            ):
                break

            decision = decide_action(room.game, current_actor.id)
            room.last_ai_explanation = {
                "player_name": current_actor.name,
                "action": decision["action"],
                "explanation": decision.get("explanation", "")
            }

            try:
                room.game.handle_action(current_actor.id, decision["action"], decision.get("amount", 0))
            except Exception as e:
                print(f"Error handling AI action: {e}")
                break

            await self.broadcast_room_state(room_code)


manager = ConnectionManager()
