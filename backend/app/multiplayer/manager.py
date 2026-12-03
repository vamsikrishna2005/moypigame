from __future__ import annotations
import asyncio
import datetime
import json
import secrets
import time
from typing import Dict, Set, Optional, Any, Callable, Tuple
from fastapi import WebSocket
from app.database import SessionLocal
from app.models import PokerTableRecord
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
        # Optional callback when a hand completes
        self.on_hand_completed: Optional[Callable[..., None]] = None

    def set_hand_completed_callback(self, callback: Callable[..., None]) -> None:
        self.on_hand_completed = callback

    def generate_room_code(self) -> str:
        code = secrets.token_hex(3).upper()
        while code in self.rooms:
            code = secrets.token_hex(3).upper()
        return code

    def sync_room_in_db(self, room: GameRoom) -> None:
        """Creates or updates persistent PokerTableRecord in database."""
        db = SessionLocal()
        try:
            rec = db.query(PokerTableRecord).filter(PokerTableRecord.room_code == room.room_code).first()
            status = "closed" if room.is_closed else ("playing" if room.is_started else "waiting")
            if not rec:
                rec = PokerTableRecord(
                    room_code=room.room_code,
                    room_name=room.room_name,
                    host_id=room.host_id,
                    game_mode=room.game_mode,
                    max_players=room.max_players,
                    small_blind=room.small_blind,
                    big_blind=room.big_blind,
                    min_buy_in=room.min_buy_in,
                    max_buy_in=room.max_buy_in,
                    turn_timeout_seconds=room.turn_timeout_seconds,
                    status=status,
                    player_count=len(room.game.players),
                )
                db.add(rec)
            else:
                rec.host_id = room.host_id
                rec.status = status
                rec.player_count = len(room.game.players)
                if room.is_closed and rec.closed_at is None:
                    rec.closed_at = datetime.datetime.utcnow()
            db.commit()
        except Exception as e:
            print(f"DB table sync warning: {e}")
            db.rollback()
        finally:
            db.close()

    def create_room(
        self,
        host_id: str,
        room_name: str,
        game_mode: str = "cash",
        max_players: int = 6,
        small_blind: int = 10,
        big_blind: int = 20,
        starting_chips: int = 1000,
        turn_timeout_seconds: int = 25,
        min_buy_in: int = 200,
        max_buy_in: int = 5000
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
            starting_chips=starting_chips,
            turn_timeout_seconds=turn_timeout_seconds,
            min_buy_in=min_buy_in,
            max_buy_in=max_buy_in
        )
        self.rooms[code] = room
        self.room_members[code] = set()
        self.sync_room_in_db(room)
        return room

    def close_room(self, room_code: str) -> None:
        code = room_code.upper()
        self.cancel_turn_timer(code)
        self.cancel_next_hand_timer(code)
        room = self.rooms.pop(code, None)
        self.room_members.pop(code, None)
        if room:
            room.is_closed = True
            self.sync_room_in_db(room)

    async def connect(self, websocket: WebSocket, player_id: str, room_code: str) -> None:
        await websocket.accept()
        self.connections[player_id] = websocket
        self.player_room[player_id] = room_code
        if room_code not in self.room_members:
            self.room_members[room_code] = set()
        self.room_members[room_code].add(player_id)
        room = self.rooms.get(room_code)
        if room:
            room.disconnected_players.discard(player_id)

    def disconnect(self, player_id: str) -> Optional[Tuple[str, Optional[str]]]:
        """Marks player disconnected and reassigns host if another connected human is waiting."""
        if player_id in self.connections:
            del self.connections[player_id]
        room_code = self.player_room.pop(player_id, None)
        if room_code and room_code in self.room_members:
            self.room_members[room_code].discard(player_id)
            room = self.rooms.get(room_code)
            if room and room.game.get_player(player_id):
                room.disconnected_players.add(player_id)
                if room.host_id == player_id:
                    connected_humans = [
                        p for p in room.game.players
                        if not p.is_ai and p.id != player_id and p.id not in room.disconnected_players
                    ]
                    if connected_humans:
                        new_host = room.reassign_host_if_needed(leaving_player_id=player_id)
                        self.sync_room_in_db(room)
                        return room_code, new_host
            return room_code, None
        return None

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
        """Sends an arbitrary event (chat, turn_timeout, showdown_reveal, etc.) to all members."""
        member_ids = list(self.room_members.get(room_code, set()))
        for pid in member_ids:
            ws = self.connections.get(pid)
            if ws:
                try:
                    await ws.send_json(event_data)
                except Exception:
                    pass

    async def broadcast_showdown_if_needed(self, room_code: str) -> None:
        room = self.rooms.get(room_code)
        if not room or room.game.street != Street.COMPLETED or not room.game.hand_summary:
            return
        summary = room.game.hand_summary
        if summary.get("type") == "showdown":
            await self.broadcast_event(room_code, {
                "type": "showdown_reveal",
                "data": summary
            })

    def _get_turn_signature(self, room: GameRoom) -> Optional[Tuple[int, Street, str, int]]:
        if (
            not room.is_started
            or room.game.street in (Street.SHOWDOWN, Street.COMPLETED)
            or room.game.current_actor_idx is None
        ):
            return None
        actor = room.game.players[room.game.current_actor_idx]
        return (
            room.game.hand_number,
            room.game.street,
            actor.id,
            len(room.game.action_history),
        )

    def cancel_turn_timer(self, room_code: str) -> None:
        room = self.rooms.get(room_code)
        if not room:
            return
        room.turn_deadline = None
        task = room.turn_timer_task
        room.turn_timer_task = None
        if task and not task.done():
            try:
                current = asyncio.current_task()
            except RuntimeError:
                current = None
            if task is not current:
                task.cancel()

    def cancel_next_hand_timer(self, room_code: str) -> None:
        room = self.rooms.get(room_code)
        if not room:
            return
        room.next_hand_deadline = None
        task = room.next_hand_timer_task
        room.next_hand_timer_task = None
        if task and not task.done():
            try:
                current = asyncio.current_task()
            except RuntimeError:
                current = None
            if task is not current:
                task.cancel()

    def schedule_next_hand_timer(self, room_code: str) -> None:
        """Schedules automatic transition to next hand after showdown/result display."""
        room = self.rooms.get(room_code)
        if not room or room.is_closed or not room.is_started:
            return
        self.cancel_next_hand_timer(room_code)

        if room.tournament and room.tournament.is_finished:
            return
        if len(room.game.get_active_players()) < room.min_players:
            return

        delay = max(1.0, float(room.auto_next_hand_seconds))
        expected_hand = room.game.hand_number
        room.next_hand_deadline = time.time() + delay
        try:
            loop = asyncio.get_running_loop()
            room.next_hand_timer_task = loop.create_task(
                self._run_next_hand_timer(room_code, expected_hand, delay)
            )
        except RuntimeError:
            pass

    async def _run_next_hand_timer(self, room_code: str, expected_hand: int, delay: float) -> None:
        try:
            await asyncio.sleep(delay)
        except asyncio.CancelledError:
            return

        room = self.rooms.get(room_code)
        if not room or room.is_closed:
            return

        should_run_ai = False
        async with room.get_lock():
            if (
                not room.is_started
                or room.game.street != Street.COMPLETED
                or room.game.hand_number != expected_hand
            ):
                return

            room.next_hand_deadline = None
            room.next_hand_timer_task = None

            if room.advance_to_next_hand():
                self.schedule_human_turn_timer(room_code)
                self.sync_room_in_db(room)
                await self.broadcast_room_state(room_code)
                should_run_ai = True
            else:
                if not (room.tournament and room.tournament.is_finished):
                    room.is_started = False
                self.sync_room_in_db(room)
                await self.broadcast_event(room_code, {
                    "type": "info",
                    "message": "Waiting for at least 2 active players with chips to start the next hand."
                })
                await self.broadcast_room_state(room_code)

        if should_run_ai:
            await self.handle_ai_turns(room_code)

    def handle_hand_completed_lifecycle(self, room_code: str) -> None:
        """Persists stats/history, updates room DB status, and schedules next hand."""
        room = self.rooms.get(room_code)
        if not room or room.game.street != Street.COMPLETED or not room.game.hand_summary:
            return

        if self.on_hand_completed:
            snapshot = [p.to_dict(show_cards=True) for p in room.game.players]
            self.on_hand_completed(
                room_code,
                room.game.hand_summary,
                room.game.hand_number,
                snapshot,
                list(room.game.action_history),
            )
        self.sync_room_in_db(room)
        self.schedule_next_hand_timer(room_code)

    def schedule_human_turn_timer(self, room_code: str) -> None:
        """Starts or resets the countdown timer when it is a human player's turn."""
        room = self.rooms.get(room_code)
        if not room or room.is_closed:
            return
        self.cancel_turn_timer(room_code)

        sig = self._get_turn_signature(room)
        if sig is None:
            return

        actor = room.game.players[room.game.current_actor_idx]
        if actor.is_ai:
            return

        timeout_sec = max(0.1, float(room.turn_timeout_seconds))
        room.turn_deadline = time.time() + timeout_sec
        try:
            loop = asyncio.get_running_loop()
            room.turn_timer_task = loop.create_task(
                self._run_turn_timer(room_code, sig, timeout_sec)
            )
        except RuntimeError:
            pass

    async def _run_turn_timer(
        self,
        room_code: str,
        expected_sig: Tuple[int, Street, str, int],
        delay_seconds: float
    ) -> None:
        try:
            await asyncio.sleep(delay_seconds)
        except asyncio.CancelledError:
            return

        room = self.rooms.get(room_code)
        if not room or room.is_closed:
            return

        should_run_ai = False
        async with room.get_lock():
            current_sig = self._get_turn_signature(room)
            if current_sig != expected_sig:
                return

            actor = room.game.players[room.game.current_actor_idx]
            if actor.is_ai:
                return

            room.turn_deadline = None
            room.turn_timer_task = None

            try:
                room.game.handle_action(actor.id, "fold", 0)
            except Exception as e:
                print(f"Auto-fold error for {actor.id} in {room_code}: {e}")
                return

            await self.broadcast_event(room_code, {
                "type": "turn_timeout",
                "player_id": actor.id,
                "player_name": actor.name,
                "message": f"{actor.name} ran out of time and auto-folded."
            })

            if room.game.street == Street.COMPLETED and room.game.hand_summary:
                self.handle_hand_completed_lifecycle(room_code)
                await self.broadcast_room_state(room_code)
                await self.broadcast_showdown_if_needed(room_code)
            else:
                self.schedule_human_turn_timer(room_code)
                await self.broadcast_room_state(room_code)
                should_run_ai = True

        if should_run_ai:
            await self.handle_ai_turns(room_code)

    async def handle_ai_turns(self, room_code: str) -> None:
        """If current actor is an AI, simulate realistic think time and execute action."""
        room = self.rooms.get(room_code)
        if not room or room.is_closed or not room.is_started:
            return

        while (
            not room.is_closed
            and room.is_started
            and room.game.street not in (Street.SHOWDOWN, Street.COMPLETED)
            and room.game.current_actor_idx is not None
        ):
            current_actor = room.game.players[room.game.current_actor_idx]
            if not current_actor.is_ai:
                break

            self.cancel_turn_timer(room_code)
            await asyncio.sleep(0.9)

            async with room.get_lock():
                if (
                    room.is_closed
                    or not room.is_started
                    or room.game.street in (Street.SHOWDOWN, Street.COMPLETED)
                    or room.game.current_actor_idx is None
                ):
                    break

                live_actor = room.game.players[room.game.current_actor_idx]
                if live_actor.id != current_actor.id or not live_actor.is_ai:
                    break

                decision = decide_action(room.game, live_actor.id)
                room.last_ai_explanation = {
                    "player_name": live_actor.name,
                    "action": decision["action"],
                    "explanation": decision.get("explanation", "")
                }

                try:
                    room.game.handle_action(live_actor.id, decision["action"], decision.get("amount", 0))
                except Exception as e:
                    print(f"Error handling AI action: {e}")
                    break

                if room.game.street == Street.COMPLETED and room.game.hand_summary:
                    self.handle_hand_completed_lifecycle(room_code)
                    await self.broadcast_room_state(room_code)
                    await self.broadcast_showdown_if_needed(room_code)
                else:
                    self.schedule_human_turn_timer(room_code)
                    await self.broadcast_room_state(room_code)


manager = ConnectionManager()
