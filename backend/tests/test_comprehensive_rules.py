import pytest
from app.engine.card import Card
from app.engine.evaluator import evaluate_hand, evaluate_5_cards, HandRank
from app.engine.table import Player, PlayerStatus
from app.engine.game import TexasHoldemGame, Street, ActionType


def test_all_ten_poker_hand_rankings_strict_ordering():
    royal_flush = evaluate_hand([Card.from_str(s) for s in ["As", "Ks", "Qs", "Js", "Ts", "2c", "3d"]])
    straight_flush = evaluate_hand([Card.from_str(s) for s in ["9h", "8h", "7h", "6h", "5h", "Kc", "2d"]])
    four_kind = evaluate_hand([Card.from_str(s) for s in ["Qc", "Qd", "Qh", "Qs", "Ah", "3c", "4d"]])
    full_house = evaluate_hand([Card.from_str(s) for s in ["Kc", "Kd", "Kh", "9s", "9c", "2d", "3h"]])
    flush = evaluate_hand([Card.from_str(s) for s in ["Ad", "Jd", "8d", "5d", "2d", "Kc", "3s"]])
    straight = evaluate_hand([Card.from_str(s) for s in ["8s", "7h", "6d", "5c", "4s", "Ac", "2h"]])
    three_kind = evaluate_hand([Card.from_str(s) for s in ["Jh", "Jd", "Jc", "As", "9h", "4c", "2d"]])
    two_pair = evaluate_hand([Card.from_str(s) for s in ["Ts", "Td", "4c", "4h", "As", "9d", "2c"]])
    one_pair = evaluate_hand([Card.from_str(s) for s in ["Ah", "Ac", "Kd", "9s", "6h", "4d", "2c"]])
    high_card = evaluate_hand([Card.from_str(s) for s in ["As", "Qh", "9d", "6c", "2s", "4h", "3d"]])

    assert "Royal Flush" in royal_flush.description
    assert straight_flush.rank_type == HandRank.STRAIGHT_FLUSH
    assert four_kind.rank_type == HandRank.FOUR_OF_A_KIND
    assert full_house.rank_type == HandRank.FULL_HOUSE
    assert flush.rank_type == HandRank.FLUSH
    assert straight.rank_type == HandRank.STRAIGHT
    assert three_kind.rank_type == HandRank.THREE_OF_A_KIND
    assert two_pair.rank_type == HandRank.TWO_PAIR
    assert one_pair.rank_type == HandRank.ONE_PAIR
    assert high_card.rank_type == HandRank.HIGH_CARD

    ordered = [
        royal_flush, straight_flush, four_kind, full_house, flush,
        straight, three_kind, two_pair, one_pair, high_card
    ]
    for i in range(len(ordered) - 1):
        assert ordered[i] > ordered[i + 1], f"{ordered[i]} should beat {ordered[i+1]}"


def test_kicker_comparisons_and_ties():
    # Identical pair of Aces, King kicker vs Queen kicker
    ak = evaluate_5_cards([Card.from_str(s) for s in ["As", "Ad", "Kh", "9c", "4s"]])
    aq = evaluate_5_cards([Card.from_str(s) for s in ["Ah", "Ac", "Qd", "9s", "4d"]])
    assert ak > aq

    # Flush kicker comparison
    f1 = evaluate_5_cards([Card.from_str(s) for s in ["Ah", "Kh", "9h", "6h", "3h"]])
    f2 = evaluate_5_cards([Card.from_str(s) for s in ["Ad", "Kd", "9d", "6d", "2d"]])
    assert f1 > f2

    # Exact tie (board plays or identical ranks different suits)
    t1 = evaluate_5_cards([Card.from_str(s) for s in ["As", "Ks", "Qd", "Jc", "9h"]])
    t2 = evaluate_5_cards([Card.from_str(s) for s in ["Ah", "Kd", "Qc", "Js", "9d"]])
    assert t1 == t2


def test_dealer_and_blind_rotation_with_elimination():
    game = TexasHoldemGame("rot_test", small_blind=10, big_blind=20)
    p1 = Player(id="p1", name="P1", chips=1000, seat_number=0)
    p2 = Player(id="p2", name="P2", chips=1000, seat_number=1)
    p3 = Player(id="p3", name="P3", chips=1000, seat_number=2)
    game.add_player(p1)
    game.add_player(p2)
    game.add_player(p3)

    # Hand 1: BTN=p1, SB=p2, BB=p3
    game.start_hand()
    assert game.dealer_player_id == "p1"
    assert game.sb_player_id == "p2"
    assert game.bb_player_id == "p3"

    # End hand uncontested quickly
    actor = game.players[game.current_actor_idx].id
    game.handle_action(actor, "fold")
    actor = game.players[game.current_actor_idx].id
    game.handle_action(actor, "fold")
    assert game.street == Street.COMPLETED

    # Eliminate p2 before Hand 2
    p2.chips = 0

    # Hand 2: p2 eliminated, BTN skips to p3, in heads-up (p3 & p1) BTN=p3 is SB, BB=p1
    assert game.start_hand() is True
    assert p2.status == PlayerStatus.ELIMINATED
    assert game.dealer_player_id == "p3"
    assert game.sb_player_id == "p3"
    assert game.bb_player_id == "p1"


