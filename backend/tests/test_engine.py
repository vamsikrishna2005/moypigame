import pytest
from app.engine.card import Card, Rank, Suit
from app.engine.deck import Deck
from app.engine.evaluator import evaluate_hand, evaluate_5_cards, HandRank
from app.engine.pot import PotManager
from app.engine.table import Player, PlayerStatus
from app.engine.game import TexasHoldemGame, Street, ActionType


def test_card_creation_and_string_representation():
    c1 = Card.from_str("Ah")
    assert c1.rank == Rank.ACE
    assert c1.suit == Suit.HEARTS
    assert c1.to_dict()["display"] == "A♥"

    c2 = Card.from_str("10s")
    assert c2.rank == Rank.TEN
    assert c2.suit == Suit.SPADES

    c3 = Card.from_str("Td")
    assert c3.rank == Rank.TEN
    assert c3.suit == Suit.DIAMONDS


def test_deck_unique_and_draw():
    deck = Deck()
    assert len(deck) == 52
    drawn = deck.draw(5)
    assert len(drawn) == 5
    assert len(deck) == 47
    # All 52 cards unique
    all_cards = drawn + deck.draw(47)
    assert len(set(all_cards)) == 52


def test_hand_evaluator_royal_flush():
    cards = [
        Card.from_str("Ah"),
        Card.from_str("Kh"),
        Card.from_str("Qh"),
        Card.from_str("Jh"),
        Card.from_str("Th"),
        Card.from_str("2c"),
        Card.from_str("3d"),
    ]
    ev = evaluate_hand(cards)
    assert ev.rank_type == HandRank.STRAIGHT_FLUSH
    assert "Royal Flush" in ev.description


def test_hand_evaluator_wheel_straight():
    # A-2-3-4-5 wheel straight
    wheel = [
        Card.from_str("Ah"),
        Card.from_str("2c"),
        Card.from_str("3d"),
        Card.from_str("4s"),
        Card.from_str("5h"),
        Card.from_str("9d"),
        Card.from_str("Kd")
    ]
    ev_wheel = evaluate_hand(wheel)
    assert ev_wheel.rank_type == HandRank.STRAIGHT
    assert ev_wheel.score_tuple == (HandRank.STRAIGHT.value, 5)

    # 6-high straight (2-3-4-5-6) beats 5-high straight
    six_high = [
        Card.from_str("6s"),
        Card.from_str("2c"),
        Card.from_str("3d"),
        Card.from_str("4s"),
        Card.from_str("5h"),
        Card.from_str("9d"),
        Card.from_str("Kd")
    ]
    ev_six = evaluate_hand(six_high)
    assert ev_six.rank_type == HandRank.STRAIGHT
    assert ev_six > ev_wheel


def test_hand_evaluator_two_pair_kickers():
    # Player 1: AA KK with Queen kicker
    h1 = [
        Card.from_str("As"), Card.from_str("Ad"),
        Card.from_str("Ks"), Card.from_str("Kd"),
        Card.from_str("Qh"), Card.from_str("2c"), Card.from_str("3c")
    ]
    # Player 2: AA KK with Jack kicker
    h2 = [
        Card.from_str("Ah"), Card.from_str("Ac"),
        Card.from_str("Kh"), Card.from_str("Kc"),
        Card.from_str("Jd"), Card.from_str("4s"), Card.from_str("5s")
    ]
    ev1 = evaluate_hand(h1)
    ev2 = evaluate_hand(h2)
    assert ev1.rank_type == HandRank.TWO_PAIR
    assert ev2.rank_type == HandRank.TWO_PAIR
    assert ev1 > ev2


def test_hand_evaluator_quads_over_full_house():
    quads = [
        Card.from_str("8s"), Card.from_str("8h"), Card.from_str("8d"), Card.from_str("8c"),
        Card.from_str("Ad"), Card.from_str("2c"), Card.from_str("3h")
    ]
    full_house = [
        Card.from_str("As"), Card.from_str("Ah"), Card.from_str("Ac"),
        Card.from_str("Kd"), Card.from_str("Ks"),
        Card.from_str("2c"), Card.from_str("3h")
    ]
    ev_quads = evaluate_hand(quads)
    ev_fh = evaluate_hand(full_house)
    assert ev_quads.rank_type == HandRank.FOUR_OF_A_KIND
    assert ev_fh.rank_type == HandRank.FULL_HOUSE
    assert ev_quads > ev_fh


