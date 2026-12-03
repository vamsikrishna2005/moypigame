from __future__ import annotations
import secrets
from typing import Dict, Any, List
from app.engine.card import Card
from app.engine.game import TexasHoldemGame, ActionType, Street
from app.ai.equity import calculate_equity


AI_PROFILES = {
    "beginner": {
        "label": "Beginner Bot",
        "description": "Makes straightforward, simple decisions and avoids big bluffs.",
        "bluff_rate": 0.04,
        "aggression": 0.25,
        "tightness": 0.45,
    },
    "conservative": {
        "label": "Conservative Bot",
        "description": "Plays strong starting hands, respects raises, and protects chips.",
        "bluff_rate": 0.03,
        "aggression": 0.30,
        "tightness": 0.72,
    },
    "balanced": {
        "label": "Balanced Bot",
        "description": "Uses a disciplined mix of value bets, position play, and controlled bluffs.",
        "bluff_rate": 0.14,
        "aggression": 0.52,
        "tightness": 0.50,
    },
    "aggressive": {
        "label": "Aggressive Bot",
        "description": "Frequently raises and applies continuous pressure on opponents.",
        "bluff_rate": 0.26,
        "aggression": 0.80,
        "tightness": 0.35,
    },
    "tactical": {
        "label": "Tactical Pro Bot",
        "description": "Evaluates position, pot odds, stack-to-pot ratio, and betting history.",
        "bluff_rate": 0.18,
        "aggression": 0.66,
        "tightness": 0.55,
    },
}

PERSONALITY_ALIASES = {
    "defensive": "conservative",
    "casual": "balanced",
    "expert": "tactical",
    "bluffing": "aggressive",
}


def _preflop_hand_score(cards: List[Card]) -> float:
    """Returns normalized pre-flop strength 0.0 - 1.0 using only the bot's own hole cards."""
    if len(cards) < 2:
        return 0.4
    r1 = max(cards[0].rank.value, cards[1].rank.value)
    r2 = min(cards[0].rank.value, cards[1].rank.value)
    suited = cards[0].suit == cards[1].suit
    gap = r1 - r2

    if r1 == r2:
        # Pocket pairs: 22 ~ 0.58 up to AA = 0.98
        return min(0.98, 0.52 + (r1 / 14.0) * 0.46)

    score = (r1 * 1.4 + r2 * 0.8) / 30.0
    if suited:
        score += 0.08
    if gap <= 2:
        score += 0.05
    elif gap >= 5:
        score -= 0.07
    if r1 >= 13 and r2 >= 10:
        score += 0.10
    return max(0.15, min(0.92, score))


def _relative_position_score(game: TexasHoldemGame, player_id: str) -> float:
    """Returns 0.0 (early/OOP) to 1.0 (button/IP)."""
    active = game.get_unfolded_players()
    if len(active) <= 1:
        return 0.5
    ids = [p.id for p in active]
    if player_id not in ids:
        return 0.5
    if game.dealer_player_id in ids:
        btn_i = ids.index(game.dealer_player_id)
    else:
        btn_i = 0
    my_i = ids.index(player_id)
    # Distance clockwise from button (0 = BTN, 1 = SB, 2 = BB, ... last = CO)
    dist_from_btn = (my_i - btn_i) % len(ids)
    if dist_from_btn == 0:
        return 1.0
    if dist_from_btn <= 2 and game.street != Street.PREFLOP:
        return 0.15  # Out of position post-flop (blinds)
    return round(dist_from_btn / max(1, len(ids) - 1), 2)


def _facing_aggression_count(game: TexasHoldemGame) -> int:
    """Counts raises/bets in the current betting street."""
    street_val = game.street.value
    return sum(
        1
        for a in game.action_history
        if a.get("street") == street_val and a.get("action") in ("bet", "raise", "all_in")
    )


