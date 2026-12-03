import asyncio
import uuid
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database import SessionLocal
from app.models import PokerTableRecord
from app.multiplayer.manager import manager
from app.engine.game import TexasHoldemGame, ActionType, Street
from app.engine.table import Player, PlayerStatus
from app.engine.card import Card, Rank, Suit


def _register_user(client: TestClient, prefix: str = "Player") -> tuple[dict, str]:
    tag = uuid.uuid4().hex[:8]
    res = client.post(
        "/api/auth/register",
        json={
            "username": f"{prefix}_{tag}",
            "password": "StrongPassword123",
            "avatar": "avatar_king",
        },
    )
    assert res.status_code == 200, res.text
    data = res.json()
    return data["user"], data["token"]


def _recv_until_type(ws, target_type: str, max_reads: int = 20) -> tuple[dict, list[dict]]:
    seen = []
    for _ in range(max_reads):
        msg = ws.receive_json()
        seen.append(msg)
        if msg.get("type") == target_type:
            return msg, seen
    raise AssertionError(f"Did not receive {target_type}; got: {[m.get('type') for m in seen]}")


def _recv_state_where(ws, predicate, max_reads: int = 25) -> dict:
    last_state = None
    for _ in range(max_reads):
        msg = ws.receive_json()
        if msg.get("type") == "table_update":
            last_state = msg["data"]
            if predicate(last_state):
                return last_state
    raise AssertionError(f"Timed out waiting for matching table_update; last={last_state}")


@pytest.fixture(autouse=True)
def _cleanup_room_timers():
    yield
    for code in list(manager.rooms.keys()):
        manager.cancel_turn_timer(code)
        manager.cancel_next_hand_timer(code)


def _actor_id(game: TexasHoldemGame) -> str:
    assert game.current_actor_idx is not None
    return game.players[game.current_actor_idx].id


# ---------------------------------------------------------------------------
# TEST 1: One player creates a table (persisted in DB + host + dedupe)
# ---------------------------------------------------------------------------
def test_01_create_table_saved_in_db_and_host_assigned():
    client = TestClient(app)
    user, token = _register_user(client, "HostOne")
    headers = {"Authorization": f"Bearer {token}"}
    req_id = f"req-{uuid.uuid4().hex}"

    res = client.post(
        "/api/rooms/create",
        headers=headers,
        json={
            "room_name": "High Stakes VIP",
            "host_id": user["id"],
            "host_name": user["username"],
            "game_mode": "cash",
            "max_players": 6,
            "small_blind": 10,
            "big_blind": 20,
            "starting_chips": 1000,
            "min_buy_in": 200,
            "max_buy_in": 5000,
            "client_request_id": req_id,
        },
    )
    assert res.status_code == 200, res.text
    payload = res.json()
    code = payload["room_code"]
    assert payload["host_id"] == user["id"]
    assert payload["player_count"] == 1
    assert payload["is_started"] is False

    # Verify DB persistence
    db = SessionLocal()
    try:
        rec = db.query(PokerTableRecord).filter(PokerTableRecord.room_code == code).first()
        assert rec is not None
        assert rec.host_id == user["id"]
        assert rec.room_name == "High Stakes VIP"
        assert rec.status == "waiting"
    finally:
        db.close()

    # Rapid duplicate click with same client_request_id returns same room without duplicate creation
    dup_res = client.post(
        "/api/rooms/create",
        headers=headers,
        json={
            "room_name": "High Stakes VIP",
            "host_id": user["id"],
            "host_name": user["username"],
            "game_mode": "cash",
            "max_players": 6,
            "small_blind": 10,
            "big_blind": 20,
            "starting_chips": 1000,
            "min_buy_in": 200,
            "max_buy_in": 5000,
            "client_request_id": req_id,
        },
    )
    assert dup_res.status_code == 200
    assert dup_res.json()["room_code"] == code