def test_side_pots_calculation():
    pm = PotManager()
    # Player 1 contributes 100 (all-in)
    # Player 2 contributes 300 (all-in)
    # Player 3 contributes 500
    pm.add_bet("P1", 100)
    pm.add_bet("P2", 300)
    pm.add_bet("P3", 500)

    all_ins = {"P1", "P2"}
    pots = pm.calculate_side_pots(all_ins)

    # Expected:
    # Main pot: 100 * 3 = 300 (eligible: P1, P2, P3)
    # Side pot 1: (300-100) * 2 = 400 (eligible: P2, P3)
    # Side pot 2: (500-300) * 1 = 200 (eligible: P3)
    assert len(pots) == 3
    assert pots[0].amount == 300
    assert set(pots[0].eligible_player_ids) == {"P1", "P2", "P3"}

    assert pots[1].amount == 400
    assert set(pots[1].eligible_player_ids) == {"P2", "P3"}

    assert pots[2].amount == 200
    assert set(pots[2].eligible_player_ids) == {"P3"}


def test_game_uncontested_fold():
    game = TexasHoldemGame(table_id="test_tbl", small_blind=10, big_blind=20)
    p1 = Player(id="p1", name="Alice", chips=1000, seat_number=0)
    p2 = Player(id="p2", name="Bob", chips=1000, seat_number=1)
    game.add_player(p1)
    game.add_player(p2)

    started = game.start_hand()
    assert started is True
    assert game.street == Street.PREFLOP

    # In heads-up, p1 is button/SB, acts first
    actor_id = game.players[game.current_actor_idx].id
    # Alice folds
    game.handle_action(actor_id, ActionType.FOLD.value)

    assert game.street == Street.COMPLETED
    assert game.hand_summary["type"] == "uncontested"
    # Bob wins blinds (10 + 20 = 30 chips)
    winner_id = game.hand_summary["winner_id"]
    other_id = "p2" if actor_id == "p1" else "p1"
    assert winner_id == other_id
    assert game.get_player(winner_id).chips == 1010  # 1000 - 20 (bb posted) + 30 (pot won) = 1010


def test_game_full_hand_to_showdown():
    game = TexasHoldemGame(table_id="test_tbl", small_blind=10, big_blind=20)
    p1 = Player(id="p1", name="Alice", chips=1000, seat_number=0)
    p2 = Player(id="p2", name="Bob", chips=1000, seat_number=1)
    game.add_player(p1)
    game.add_player(p2)
    game.start_hand()

    # Preflop:
    # First actor calls BB
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CALL.value)
    # Next actor checks
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)

    # Street is now FLOP!
    assert game.street == Street.FLOP
    assert len(game.community_cards) == 3

    # Flop: Check-Check
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)

    # Street is now TURN!
    assert game.street == Street.TURN
    assert len(game.community_cards) == 4

    # Turn: Check-Check
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)

    # Street is now RIVER!
    assert game.street == Street.RIVER
    assert len(game.community_cards) == 5

    # River: Check-Check
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)

    # Showdown!
    assert game.street == Street.COMPLETED
    assert game.hand_summary["type"] == "showdown"
    assert len(game.hand_summary["awards"]) > 0


def test_chip_conservation():
    """Verify that total chips in the game remain exactly constant across the hand."""
    game = TexasHoldemGame(table_id="conserve_test", small_blind=10, big_blind=20)
    starting_chips = 1000
    p1 = Player(id="p1", name="Alice", chips=starting_chips, seat_number=0)
    p2 = Player(id="p2", name="Bob", chips=starting_chips, seat_number=1)
    game.add_player(p1)
    game.add_player(p2)

    total_initial = p1.chips + p2.chips
    game.start_hand()

    # Preflop: Call and Check
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CALL.value)
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)

    # Flop: Bet and Call
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.BET.value, 40)
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CALL.value)

    # Turn: Check and Check
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)

    # River: Check and Check
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)
    actor = game.players[game.current_actor_idx]
    game.handle_action(actor.id, ActionType.CHECK.value)

    assert game.street == Street.COMPLETED
    total_final = p1.chips + p2.chips
    assert total_final == total_initial, f"Chip leak! Expected {total_initial}, got {total_final}"


def test_uncalled_bet_refund():
    pm = PotManager()
    # P1 has 100 chips (all-in)
    # P2 has 300 chips (bets 300)
    pm.add_bet("P1", 100)
    pm.add_bet("P2", 300)
    pots = pm.calculate_side_pots({"P1"})

    # Main pot: 100 * 2 = 200 (eligible: P1, P2)
    # Side pot: 200 (eligible: P2 only) -> uncalled bet
    assert len(pots) == 2
    assert pots[0].amount == 200
    assert set(pots[0].eligible_player_ids) == {"P1", "P2"}
    assert pots[1].amount == 200
    assert pots[1].eligible_player_ids == ["P2"]

