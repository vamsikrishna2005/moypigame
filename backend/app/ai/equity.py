from __future__ import annotations
import secrets
import random
from typing import List, Tuple
from app.engine.card import Card, Rank, Suit
from app.engine.deck import Deck
from app.engine.evaluator import evaluate_hand


def calculate_equity(
    hole_cards: List[Card],
    community_cards: List[Card],
    num_opponents: int = 1,
    simulations: int = 300
) -> Tuple[float, float, float]:
    """
    Monte Carlo equity estimation.
    Returns: (win_rate, tie_rate, loss_rate)
    win_rate + tie_rate is often referred to as hand equity.
    """
    if not hole_cards:
        return 0.5, 0.0, 0.5

    # Cards that cannot be dealt
    known_cards = set(hole_cards + community_cards)
    available_cards = [
        Card(rank, suit)
        for suit in Suit
        for rank in Rank
        if Card(rank, suit) not in known_cards
    ]

    cards_needed_community = 5 - len(community_cards)
    cards_needed_total = cards_needed_community + (num_opponents * 2)

    if len(available_cards) < cards_needed_total:
        return 0.5, 0.0, 0.5

    wins = 0
    ties = 0
    losses = 0

    rng = random.Random()

    for _ in range(simulations):
        sampled = rng.sample(available_cards, cards_needed_total)
        sim_community = community_cards + sampled[:cards_needed_community]

        my_eval = evaluate_hand(hole_cards + sim_community)

        idx = cards_needed_community
        opponent_evals = []
        for _ in range(num_opponents):
            opp_hole = sampled[idx:idx+2]
            idx += 2
            opp_eval = evaluate_hand(opp_hole + sim_community)
            opponent_evals.append(opp_eval)

        best_opp = max(opponent_evals)
        if my_eval > best_opp:
            wins += 1
        elif my_eval == best_opp:
            ties += 1
        else:
            losses += 1

    total = simulations
    return round(wins / total, 3), round(ties / total, 3), round(losses / total, 3)