# ---------------------------------------------------------------------------
# TEST 2: Multiple players join the table
# ---------------------------------------------------------------------------
def test_02_multiple_players_join_table():
    client = TestClient(app)
    host, host_tok = _register_user(client, "Host")
    p2, p2_tok = _register_user(client, "Alice")
    p3, p3_tok = _register_user(client, "Bob")

    code = client.post(
        "/api/rooms/create",
        headers={"Authorization": f"Bearer {host_tok}"},
        json={
            "room_name": "Lobby Room",
            "host_id": host["id"],
            "host_name": host["username"],
            "game_mode": "cash",
            "starting_chips": 1000,
        },
    ).json()["room_code"]

    with client.websocket_connect(f"/ws/{code}/{host['id']}?token={host_tok}") as ws1:
        _recv_until_type(ws1, "table_update")
        ws1.send_json({"type": "join_seat", "name": host["username"]})
        s1 = _recv_state_where(ws1, lambda d: d["player_count"] == 1)
        assert s1["player_count"] == 1

        with client.websocket_connect(f"/ws/{code}/{p2['id']}?token={p2_tok}") as ws2:
            _recv_until_type(ws2, "table_update")
            ws2.send_json({"type": "join_seat", "name": p2["username"]})
            s2 = _recv_state_where(ws2, lambda d: d["player_count"] == 2)
            seats = [p["seat_number"] for p in s2["game_state"]["players"]]
            assert len(set(seats)) == 2

            with client.websocket_connect(f"/ws/{code}/{p3['id']}?token={p3_tok}") as ws3:
                _recv_until_type(ws3, "table_update")
                ws3.send_json({"type": "join_seat", "name": p3["username"]})
                s3 = _recv_state_where(ws3, lambda d: d["player_count"] == 3)
                players_ids = {p["id"] for p in s3["game_state"]["players"]}
                assert players_ids == {host["id"], p2["id"], p3["id"]}


# ---------------------------------------------------------------------------
# TEST 3: Host starts the game with minimum required players
# ---------------------------------------------------------------------------
def test_03_host_starts_game_with_min_players():
    client = TestClient(app)
    host, host_tok = _register_user(client, "HostMin")
    p2, p2_tok = _register_user(client, "GuestMin")

    code = client.post(
        "/api/rooms/create",
        headers={"Authorization": f"Bearer {host_tok}"},
        json={
            "room_name": "Two Player Duel",
            "host_id": host["id"],
            "host_name": host["username"],
            "starting_chips": 1000,
        },
    ).json()["room_code"]

    with client.websocket_connect(f"/ws/{code}/{host['id']}?token={host_tok}") as ws1, \
         client.websocket_connect(f"/ws/{code}/{p2['id']}?token={p2_tok}") as ws2:
        ws1.send_json({"type": "join_seat", "name": host["username"]})
        _recv_state_where(ws1, lambda d: any(p["id"] == host["id"] for p in d["game_state"]["players"]))

        ws2.send_json({"type": "join_seat", "name": p2["username"]})
        _recv_state_where(ws2, lambda d: d["player_count"] == 2)
        _recv_state_where(ws1, lambda d: d["player_count"] == 2)

        ws1.send_json({"type": "start_game"})
        u1 = _recv_state_where(ws1, lambda d: d["is_started"] is True)
        u2 = _recv_state_where(ws2, lambda d: d["is_started"] is True)

        gs1 = u1["game_state"]
        gs2 = u2["game_state"]
        assert gs1["street"] == "preflop"
        assert gs2["street"] == "preflop"
        assert gs1["pot_total"] == 30  # SB 10 + BB 20
        assert gs1["dealer_player_id"] is not None
        assert gs1["sb_player_id"] is not None
        assert gs1["bb_player_id"] is not None
        assert gs1["current_actor_id"] in {host["id"], p2["id"]}

        # Hole card privacy preflop: host sees own 2 cards, p2's are hidden
        host_p_from_1 = next(p for p in gs1["players"] if p["id"] == host["id"])
        p2_from_1 = next(p for p in gs1["players"] if p["id"] == p2["id"])
        assert len(host_p_from_1["cards"]) == 2
        assert all(not c.get("hidden") for c in host_p_from_1["cards"])
        assert all(c.get("hidden") is True for c in p2_from_1["cards"])


# ---------------------------------------------------------------------------
# TEST 4: Host attempts to start with insufficient players
# ---------------------------------------------------------------------------
def test_04_host_start_insufficient_players_rejected():
    client = TestClient(app)
    host, host_tok = _register_user(client, "SoloHost")

    code = client.post(
        "/api/rooms/create",
        headers={"Authorization": f"Bearer {host_tok}"},
        json={
            "room_name": "Solo Table",
            "host_id": host["id"],
            "host_name": host["username"],
            "starting_chips": 1000,
        },
    ).json()["room_code"]

    with client.websocket_connect(f"/ws/{code}/{host['id']}?token={host_tok}") as ws:
        _recv_until_type(ws, "table_update")
        ws.send_json({"type": "join_seat", "name": host["username"]})
        _recv_state_where(ws, lambda d: d["player_count"] == 1)

        ws.send_json({"type": "start_game"})
        err_msg, _ = _recv_until_type(ws, "error")
        assert "at least 2" in err_msg["message"].lower()
        assert manager.rooms[code].is_started is False


