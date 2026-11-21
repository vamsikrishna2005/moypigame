from __future__ import annotations
import random
from typing import Dict, Any, List, Optional
from app.engine.card import Card
from app.engine.game import TexasHoldemGame, ActionType, Street
from app.ai.equity import calculate_equity


AI_PROFILES = {
    "beginner": {
        "label": "Beginner Bot",
        "description": "Plays passively, calls small bets, folds to big aggression, rarely bluffs.",
        "bluff_rate": 0.05,
        "aggression": 0.2,
        "tightness": 0.4,
    },
    "casual": {
        "label": "Casual Bot",
        "description": "Plays straightforward ABC poker based on face value of cards.",
        "bluff_rate": 0.12,
        "aggression": 0.45,
        "tightness": 0.5,
    },
    "aggressive": {
        "label": "Aggressive Bot",
        "description": "Bets and raises frequently, punishes passive checks, bets heavily on draws.",
        "bluff_rate": 0.25,
        "aggression": 0.8,
        "tightness": 0.35,
    },
    "defensive": {
        "label": "Defensive Bot",
        "description": "Very tight-passive (rock). Only bets or calls with premium hands.",
        "bluff_rate": 0.02,
        "aggression": 0.25,
        "tightness": 0.75,
    },
    "bluffing": {
        "label": "Bluffing Bot",
        "description": "Loves to bet when opponents show weakness and represents big cards on scare boards.",
        "bluff_rate": 0.38,
        "aggression": 0.7,
        "tightness": 0.4,
    },
    "expert": {
        "label": "Expert GTO Bot",
        "description": "Calculates pot odds, equity against opponent ranges, stack-to-pot ratios, and mixed strategies.",
        "bluff_rate": 0.18,
        "aggression": 0.65,
        "tightness": 0.55,
    }
}


