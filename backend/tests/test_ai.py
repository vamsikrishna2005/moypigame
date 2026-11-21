import pytest
from app.engine.card import Card
from app.engine.table import Player
from app.engine.game import TexasHoldemGame
from app.ai.equity import calculate_equity
from app.ai.decision_maker import decide_action, AI_PROFILES


def test_equity_pocket_aces_vs_random():
    aa = [Card.from_str("As"), Card.from_str("Ah")]
    win_rate, tie_rate, loss_rate = calculate_equity(aa, [], num_opponents=1, simulations=200)
    # AA vs random hand is ~80-85% equity
    assert win_rate + tie_rate > 0.70


def test_equity_72_offsuit_lower():
    bad_hand = [Card.from_str("7s"), Card.from_str("2d")]
    win_rate, tie_rate, loss_rate = calculate_equity(bad_hand, [], num_opponents=1, simulations=200)
    assert win_rate < 0.45


def test_all_personalities_generate_legal_actions():
    game = TexasHoldemGame(table_id="ai_test", small_blind=10, big_blind=20)
    for i, p_type in enumerate(AI_PROFILES.keys()):
        player = Player(
            id=f"bot_{p_type}",
            name=f"Bot_{p_type.capitalize()}",
            chips=1000,
            seat_number=i,
            is_ai=True,
            ai_personality=p_type
        )
        game.add_player(player)

    game.start_hand()
    actor_id = game.players[game.current_actor_idx].id
    legal = game.get_legal_actions(actor_id)

    decision = decide_action(game, actor_id)
    assert decision["action"] in legal["actions"]
    assert "explanation" in decision and len(decision["explanation"]) > 0