# ---------------------------------------------------------------------------
# TEST 5: Complete poker hand played through Flop, Turn, River & Showdown
# ---------------------------------------------------------------------------
def test_05_complete_poker_hand_played():
    client = TestClient(app)
    p1, t1 = _register_user(client, "CompleteA")
    p2, t2 = _register_user(client, "CompleteB")

    code = client.post(
        "/api/rooms/create",
        headers={"Authorization": f"Bearer {t1}"},
        json={
            "room_name": "Full Hand Room",
            "host_id": p1["id"],
            "host_name": p1["username"],
            "starting_chips": 1000,
        },
    ).json()["room_code"]

    sockets = {}
    with client.websocket_connect(f"/ws/{code}/{p1['id']}?token={t1}") as ws1, \
         client.websocket_connect(f"/ws/{code}/{p2['id']}?token={t2}") as ws2:
        sockets[p1["id"]] = ws1
        sockets[p2["id"]] = ws2

        ws1.send_json({"type": "join_seat", "name": p1["username"]})
        _recv_until_type(ws1, "wallet_sync")
        _recv_state_where(ws1, lambda d: any(p["id"] == p1["id"] for p in d["game_state"]["players"]))
        ws2.send_json({"type": "join_seat", "name": p2["username"]})
        _recv_state_where(ws2, lambda d: d["player_count"] == 2)
        _recv_state_where(ws1, lambda d: d["player_count"] == 2)

        ws1.send_json({"type": "start_game"})
        s1 = _recv_state_where(ws1, lambda d: d["is_started"] is True)
        _recv_state_where(ws2, lambda d: d["is_started"] is True)

        seen_streets = [s1["game_state"]["street"]]
        cur_state = s1["game_state"]

        for _ in range(12):
            if cur_state["hand_summary"] is not None:
                break
            expected_actions = len(cur_state["action_history"]) + 1
            actor_id = cur_state["current_actor_id"]
            actor_ws = sockets[actor_id]
            room_obj = manager.rooms[code]
            legal = room_obj.game.get_legal_actions(actor_id)
            chosen = "call" if "call" in legal["actions"] else "check"
            actor_ws.send_json({"type": "action", "action": chosen, "amount": legal.get("call_amount", 0)})

            u1 = _recv_state_where(ws1, lambda d: len(d["game_state"]["action_history"]) >= expected_actions)
            u2 = _recv_state_where(ws2, lambda d: len(d["game_state"]["action_history"]) >= expected_actions)
            assert u1["game_state"]["community_cards"] == u2["game_state"]["community_cards"]
            assert u1["game_state"]["pot_total"] == u2["game_state"]["pot_total"]
            cur_state = u1["game_state"]
            if cur_state["street"] not in seen_streets:
                seen_streets.append(cur_state["street"])

        assert "preflop" in seen_streets
        assert "flop" in seen_streets
        assert "turn" in seen_streets
        assert "river" in seen_streets
        assert cur_state["hand_summary"] is not None
        assert len(cur_state["community_cards"]) == 5