def decide_action(
    game: TexasHoldemGame,
    player_id: str
) -> Dict[str, Any]:
    """
    Decides the next action for an AI player.
    Returns: {"action": "call" | "raise" | "check" | "fold" | "all_in", "amount": int, "explanation": str}
    """
    legal = game.get_legal_actions(player_id)
    if not legal or not legal["actions"]:
        return {"action": "check", "amount": 0, "explanation": "No legal actions available."}

    player = game.get_player(player_id)
    if not player:
        return {"action": "fold", "amount": 0, "explanation": "Player not found."}

    personality_key = player.ai_personality or "casual"
    profile = AI_PROFILES.get(personality_key, AI_PROFILES["casual"])

    actions = legal["actions"]
    can_check = ActionType.CHECK.value in actions
    can_call = ActionType.CALL.value in actions
    can_raise = ActionType.RAISE.value in actions or ActionType.BET.value in actions
    to_call = legal["to_call"]
    call_amount = legal["call_amount"]
    pot_total = legal["pot_total"]
    min_raise = legal["min_raise_total"]
    max_raise = legal["max_raise_total"]

    # Calculate Pot Odds
    total_pot_after_call = pot_total + call_amount
    pot_odds = round(call_amount / total_pot_after_call, 3) if total_pot_after_call > 0 else 0.0

    # Calculate Equity
    active_opponents = len(game.get_unfolded_players()) - 1
    active_opponents = max(1, active_opponents)
    win_rate, tie_rate, loss_rate = calculate_equity(
        player.cards,
        game.community_cards,
        num_opponents=active_opponents,
        simulations=200 if personality_key != "expert" else 400
    )
    total_equity = win_rate + (tie_rate * 0.5)

    rng = random.Random()
    roll = rng.random()

    # Preflop basic hand strength heuristic if no community cards yet
    is_preflop = (game.street == Street.PREFLOP)
    c1, c2 = player.cards[0], player.cards[1]
    is_pair = (c1.rank == c2.rank)
    is_suited = (c1.suit == c2.suit)
    high_card_val = max(c1.rank.value, c2.rank.value)

    # 1. Expert Bot Strategy (Mathematical / Pot Odds / EV)
    if personality_key == "expert":
        ev = (total_equity * total_pot_after_call) - call_amount
        if can_check:
            if total_equity > 0.65 or (roll < profile["bluff_rate"] and total_equity > 0.3):
                # Value bet or semi-bluff bet
                bet_amt = min(max_raise, max(min_raise, int(pot_total * 0.6)))
                action_name = ActionType.BET.value if ActionType.BET.value in actions else ActionType.RAISE.value
                return {
                    "action": action_name,
                    "amount": bet_amt,
                    "explanation": f"Expert bet {bet_amt} for value/protection with {int(total_equity*100)}% equity."
                }
            return {
                "action": ActionType.CHECK.value,
                "amount": 0,
                "explanation": f"Expert checked with {int(total_equity*100)}% equity to control pot size."
            }

        # Facing a bet
        if total_equity >= pot_odds:
            # Positive EV call or raise
            if total_equity > 0.7 and can_raise and roll < profile["aggression"]:
                raise_target = min(max_raise, max(min_raise, legal["highest_bet"] * 2 + game.big_blind))
                return {
                    "action": ActionType.RAISE.value,
                    "amount": raise_target,
                    "explanation": f"Expert raised with strong equity ({int(total_equity*100)}%) exceeding pot odds ({int(pot_odds*100)}%)."
                }
            return {
                "action": ActionType.CALL.value,
                "amount": call_amount,
                "explanation": f"Expert calculated pot odds of {int(pot_odds*100)}% vs {int(total_equity*100)}% equity; mathematically profitable call."
            }
        else:
            # Negative EV facing bet
            # Occasional float/bluff if equity is close and bluff roll succeeds
            if can_raise and roll < profile["bluff_rate"] and (pot_odds - total_equity < 0.1):
                raise_target = min(max_raise, max(min_raise, int(pot_total * 0.75)))
                return {
                    "action": ActionType.RAISE.value,
                    "amount": raise_target,
                    "explanation": f"Expert executed a semi-bluff raise based on board texture."
                }
            return {
                "action": ActionType.FOLD.value,
                "amount": 0,
                "explanation": f"Expert folded: pot odds ({int(pot_odds*100)}%) exceeded estimated equity ({int(total_equity*100)}%)."
            }

    # 2. Aggressive Bot Strategy
    if personality_key == "aggressive":
        if can_check:
            if total_equity > 0.45 or roll < 0.4:
                bet_amt = min(max_raise, max(min_raise, int(pot_total * 0.7) + game.big_blind))
                action_name = ActionType.BET.value if ActionType.BET.value in actions else ActionType.RAISE.value
                return {
                    "action": action_name,
                    "amount": bet_amt,
                    "explanation": f"Aggressive bot fired an aggressive bet of {bet_amt}."
                }
            return {"action": ActionType.CHECK.value, "amount": 0, "explanation": "Aggressive bot checked."}

        # Facing bet
        if total_equity > 0.35:
            if can_raise and roll < 0.5:
                raise_target = min(max_raise, max(min_raise, legal["highest_bet"] * 2))
                return {
                    "action": ActionType.RAISE.value,
                    "amount": raise_target,
                    "explanation": f"Aggressive bot re-raised to put maximum pressure on opponents."
                }
            return {"action": ActionType.CALL.value, "amount": call_amount, "explanation": "Aggressive bot called the bet."}
        elif can_check:
            return {"action": ActionType.CHECK.value, "amount": 0, "explanation": "Aggressive bot checked."}
        else:
            return {"action": ActionType.FOLD.value, "amount": 0, "explanation": "Aggressive bot folded due to low equity."}

    # 3. Bluffing Bot Strategy
    if personality_key == "bluffing":
        # If roll is below bluff_rate, bluff with raise or bet
        if roll < profile["bluff_rate"]:
            if can_raise:
                target_amt = min(max_raise, max(min_raise, int(pot_total * 0.8) + game.big_blind))
                action_name = ActionType.BET.value if can_check else ActionType.RAISE.value
                return {
                    "action": action_name,
                    "amount": target_amt,
                    "explanation": f"Bluffing bot made a bold deceptive bet representing a monster hand!"
                }

    # 4. Defensive / Tight Bot Strategy
    if personality_key == "defensive":
        if can_check:
            if total_equity > 0.75:
                bet_amt = min(max_raise, max(min_raise, game.big_blind * 2))
                return {"action": ActionType.BET.value, "amount": bet_amt, "explanation": "Defensive bot bet safely with premium hand."}
            return {"action": ActionType.CHECK.value, "amount": 0, "explanation": "Defensive bot checked cautiously."}

        if total_equity > 0.55:
            return {"action": ActionType.CALL.value, "amount": call_amount, "explanation": "Defensive bot called with solid hand strength."}
        else:
            return {"action": ActionType.FOLD.value, "amount": 0, "explanation": "Defensive bot folded to preserve chip stack."}

    # 5. Beginner Bot Strategy
    if personality_key == "beginner":
        if can_check:
            return {"action": ActionType.CHECK.value, "amount": 0, "explanation": "Beginner bot checked to see next card for free."}
        # Calls small bets, folds large bets
        if call_amount <= game.big_blind * 2:
            return {"action": ActionType.CALL.value, "amount": call_amount, "explanation": "Beginner bot called a small bet."}
        return {"action": ActionType.FOLD.value, "amount": 0, "explanation": "Beginner bot folded facing a steep bet."}

    # 6. Casual Bot (Default ABC Poker)
    if can_check:
        if total_equity > 0.55 and can_raise:
            bet_amt = min(max_raise, max(min_raise, int(pot_total * 0.5)))
            return {"action": ActionType.BET.value, "amount": bet_amt, "explanation": "Casual bot made a standard value bet."}
        return {"action": ActionType.CHECK.value, "amount": 0, "explanation": "Casual bot checked."}

    if total_equity >= 0.35 or call_amount <= game.big_blind:
        return {"action": ActionType.CALL.value, "amount": call_amount, "explanation": "Casual bot called with decent cards."}
    return {"action": ActionType.FOLD.value, "amount": 0, "explanation": "Casual bot folded weak hand."}
