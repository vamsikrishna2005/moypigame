import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import SessionLocal
from app.models import User
from app.services.chip_service import buy_in_to_table, rebuy_at_table, cash_out_from_table


def test_chip_economy_integrity():
    db = SessionLocal()
    try:
        uid = f"u_econ_{uuid.uuid4().hex[:6]}"
        u = User(id=uid, username=f"Econ_{uid}", avatar="avatar_king", chips=2000)
        db.add(u)
        db.commit()

        # 1. Buy in 1000 -> bankroll becomes 1000
        table_chips, bankroll = buy_in_to_table(db, uid, "ROOM1", 1000, 200, 5000)
        assert table_chips == 1000
        assert bankroll == 1000

        # 2. Rebuy 500 -> bankroll becomes 500
        added, bankroll = rebuy_at_table(db, uid, "ROOM1", table_chips, 500, 5000)
        assert added == 500
        assert bankroll == 500

        # 3. Attempting rebuy exceeding bankroll caps safely without going negative
        added2, bankroll = rebuy_at_table(db, uid, "ROOM1", table_chips + added, 2000, 5000)
        assert added2 == 500
        assert bankroll == 0

        # 4. Attempting rebuy with 0 bankroll raises ValueError
        with pytest.raises(ValueError):
            rebuy_at_table(db, uid, "ROOM1", table_chips + added + added2, 500, 5000)

        # 5. Cash out table chips back to bankroll
        final_bankroll = cash_out_from_table(db, uid, "ROOM1", 2300)
        assert final_bankroll == 2300
    finally:
        db.close()


def test_complete_user_journey_and_ws_auth():
    client = TestClient(app)
    tag = uuid.uuid4().hex[:6]
    username = f"JourneyPro_{tag}"
    password = "StrongPassword123"

    # 1. Register account -> receives 10,000 basic coins
    reg = client.post("/api/auth/register", json={
        "username": username,
        "password": password,
        "avatar": "avatar_king"
    })
    assert reg.status_code == 200
    reg_data = reg.json()
    assert reg_data["user"]["chips"] == 10000

    # 2. Login
    log = client.post("/api/auth/login", json={
        "username": username,
        "password": password
    })
    assert log.status_code == 200
    token = log.json()["token"]
    user_id = log.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    # 3. Enter Lobby & list rooms (requires auth)
    rooms_res = client.get("/api/rooms/list", headers=headers)
    assert rooms_res.status_code == 200

    # 4. Create Table with configured buy-in & timer (requires auth)
    create_res = client.post("/api/rooms/create", headers=headers, json={
        "room_name": f"Journey Table {tag}",
        "host_id": user_id,
        "host_name": username,
        "game_mode": "cash",
        "max_players": 6,
        "small_blind": 10,
        "big_blind": 20,
        "starting_chips": 1000,
        "min_buy_in": 200,
        "max_buy_in": 3000,
        "turn_timeout_seconds": 25
    })
    assert create_res.status_code == 200
    room_code = create_res.json()["room_code"]

    # Verify WS rejects forged/missing token & unregistered users
    with pytest.raises(Exception):
        with client.websocket_connect(f"/ws/{room_code}/{user_id}?token=WRONG_TOKEN") as bad_ws:
            bad_ws.receive_json()
    with pytest.raises(Exception):
        with client.websocket_connect(f"/ws/{room_code}/unregistered_id") as no_auth_ws:
            no_auth_ws.receive_json()

    # 5. Connect authenticated WebSocket, sit down, add tactical bot, play 2 hands, leave table
    with client.websocket_connect(f"/ws/{room_code}/{user_id}?token={token}") as ws:
        # Initial state push
        init_msg = ws.receive_json()
        assert init_msg["type"] == "table_update"

        # Sit down (try spoofing chips=999999 -> ignored by server!)
        ws.send_json({"type": "join_seat", "name": username, "avatar": "avatar_king", "chips": 999999})
        wallet_msg = ws.receive_json()
        assert wallet_msg["type"] == "wallet_sync"
        assert wallet_msg["chips"] == 9000  # 10000 - 1000 authoritative buy-in!
        seat_msg = ws.receive_json()
        assert seat_msg["type"] == "table_update"
        hero = next(p for p in seat_msg["data"]["game_state"]["players"] if p["id"] == user_id)
        assert hero["chips"] == 1000

        # Add AI opponent and start hand #1
        ws.send_json({"type": "add_bot", "personality": "tactical"})
        ws.receive_json()

        ws.send_json({"type": "start_game"})
        state = None
        for _ in range(10):
            msg = ws.receive_json()
            if msg["type"] == "table_update" and msg["data"]["is_started"]:
                state = msg["data"]
                # Verify hidden opponent cards are never leaked!
                bots = [p for p in state["game_state"]["players"] if p["is_ai"]]
                assert all(all(c.get("hidden") is True for c in b["cards"]) for b in bots)
                hero_p = next(p for p in state["game_state"]["players"] if p["id"] == user_id)
                assert len(hero_p["cards"]) == 2 and all("rank" in c for c in hero_p["cards"])
                if state["game_state"]["current_actor_id"] == user_id:
                    break
                if state["game_state"]["street"] == "completed":
                    break

        # 7. Play hand #1 until completed (fold or check/call)
        while state["game_state"]["street"] != "completed":
            if state["game_state"]["current_actor_id"] == user_id:
                ws.send_json({"type": "action", "action": "fold", "amount": 0})
            msg = ws.receive_json()
            if msg["type"] == "table_update":
                state = msg["data"]

        # 9. Start hand #2
        ws.send_json({"type": "next_hand"})
        for _ in range(10):
            msg = ws.receive_json()
            if msg["type"] == "table_update":
                state = msg["data"]
                if state["game_state"]["hand_number"] == 2 and (
                    state["game_state"]["current_actor_id"] == user_id
                    or state["game_state"]["street"] == "completed"
                ):
                    break

        while state["game_state"]["street"] != "completed":
            if state["game_state"]["current_actor_id"] == user_id:
                ws.send_json({"type": "action", "action": "fold", "amount": 0})
            msg = ws.receive_json()
            if msg["type"] == "table_update":
                state = msg["data"]

        # 10. Leave table & cash out remaining chips
        ws.send_json({"type": "leave_table"})
        cashed_out = False
        for _ in range(5):
            msg = ws.receive_json()
            if msg["type"] == "wallet_sync":
                cashed_out = True
                assert msg["chips"] > 9000  # Remaining table chips credited back!
                break
        assert cashed_out is True

    # 11. Check game history, stats, and transaction ledger
    stats_res = client.get(f"/api/stats/user/{user_id}")
    assert stats_res.status_code == 200
    s_data = stats_res.json()
    assert s_data["stats"]["hands_played"] >= 2
    assert len(s_data["hand_histories"]) >= 2
    tx_types = {t["tx_type"] for t in s_data["transactions"]}
    assert "welcome_bonus" in tx_types
    assert "buy_in" in tx_types
    assert "cash_out" in tx_types