# ---------------------------------------------------------------------------
# TEST 6 & 7: One player wins at showdown AND winner's cards visible to all
# ---------------------------------------------------------------------------
def test_06_and_07_showdown_winner_and_card_reveal_to_all_players():
    client = TestClient(app)
    p1, t1 = _register_user(client, "ShowdownWin")
    p2, t2 = _register_user(client, "ShowdownLose")

    code = client.post(
        "/api/rooms/create",
        headers={"Authorization": f"Bearer {t1}"},
        json={
            "room_name": "Showdown Reveal",
            "host_id": p1["id"],
            "host_name": p1["username"],
            "starting_chips": 1000,
        },
    ).json()["room_code"]

    with client.websocket_connect(f"/ws/{code}/{p1['id']}?token={t1}") as ws1, \
         client.websocket_connect(f"/ws/{code}/{p2['id']}?token={t2}") as ws2:
        ws1.send_json({"type": "join_seat", "name": p1["username"]})
        _recv_until_type(ws1, "wallet_sync")
        _recv_state_where(ws1, lambda d: any(p["id"] == p1["id"] for p in d["game_state"]["players"]))
        ws2.send_json({"type": "join_seat", "name": p2["username"]})
        _recv_state_where(ws2, lambda d: d["player_count"] == 2)
        _recv_state_where(ws1, lambda d: d["player_count"] == 2)

        ws1.send_json({"type": "start_game"})
        u1 = _recv_state_where(ws1, lambda d: d["is_started"] is True)
        _recv_state_where(ws2, lambda d: d["is_started"] is True)

        # Inject deterministic hole cards + deck runout so p1 wins with Royal Flush vs Pair
        room = manager.rooms[code]
        room.game.get_player(p1["id"]).cards = [Card(Rank.ACE, Suit.SPADES), Card(Rank.KING, Suit.SPADES)]
        room.game.get_player(p2["id"]).cards = [Card(Rank.TWO, Suit.CLUBS), Card(Rank.SEVEN, Suit.DIAMONDS)]
        # Deck pops from end (.pop()), so push board in reverse: Qs Js Ts 4h 8d
        room.game.deck.cards = [
            Card(Rank.EIGHT, Suit.DIAMONDS),  # river
            Card(Rank.FOUR, Suit.HEARTS),     # turn
            Card(Rank.TEN, Suit.SPADES),      # flop 3
            Card(Rank.JACK, Suit.SPADES),     # flop 2
            Card(Rank.QUEEN, Suit.SPADES),    # flop 1
        ]

        sockets = {p1["id"]: ws1, p2["id"]: ws2}
        cur = u1["game_state"]
        while cur["hand_summary"] is None:
            expected_actions = len(cur["action_history"]) + 1
            aid = cur["current_actor_id"]
            legal = room.game.get_legal_actions(aid)
            act = "call" if "call" in legal["actions"] else "check"
            sockets[aid].send_json({"type": "action", "action": act, "amount": legal.get("call_amount", 0)})
            u1 = _recv_state_where(ws1, lambda d: len(d["game_state"]["action_history"]) >= expected_actions)
            u2 = _recv_state_where(ws2, lambda d: len(d["game_state"]["action_history"]) >= expected_actions)
            cur = u1["game_state"]

        # Verify both ws1 and ws2 received identical public showdown summary
        summary1 = u1["game_state"]["hand_summary"]
        summary2 = u2["game_state"]["hand_summary"]
        assert summary1["type"] == "showdown"
        assert p1["id"] in summary1["winner_ids"]
        assert summary1 == summary2
        assert summary1["winning_hand_name"] == "Royal Flush"

        # TEST 7: Winner's private cards are visibly revealed in player seat state for BOTH p1 and p2
        winner_cards_seen_by_p2 = next(p for p in u2["game_state"]["players"] if p["id"] == p1["id"])["cards"]
        assert len(winner_cards_seen_by_p2) == 2
        assert all(not c.get("hidden") for c in winner_cards_seen_by_p2)
        assert {c["notation"] for c in winner_cards_seen_by_p2} == {"As", "Ks"}


# ---------------------------------------------------------------------------
# TEST 8: All eligible players reveal their cards at showdown (folded stays hidden)
# ---------------------------------------------------------------------------
def test_08_all_eligible_players_reveal_cards_folded_stays_hidden():
    game = TexasHoldemGame("showdown_3p", small_blind=10, big_blind=20)
    game.add_player(Player(id="p1", name="Alice", chips=1000, seat_number=0))
    game.add_player(Player(id="p2", name="Bob", chips=1000, seat_number=1))
    game.add_player(Player(id="p3", name="Carol", chips=1000, seat_number=2))
    game.start_hand()

    # p1=button, p2=SB, p3=BB -> preflop first actor is p1 (folds!)
    assert _actor_id(game) == "p1"
    game.handle_action("p1", ActionType.FOLD)

    # Set deterministic cards for p2 & p3
    game.get_player("p2").cards = [Card(Rank.ACE, Suit.HEARTS), Card(Rank.ACE, Suit.DIAMONDS)]
    game.get_player("p3").cards = [Card(Rank.KING, Suit.HEARTS), Card(Rank.KING, Suit.CLUBS)]

    while game.street != Street.COMPLETED:
        aid = _actor_id(game)
        legal = game.get_legal_actions(aid)
        act = ActionType.CALL if "call" in legal["actions"] else ActionType.CHECK
        game.handle_action(aid, act, legal.get("call_amount", 0))

    assert game.hand_summary["type"] == "showdown"
    shown_ids = {sp["player_id"] for sp in game.hand_summary["showdown_players"]}
    assert shown_ids == {"p2", "p3"}

    # Observer (p1): BOTH p2 and p3 cards are publicly revealed
    state_for_p1 = game.get_state_for_player("p1")
    p2_view = next(p for p in state_for_p1["players"] if p["id"] == "p2")
    p3_view = next(p for p in state_for_p1["players"] if p["id"] == "p3")
    assert all(not c.get("hidden") for c in p2_view["cards"])
    assert all(not c.get("hidden") for c in p3_view["cards"])

    # Folded player p1's cards remain hidden from p2
    state_for_p2 = game.get_state_for_player("p2")
    p1_view = next(p for p in state_for_p2["players"] if p["id"] == "p1")
    assert all(c.get("hidden") is True for c in p1_view["cards"])