def test_short_all_in_does_not_reopen_or_skip_action():
    game = TexasHoldemGame("short_allin", small_blind=10, big_blind=20)
    p1 = Player(id="p1", name="P1", chips=1000, seat_number=0)
    p2 = Player(id="p2", name="P2", chips=35, seat_number=1)  # Can only shove short all-in
    p3 = Player(id="p3", name="P3", chips=1000, seat_number=2)
    game.add_player(p1)
    game.add_player(p2)
    game.add_player(p3)

    game.start_hand()
    # Multiway: BTN=p1, SB=p2 (posts 10, 25 left), BB=p3 (posts 20), First actor = p1 (UTG/BTN)
    assert game.players[game.current_actor_idx].id == "p1"
    # p1 opens to 60 (raise diff = 40 -> min_raise_size becomes 40)
    game.handle_action("p1", "raise", 60)

    # p2 has 25 left -> total 35 < 60, can call/all-in
    assert game.players[game.current_actor_idx].id == "p2"
    game.handle_action("p2", "all_in")

    # p3 hasn't acted yet -> can fold, call, or raise
    assert game.players[game.current_actor_idx].id == "p3"
    game.handle_action("p3", "call")

    # Flop: p3 (BB/first after BTN) vs p1
    assert game.street == Street.FLOP
    # Ensure p3 checks, p1 shoves, p3 STILL gets to call/fold (not skipped!)
    assert game.players[game.current_actor_idx].id == "p3"
    game.handle_action("p3", "check")
    assert game.players[game.current_actor_idx].id == "p1"
    game.handle_action("p1", "bet", 40)
    assert game.street == Street.FLOP
    assert game.players[game.current_actor_idx].id == "p3"
    assert "call" in game.get_legal_actions("p3")["actions"]


def test_short_all_in_raise_does_not_reopen_already_acted_player():
    game = TexasHoldemGame("reopen_test", small_blind=10, big_blind=20)
    p1 = Player(id="p1", name="P1", chips=1000, seat_number=0)
    p2 = Player(id="p2", name="P2", chips=1000, seat_number=1)
    p3 = Player(id="p3", name="P3", chips=50, seat_number=2)
    game.add_player(p1)
    game.add_player(p2)
    game.add_player(p3)

    game.start_hand()
    # p1 calls 20 -> acted once
    game.handle_action("p1", "call")
    # p2 raises to 40 (raise diff = 20) -> wait p3 only has 50 total (posts 20, 30 left)
    game.handle_action("p2", "raise", 40)
    # p3 goes short all-in to 50 (only +10 on top of 40, less than min_raise 20)
    game.handle_action("p3", "all_in")
    # p1 hasn't acted against 40 yet, calls 50
    game.handle_action("p1", "call")
    # Now action reaches p2 who already raised to 40 and only faces +10 incomplete short all-in:
    # p2 CANNOT re-raise!
    assert game.players[game.current_actor_idx].id == "p2"
    legal_p2 = game.get_legal_actions("p2")
    assert "call" in legal_p2["actions"]
    assert "raise" not in legal_p2["actions"]
    with pytest.raises(ValueError):
        game.handle_action("p2", "raise", 120)


def test_split_pot_and_side_pots_multiway_all_in_chip_conservation():
    game = TexasHoldemGame("multi_allin", small_blind=10, big_blind=20)
    p1 = Player(id="p1", name="Short", chips=100, seat_number=0)
    p2 = Player(id="p2", name="Medium", chips=300, seat_number=1)
    p3 = Player(id="p3", name="Deep", chips=800, seat_number=2)
    game.add_player(p1)
    game.add_player(p2)
    game.add_player(p3)

    total_chips = 100 + 300 + 800
    game.start_hand()
    # All three push all-in preflop
    for _ in range(3):
        if game.current_actor_idx is None or game.street == Street.COMPLETED:
            break
        actor = game.players[game.current_actor_idx].id
        game.handle_action(actor, "all_in")

    assert game.street == Street.COMPLETED
    assert game.hand_summary["type"] == "showdown"
    final_chips = p1.chips + p2.chips + p3.chips
    assert final_chips == total_chips


def test_invalid_betting_actions_rejected():
    game = TexasHoldemGame("invalid_actions", small_blind=10, big_blind=20)
    p1 = Player(id="p1", name="Alice", chips=500, seat_number=0)
    p2 = Player(id="p2", name="Bob", chips=500, seat_number=1)
    game.add_player(p1)
    game.add_player(p2)
    game.start_hand()

    actor = game.players[game.current_actor_idx].id
    other = "p2" if actor == "p1" else "p1"

    # Out-of-turn action rejected
    with pytest.raises(ValueError):
        game.handle_action(other, "fold")

    # Check illegal facing BB
    with pytest.raises(ValueError):
        game.handle_action(actor, "check")

    # Raise below min raise rejected
    with pytest.raises(ValueError):
        game.handle_action(actor, "raise", 25)

    # Raise above stack rejected
    with pytest.raises(ValueError):
        game.handle_action(actor, "raise", 9999)


def test_remove_active_player_mid_turn_advances_cleanly():
    game = TexasHoldemGame("disconnect_turn", small_blind=10, big_blind=20)
    p1 = Player(id="p1", name="Alice", chips=500, seat_number=0)
    p2 = Player(id="p2", name="Bob", chips=500, seat_number=1)
    p3 = Player(id="p3", name="Charlie", chips=500, seat_number=2)
    game.add_player(p1)
    game.add_player(p2)
    game.add_player(p3)
    game.start_hand()

    first_actor = game.players[game.current_actor_idx].id
    # Remove active player mid-turn
    game.remove_player(first_actor)
    assert game.street == Street.PREFLOP
    assert game.current_actor_idx is not None
    next_actor = game.players[game.current_actor_idx].id
    assert next_actor != first_actor

    # Remove next actor -> only 1 remains, hand completes uncontested!
    game.remove_player(next_actor)
    assert game.street == Street.COMPLETED
    assert game.hand_summary["type"] == "uncontested"
