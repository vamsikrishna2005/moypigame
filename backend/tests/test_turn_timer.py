import asyncio
import pytest
from app.multiplayer.manager import ConnectionManager
from app.engine.game import Street
from app.engine.table import PlayerStatus


def test_turn_timer_auto_folds_unresponsive_player():
    async def run():
        mgr = ConnectionManager()
        room = mgr.create_room(
            host_id="p1",
            room_name="Timer Test",
            turn_timeout_seconds=1,
        )
        room.turn_timeout_seconds = 0.2
        room.add_human_player("p1", "Alice", chips=1000)
        room.add_human_player("p2", "Bob", chips=1000)

        assert room.start_game() is True
        first_actor_id = room.game.players[room.game.current_actor_idx].id

        mgr.schedule_human_turn_timer(room.room_code)
        assert room.turn_deadline is not None

        # Wait longer than timeout so auto-fold fires
        await asyncio.sleep(0.45)

        timed_out_player = room.game.get_player(first_actor_id)
        assert timed_out_player.status == PlayerStatus.FOLDED
        assert room.game.street == Street.COMPLETED
        assert room.turn_deadline is None
        assert any(
            a["player_id"] == first_actor_id and a["action"] == "fold"
            for a in room.game.action_history
        )

    asyncio.run(run())


def test_turn_timer_cancelled_when_player_acts_in_time():
    async def run():
        mgr = ConnectionManager()
        room = mgr.create_room(
            host_id="p1",
            room_name="Timer Cancel Test",
            turn_timeout_seconds=1,
        )
        room.turn_timeout_seconds = 0.25
        room.add_human_player("p1", "Alice", chips=1000)
        room.add_human_player("p2", "Bob", chips=1000)

        assert room.start_game() is True
        first_actor_id = room.game.players[room.game.current_actor_idx].id
        second_actor_id = "p2" if first_actor_id == "p1" else "p1"

        mgr.schedule_human_turn_timer(room.room_code)
        # First actor acts in time (call) before 0.25s
        await asyncio.sleep(0.05)
        mgr.cancel_turn_timer(room.room_code)
        room.game.handle_action(first_actor_id, "call", 0)
        mgr.schedule_human_turn_timer(room.room_code)

        # Wait past original first deadline; first actor must NOT be folded,
        # and after 0.3s second actor should auto-fold.
        await asyncio.sleep(0.35)

        first_player = room.game.get_player(first_actor_id)
        second_player = room.game.get_player(second_actor_id)
        assert first_player.status != PlayerStatus.FOLDED
        assert second_player.status == PlayerStatus.FOLDED
        assert room.game.street == Street.COMPLETED

    asyncio.run(run())