# ---------------------------------------------------------------------------
# TEST 9: Player wins because everyone else folded — winner's cards stay hidden
# ---------------------------------------------------------------------------
def test_09_uncontested_fold_winner_cards_remain_hidden():
    game = TexasHoldemGame("fold_win", small_blind=10, big_blind=20)
    game.add_player(Player(id="p1", name="Alice", chips=1000, seat_number=0))
    game.add_player(Player(id="p2", name="Bob", chips=1000, seat_number=1))
    game.start_hand()

    first_actor = _actor_id(game)
    other_actor = "p2" if first_actor == "p1" else "p1"
    game.handle_action(first_actor, ActionType.FOLD)

    assert game.street == Street.COMPLETED
    assert game.hand_summary["type"] == "uncontested"
    assert game.hand_summary["winner_id"] == other_actor
    assert game.hand_summary["showdown_players"] == []

    # Folder must NOT see the uncontested winner's private hole cards
    view_for_folder = game.get_state_for_player(first_actor)
    winner_seat = next(p for p in view_for_folder["players"] if p["id"] == other_actor)
    assert all(c.get("hidden") is True for c in winner_seat["cards"])


# ---------------------------------------------------------------------------
# TEST 10: Multiple players tie and split the pot
# ---------------------------------------------------------------------------
def test_10_split_pot_tie_at_showdown():
    game = TexasHoldemGame("split_pot", small_blind=10, big_blind=20)
    game.add_player(Player(id="p1", name="Alice", chips=1000, seat_number=0))
    game.add_player(Player(id="p2", name="Bob", chips=1000, seat_number=1))
    game.start_hand()

    # Exact tied hole cards on Ace-high rainbow broadway board
    game.get_player("p1").cards = [Card(Rank.KING, Suit.SPADES), Card(Rank.QUEEN, Suit.HEARTS)]
    game.get_player("p2").cards = [Card(Rank.KING, Suit.CLUBS), Card(Rank.QUEEN, Suit.DIAMONDS)]
    game.deck.cards = [
        Card(Rank.TWO, Suit.CLUBS),     # river
        Card(Rank.ACE, Suit.DIAMONDS),  # turn
        Card(Rank.NINE, Suit.HEARTS),   # flop 3
        Card(Rank.TEN, Suit.CLUBS),     # flop 2
        Card(Rank.JACK, Suit.SPADES),   # flop 1 -> A K Q J T
    ]

    while game.street != Street.COMPLETED:
        aid = _actor_id(game)
        legal = game.get_legal_actions(aid)
        act = ActionType.CALL if "call" in legal["actions"] else ActionType.CHECK
        game.handle_action(aid, act, legal.get("call_amount", 0))

    assert game.hand_summary["type"] == "showdown"
    assert set(game.hand_summary["winner_ids"]) == {"p1", "p2"}
    assert game.get_player("p1").chips == 1000
    assert game.get_player("p2").chips == 1000