def decide_action(game: TexasHoldemGame, player_id: str) -> Dict[str, Any]:
    """
    Decides the next action for an AI player using ONLY public game info and its own hole cards.
    Never inspects opponent hole cards or undealt deck cards.
    """
    legal = game.get_legal_actions(player_id)
    if not legal or not legal["actions"]:
        return {"action": "check", "amount": 0, "explanation": "No legal actions available."}

    player = game.get_player(player_id)
    if not player:
        return {"action": "fold", "amount": 0, "explanation": "Player not found."}

    raw_key = (player.ai_personality or "balanced").lower()
    personality = PERSONALITY_ALIASES.get(raw_key, raw_key)
    if personality not in AI_PROFILES:
        personality = "balanced"
    profile = AI_PROFILES[personality]

    actions = legal["actions"]
    can_check = ActionType.CHECK.value in actions
    can_call = ActionType.CALL.value in actions
    can_bet = ActionType.BET.value in actions
    can_raise_only = ActionType.RAISE.value in actions
    can_wager = can_bet or can_raise_only
    can_all_in = ActionType.ALL_IN.value in actions

    call_amount = legal["call_amount"]
    pot_total = max(1, legal["pot_total"])
    min_raise = legal["min_raise_total"]
    max_raise = legal["max_raise_total"]
    highest_bet = legal["highest_bet"]

    total_pot_after_call = pot_total + call_amount
    pot_odds = round(call_amount / total_pot_after_call, 3) if total_pot_after_call > 0 else 0.0
    spr = round(player.chips / pot_total, 2)

    active_opponents = max(1, len(game.get_unfolded_players()) - 1)
    sims = 350 if personality == "tactical" else 200
    win_rate, tie_rate, _ = calculate_equity(
        player.cards,
        game.community_cards,
        num_opponents=active_opponents,
        simulations=sims,
    )
    equity = win_rate + (tie_rate * 0.5)

    is_preflop = game.street == Street.PREFLOP
    preflop_str = _preflop_hand_score(player.cards)
    pos_score = _relative_position_score(game, player_id)
    aggression_faced = _facing_aggression_count(game)
    roll = secrets.randbelow(1000) / 1000.0

    def wager_action_name() -> str:
        if can_bet:
            return ActionType.BET.value
        if can_raise_only:
            return ActionType.RAISE.value
        return ActionType.ALL_IN.value

    def clamped_wager(target: int) -> int:
        return min(max_raise, max(min_raise, int(target)))

    # 1. Tactical Pro Bot (Position + Pot Odds + SPR + Betting History + Equity)
    if personality == "tactical":
        effective_strength = (
            (preflop_str * 0.55 + equity * 0.45) if is_preflop else equity
        ) + (pos_score - 0.5) * 0.07

        if can_check:
            if effective_strength > 0.60 or (pos_score >= 0.7 and roll < profile["bluff_rate"] and aggression_faced == 0):
                if can_wager:
                    size = int(pot_total * (0.65 if spr > 2 else 0.8)) + highest_bet
                    amt = clamped_wager(size)
                    return {
                        "action": wager_action_name(),
                        "amount": amt,
                        "explanation": f"Tactical {wager_action_name()} ${amt} from position ({int(pos_score*100)}%) with {int(equity*100)}% equity."
                    }
            return {
                "action": ActionType.CHECK.value,
                "amount": 0,
                "explanation": f"Tactical check to realize equity ({int(equity*100)}%) with SPR {spr}."
            }

        # Facing a bet/raise
        needed = pot_odds + (0.04 if aggression_faced >= 2 else 0.0)
        if effective_strength >= needed:
            if effective_strength > 0.68 and can_wager and roll < profile["aggression"]:
                amt = clamped_wager(highest_bet * 2 + game.big_blind)
                return {
                    "action": wager_action_name(),
                    "amount": amt,
                    "explanation": f"Tactical value raise to ${amt}: equity ({int(equity*100)}%) beats pot odds ({int(pot_odds*100)}%)."
                }
            if can_call:
                return {
                    "action": ActionType.CALL.value,
                    "amount": call_amount,
                    "explanation": f"Tactical call ${call_amount} (equity {int(equity*100)}% vs pot odds {int(pot_odds*100)}%)."
                }
            if can_all_in:
                return {"action": ActionType.ALL_IN.value, "amount": max_raise, "explanation": "Tactical all-in with strong pot odds."}

        if can_wager and pos_score >= 0.75 and roll < profile["bluff_rate"] and (needed - effective_strength) < 0.12:
            amt = clamped_wager(int(pot_total * 0.7) + highest_bet)
            return {
                "action": wager_action_name(),
                "amount": amt,
                "explanation": f"Tactical semi-bluff raise to ${amt} leveraging late position."
            }
        return {
            "action": ActionType.FOLD.value,
            "amount": 0,
            "explanation": f"Tactical fold: {int(pot_odds*100)}% pot odds exceed hand equity ({int(equity*100)}%)."
        }

    # 2. Conservative Bot (Strong starting hands, cautious post-flop)
    if personality == "conservative":
        hand_score = preflop_str if is_preflop else equity
        if can_check:
            if hand_score > 0.72 and can_wager:
                amt = clamped_wager(highest_bet + game.big_blind * 2)
                return {
                    "action": wager_action_name(),
                    "amount": amt,
                    "explanation": f"Conservative value wager ${amt} with premium holding."
                }
            return {"action": ActionType.CHECK.value, "amount": 0, "explanation": "Conservative check to keep pot controlled."}

        threshold = 0.62 if is_preflop else max(0.52, pot_odds + 0.10)
        if hand_score >= threshold and call_amount <= player.chips * 0.45:
            if hand_score > 0.84 and can_wager and roll < 0.35:
                amt = clamped_wager(highest_bet * 2)
                return {"action": wager_action_name(), "amount": amt, "explanation": "Conservative raise with monster hand."}
            if can_call:
                return {"action": ActionType.CALL.value, "amount": call_amount, "explanation": "Conservative call with strong hand."}
        elif hand_score > 0.80 and can_all_in:
            return {"action": ActionType.ALL_IN.value, "amount": max_raise, "explanation": "Conservative all-in with top-tier hand."}
        return {"action": ActionType.FOLD.value, "amount": 0, "explanation": "Conservative fold to protect stack for stronger spots."}

    # 3. Aggressive Bot (Frequent raises & pressure)
    if personality == "aggressive":
        if can_check:
            if (equity > 0.42 or roll < 0.42 + pos_score * 0.15) and can_wager:
                amt = clamped_wager(int(pot_total * 0.75) + game.big_blind + highest_bet)
                return {
                    "action": wager_action_name(),
                    "amount": amt,
                    "explanation": f"Aggressive {wager_action_name()} ${amt} to pressure opponents."
                }
            return {"action": ActionType.CHECK.value, "amount": 0, "explanation": "Aggressive check to trap."}

        if equity > 0.36 or (is_preflop and preflop_str > 0.48):
            if can_wager and roll < 0.48 and aggression_faced < 3:
                amt = clamped_wager(highest_bet * 2 + game.big_blind)
                return {
                    "action": wager_action_name(),
                    "amount": amt,
                    "explanation": f"Aggressive re-raise to ${amt} applying fold equity pressure."
                }
            if can_call:
                return {"action": ActionType.CALL.value, "amount": call_amount, "explanation": "Aggressive call keeping pressure on."}
            if can_all_in:
                return {"action": ActionType.ALL_IN.value, "amount": max_raise, "explanation": "Aggressive shove all-in."}
        if roll < profile["bluff_rate"] and can_wager and aggression_faced <= 1:
            amt = clamped_wager(int(pot_total * 0.8) + highest_bet)
            return {"action": wager_action_name(), "amount": amt, "explanation": "Aggressive bluff raise representing strength."}
        return {"action": ActionType.FOLD.value, "amount": 0, "explanation": "Aggressive fold against heavy action with weak cards."}

    # 4. Balanced Bot (Mixed value & positional play)
    if personality == "balanced":
        if can_check:
            if (equity > 0.56 or (pos_score > 0.65 and roll < profile["bluff_rate"])) and can_wager:
                amt = clamped_wager(int(pot_total * 0.55) + highest_bet)
                return {
                    "action": wager_action_name(),
                    "amount": amt,
                    "explanation": f"Balanced wager ${amt} mixing value and semi-bluffs."
                }
            return {"action": ActionType.CHECK.value, "amount": 0, "explanation": "Balanced check."}

        if equity >= max(0.32, pot_odds * 0.95) or (is_preflop and preflop_str > 0.55 and call_amount <= game.big_blind * 3):
            if equity > 0.68 and can_wager and roll < profile["aggression"]:
                amt = clamped_wager(highest_bet * 2)
                return {"action": wager_action_name(), "amount": amt, "explanation": "Balanced value raise."}
            if can_call:
                return {"action": ActionType.CALL.value, "amount": call_amount, "explanation": "Balanced call based on hand equity."}
            if can_all_in:
                return {"action": ActionType.ALL_IN.value, "amount": max_raise, "explanation": "Balanced all-in call."}
        return {"action": ActionType.FOLD.value, "amount": 0, "explanation": "Balanced fold facing unfavorable odds."}

    # 5. Beginner Bot (Simple, intuitive rules)
    if can_check:
        if equity > 0.72 and can_wager:
            amt = clamped_wager(highest_bet + game.big_blind)
            return {"action": wager_action_name(), "amount": amt, "explanation": "Beginner bet with a clearly strong hand."}
        return {"action": ActionType.CHECK.value, "amount": 0, "explanation": "Beginner checked to see a free card."}

    if call_amount <= game.big_blind * 2 or equity > 0.55:
        if can_call:
            return {"action": ActionType.CALL.value, "amount": call_amount, "explanation": "Beginner called a manageable bet."}
        if can_all_in:
            return {"action": ActionType.ALL_IN.value, "amount": max_raise, "explanation": "Beginner went all-in."}
    return {"action": ActionType.FOLD.value, "amount": 0, "explanation": "Beginner folded facing a large bet."}