# ---------------------------------------------------------------------------
# TEST 11: All-in and multiple side pots
# ---------------------------------------------------------------------------
def test_11_all_in_and_side_pot_calculation():
    game = TexasHoldemGame("side_pot", small_blind=10, big_blind=20)
    game.add_player(Player(id="short", name="Shorty", chips=100, seat_number=0))
    game.add_player(Player(id="mid", name="Middy", chips=300, seat_number=1))
    game.add_player(Player(id="deep", name="Deepy", chips=600, seat_number=2))
    game.start_hand()

    # short=Trips Aces (wins main pot 300), mid=Two Pair Kings+4s (wins side pot 400 vs deep)
    game.get_player("short").cards = [Card(Rank.ACE, Suit.SPADES), Card(Rank.ACE, Suit.HEARTS)]
    game.get_player("mid").cards = [Card(Rank.KING, Suit.CLUBS), Card(Rank.KING, Suit.DIAMONDS)]
    game.get_player("deep").cards = [Card(Rank.SEVEN, Suit.CLUBS), Card(Rank.TWO, Suit.HEARTS)]
    game.deck.cards = [
        Card(Rank.TEN, Suit.CLUBS),       # river
        Card(Rank.NINE, Suit.DIAMONDS),   # turn
        Card(Rank.EIGHT, Suit.SPADES),    # flop 3
        Card(Rank.FOUR, Suit.DIAMONDS),   # flop 2
        Card(Rank.ACE, Suit.CLUBS),       # flop 1
    ]

    for _ in range(10):
        if game.street == Street.COMPLETED or game.current_actor_idx is None:
            break
        aid = _actor_id(game)
        legal = game.get_legal_actions(aid)
        if aid in ("short", "mid"):
            game.handle_action(aid, ActionType.ALL_IN)
        else:
            if "call" in legal["actions"]:
                game.handle_action(aid, ActionType.CALL, legal["call_amount"])
            else:
                game.handle_action(aid, ActionType.CHECK)

    assert game.street == Street.COMPLETED
    assert game.get_player("short").chips == 300   # 3x100 main pot
    assert game.get_player("mid").chips == 400     # 2x200 side pot
    assert game.get_player("deep").chips == 300    # uncalled 300 retained behind
    assert sum(p.chips for p in game.players) == 1000


# ---------------------------------------------------------------------------
# TEST 12: Player disconnects and reconnects
# ---------------------------------------------------------------------------
def test_12_player_disconnect_and_reconnect():
    client = TestClient(app)
    p1, t1 = _register_user(client, "HostRecon")
    p2, t2 = _register_user(client, "DropUser")

    code = client.post(
        "/api/rooms/create",
        headers={"Authorization": f"Bearer {t1}"},
        json={
            "room_name": "Reconnect Room",
            "host_id": p1["id"],
            "host_name": p1["username"],
            "starting_chips": 1000,
        },
    ).json()["room_code"]

    with client.websocket_connect(f"/ws/{code}/{p1['id']}?token={t1}") as ws1:
        ws1.send_json({"type": "join_seat", "name": p1["username"]})
        _recv_state_where(ws1, lambda d: d["player_count"] == 1)

        with client.websocket_connect(f"/ws/{code}/{p2['id']}?token={t2}") as ws2:
            ws2.send_json({"type": "join_seat", "name": p2["username"]})
            _recv_state_where(ws2, lambda d: d["player_count"] == 2)
            _recv_state_where(ws1, lambda d: d["player_count"] == 2)

            ws1.send_json({"type": "start_game"})
            _recv_state_where(ws1, lambda d: d["is_started"] is True)
            u2_before = _recv_state_where(ws2, lambda d: d["is_started"] is True)
            p2_cards_before = next(p for p in u2_before["game_state"]["players"] if p["id"] == p2["id"])["cards"]

        # p2 dropped WebSocket -> p1 sees p2 marked disconnected
        u1_after_drop = _recv_state_where(ws1, lambda d: p2["id"] in d["disconnected_player_ids"])
        assert p2["id"] in u1_after_drop["disconnected_player_ids"]

        # p2 reconnects -> restored cleanly with same seat & hole cards
        with client.websocket_connect(f"/ws/{code}/{p2['id']}?token={t2}") as ws2_back:
            u2_back = _recv_state_where(ws2_back, lambda d: p2["id"] not in d["disconnected_player_ids"])
            p2_cards_back = next(p for p in u2_back["game_state"]["players"] if p["id"] == p2["id"])["cards"]
            assert p2_cards_back == p2_cards_before


# ---------------------------------------------------------------------------
# TEST 13: Host disconnects or leaves and host role is reassigned
# ---------------------------------------------------------------------------
def test_13_host_disconnect_or_leave_reassigns_host():
    client = TestClient(app)
    host, host_tok = _register_user(client, "OrigHost")
    p2, p2_tok = _register_user(client, "NextHost")

    code = client.post(
        "/api/rooms/create",
        headers={"Authorization": f"Bearer {host_tok}"},
        json={
            "room_name": "Host Transfer",
            "host_id": host["id"],
            "host_name": host["username"],
            "starting_chips": 1000,
        },
    ).json()["room_code"]

    with client.websocket_connect(f"/ws/{code}/{p2['id']}?token={p2_tok}") as ws2:
        _recv_until_type(ws2, "table_update")
        ws2.send_json({"type": "join_seat", "name": p2["username"]})
        _recv_state_where(ws2, lambda d: d["player_count"] == 2)

        with client.websocket_connect(f"/ws/{code}/{host['id']}?token={host_tok}") as ws1:
            _recv_until_type(ws1, "table_update")
            ws1.send_json({"type": "join_seat", "name": host["username"]})
            _recv_state_where(ws1, lambda d: d["player_count"] == 2)
            _recv_state_where(ws2, lambda d: d["player_count"] == 2)

            # Host explicitly leaves table -> p2 immediately becomes host
            ws1.send_json({"type": "leave_table"})
            _recv_until_type(ws1, "wallet_sync")

        u2 = _recv_state_where(ws2, lambda d: d["host_id"] == p2["id"])
        assert u2["host_id"] == p2["id"]


# ---------------------------------------------------------------------------
# TEST 14: Simultaneous actions do not corrupt state
# ---------------------------------------------------------------------------
def test_14_simultaneous_actions_do_not_corrupt_state():
    room = manager.create_room("host_1", "Concurrency Room", "cash", max_players=6, small_blind=10, big_blind=20, starting_chips=1000)
    room.add_human_player("host_1", "Host", chips=1000)
    room.add_human_player("guest_2", "Guest", chips=1000)
    room.start_game()

    actor = _actor_id(room.game)
    non_actor = "guest_2" if actor == "host_1" else "host_1"

    async def fire_simultaneously():
        async def submit(pid: str, action_name: str, amt: int):
            async with room.get_lock():
                return room.game.handle_action(pid, ActionType(action_name), amt)

        results = await asyncio.gather(
            submit(non_actor, "fold", 0),
            submit(actor, "call", 10),
            submit(actor, "fold", 0),
            return_exceptions=True,
        )
        return results

    results = asyncio.run(fire_simultaneously())
    errors = [r for r in results if isinstance(r, Exception)]
    successes = [r for r in results if not isinstance(r, Exception)]
    assert len(successes) == 1
    assert len(errors) == 2
    assert sum(p.chips for p in room.game.players) + room.game.pot_manager.total_pot() == 2000


# ---------------------------------------------------------------------------
# TEST 15: Invalid actions & table seat/mid-hand constraints rejected
# ---------------------------------------------------------------------------
def test_15_invalid_actions_and_table_rules_rejected():
    room = manager.create_room("host_1", "Rules Room", "cash", max_players=6, small_blind=10, big_blind=20, starting_chips=500)
    room.add_human_player("p1", "Alice", chips=500, seat_number=0)
    room.add_human_player("p2", "Bob", chips=500, seat_number=1)

    # Duplicate seat rejected at room layer
    with pytest.raises(ValueError, match="already occupied"):
        room.add_human_player("p3", "DupSeat", chips=500, seat_number=1)

    # Same player cannot sit twice in engine
    assert room.game.add_player(Player(id="p1", name="AliceAgain", chips=500, seat_number=2)) is False

    room.start_game()
    actor = _actor_id(room.game)
    wrong_actor = "p2" if actor == "p1" else "p1"

    # Out-of-turn rejected
    with pytest.raises(ValueError, match="turn"):
        room.game.handle_action(wrong_actor, ActionType.CHECK)

    # Illegal check when facing a bet rejected
    with pytest.raises(ValueError):
        room.game.handle_action(actor, ActionType.CHECK)

    # Illegal under-minimum raise rejected
    with pytest.raises(ValueError):
        room.game.handle_action(actor, ActionType.RAISE, 25)

    # Joining mid-hand places new player in WAITING with 0 cards (not dealt mid-hand)
    late_joiner = room.add_human_player("p3", "LateCarol", chips=500)
    assert late_joiner.status == PlayerStatus.WAITING
    assert len(late_joiner.cards) == 0


# ---------------------------------------------------------------------------
# REGRESSION TESTS FOR PROJECT RESCUE AUDIT BUGS
# ---------------------------------------------------------------------------
def test_16_non_actor_sit_out_or_leave_reconciles_hand_cleanly():
    room = manager.create_room("p1", "SitOut Reconcile", "cash", max_players=6, small_blind=10, big_blind=20, starting_chips=500)
    room.add_human_player("p1", "Alice", chips=500, seat_number=0)
    room.add_human_player("p2", "Bob", chips=500, seat_number=1)
    room.start_game()

    actor = _actor_id(room.game)
    non_actor = "p2" if actor == "p1" else "p1"

    # Non-actor sits out mid-hand -> must immediately award uncontested pot to actor
    assert room.sit_out_player(non_actor) is True
    assert room.game.street == Street.COMPLETED
    assert room.game.hand_summary is not None
    assert room.game.hand_summary["winner_id"] == actor
    assert room.game.get_player(actor).chips == 520

    # Also test non-actor remove_player in 3-way hand keeps current actor's turn intact
    room3 = manager.create_room("p1", "ThreeWay Leave", "cash", max_players=6, small_blind=10, big_blind=20, starting_chips=500)
    room3.add_human_player("p1", "A", chips=500, seat_number=0)
    room3.add_human_player("p2", "B", chips=500, seat_number=1)
    room3.add_human_player("p3", "C", chips=500, seat_number=2)
    room3.start_game()
    cur = _actor_id(room3.game)
    other = next(p.id for p in room3.game.players if p.id != cur)
    room3.game.remove_player(other)
    # Hand continues with remaining 2 players AND current actor turn was not skipped
    assert room3.game.street == Street.PREFLOP
    assert _actor_id(room3.game) == cur


def test_17_call_then_short_all_in_does_not_reopen_betting_for_caller():
    game = TexasHoldemGame("short_all_in_caller", small_blind=10, big_blind=20)
    game.add_player(Player(id="p1", name="Raiser", chips=500, seat_number=0))
    game.add_player(Player(id="p2", name="Caller", chips=500, seat_number=1))
    game.add_player(Player(id="p3", name="Shorty", chips=45, seat_number=2))
    game.start_hand()

    # p1=button, p2=SB(10), p3=BB(20 -> 25 behind, total 45).
    # Preflop: p1 raises to 40
    assert _actor_id(game) == "p1"
    game.handle_action("p1", "raise", 40)
    # p2 calls 40 (already acted facing the 40 full raise!)
    assert _actor_id(game) == "p2"
    game.handle_action("p2", "call", 30)
    # p3 goes all-in for 45 (+5 short raise, < min_raise_size=20)
    assert _actor_id(game) == "p3"
    game.handle_action("p3", "all_in", 0)
    # p1 (initial raiser) calls 45
    assert _actor_id(game) == "p1"
    p1_legal = game.get_legal_actions("p1")
    assert "raise" not in p1_legal["actions"]
    game.handle_action("p1", "call", 5)
    # Now p2 (who called 40 earlier!) faces the +5 short all-in: must NOT be allowed to re-raise!
    assert _actor_id(game) == "p2"
    p2_legal = game.get_legal_actions("p2")
    assert "raise" not in p2_legal["actions"]
    assert "bet" not in p2_legal["actions"]
    assert "call" in p2_legal["actions"]


def test_18_rest_add_bot_sync_and_stats_user_auth_required():
    client = TestClient(app)
    # Unauthenticated /api/stats/user must be blocked (401)
    anon_res = client.post("/api/stats/user", json={"id": "fake_id", "username": "FakeMint", "avatar": "a"})
    assert anon_res.status_code == 401

    host, host_tok = _register_user(client, "BotSyncHost")
    headers = {"Authorization": f"Bearer {host_tok}"}
    code = client.post(
        "/api/rooms/create",
        headers=headers,
        json={"room_name": "Bot Sync Room", "host_id": host["id"], "host_name": host["username"]},
    ).json()["room_code"]

    with client.websocket_connect(f"/ws/{code}/{host['id']}?token={host_tok}") as ws:
        _recv_until_type(ws, "table_update")
        add_res = client.post(f"/api/rooms/{code}/add_bot", headers=headers, json={"personality": "tactical"})
        assert add_res.status_code == 200
        updated = _recv_state_where(ws, lambda d: d["player_count"] == 2)
        assert updated["player_count"] == 2

