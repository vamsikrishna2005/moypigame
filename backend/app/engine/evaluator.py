from __future__ import annotations
from enum import IntEnum
from itertools import combinations
from typing import List, Tuple, Dict, Any, Optional
from collections import Counter
from app.engine.card import Card, Rank, Suit


class HandRank(IntEnum):
    HIGH_CARD = 1
    ONE_PAIR = 2
    TWO_PAIR = 3
    THREE_OF_A_KIND = 4
    STRAIGHT = 5
    FLUSH = 6
    FULL_HOUSE = 7
    FOUR_OF_A_KIND = 8
    STRAIGHT_FLUSH = 9

    @property
    def display_name(self) -> str:
        names = {
            1: "High Card",
            2: "One Pair",
            3: "Two Pair",
            4: "Three of a Kind",
            5: "Straight",
            6: "Flush",
            7: "Full House",
            8: "Four of a Kind",
            9: "Straight Flush"
        }
        return names[self.value]


class HandEvaluation:
    __slots__ = ("rank_type", "score_tuple", "best_cards", "description", "kickers_explanation")

    def __init__(
        self,
        rank_type: HandRank,
        score_tuple: Tuple[int, ...],
        best_cards: List[Card],
        description: str,
        kickers_explanation: str = ""
    ):
        self.rank_type = rank_type
        self.score_tuple = score_tuple
        self.best_cards = best_cards
        self.description = description
        self.kickers_explanation = kickers_explanation

    def __lt__(self, other: HandEvaluation) -> bool:
        return self.score_tuple < other.score_tuple

    def __gt__(self, other: HandEvaluation) -> bool:
        return self.score_tuple > other.score_tuple

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, HandEvaluation):
            return False
        return self.score_tuple == other.score_tuple

    def __repr__(self) -> str:
        return f"<HandEvaluation: {self.description} | {self.best_cards}>"

    def to_dict(self) -> Dict[str, Any]:
        return {
            "rank_type": self.rank_type.value,
            "rank_name": self.rank_type.display_name,
            "description": self.description,
            "kickers_explanation": self.kickers_explanation,
            "best_cards": [c.to_dict() for c in self.best_cards],
            "score": list(self.score_tuple)
        }


def _get_straight_high(ranks: List[int]) -> Optional[int]:
    """Given sorted unique ranks descending, returns the high card of straight or None.
    Handles Ace-low wheel (A, 5, 4, 3, 2) where high card is 5."""
    unique_ranks = sorted(set(ranks), reverse=True)
    if len(unique_ranks) < 5:
        return None

    # Check normal straights
    for i in range(len(unique_ranks) - 4):
        window = unique_ranks[i:i+5]
        if window[0] - window[4] == 4 and len(set(window)) == 5:
            return window[0]

    # Check 5-high straight (wheel): A, 5, 4, 3, 2
    if 14 in unique_ranks and {5, 4, 3, 2}.issubset(unique_ranks):
        return 5

    return None


def evaluate_5_cards(cards: List[Card]) -> HandEvaluation:
    """Evaluates exactly 5 cards and returns HandEvaluation with full tie-breaker score tuple."""
    if len(cards) != 5:
        raise ValueError(f"evaluate_5_cards expects exactly 5 cards, got {len(cards)}")

    # Sort descending by rank
    sorted_cards = sorted(cards, key=lambda c: c.rank.value, reverse=True)
    ranks = [c.rank.value for c in sorted_cards]
    suits = [c.suit.value for c in sorted_cards]

    is_flush = len(set(suits)) == 1
    straight_high = _get_straight_high(ranks)
    is_straight = straight_high is not None

    rank_counts = Counter(ranks)
    # Sort groups by count descending, then by rank descending
    grouped = sorted(rank_counts.items(), key=lambda x: (x[1], x[0]), reverse=True)
    counts = [item[1] for item in grouped]
    group_ranks = [item[0] for item in grouped]

    # 1. Straight Flush / Royal Flush
    if is_flush and is_straight:
        if straight_high == 14:
            desc = "Royal Flush"
        elif straight_high == 5:
            desc = "Straight Flush, Five High (Wheel)"
        else:
            high_name = Rank(straight_high).full_name
            desc = f"Straight Flush, {high_name} High"
        score = (HandRank.STRAIGHT_FLUSH.value, straight_high)
        # Reorder cards if wheel to put Ace last
        if straight_high == 5:
            wheel_cards = [c for c in sorted_cards if c.rank.value != 14] + [c for c in sorted_cards if c.rank.value == 14]
            return HandEvaluation(HandRank.STRAIGHT_FLUSH, score, wheel_cards, desc)
        return HandEvaluation(HandRank.STRAIGHT_FLUSH, score, sorted_cards, desc)

    # 2. Four of a Kind
    if counts[0] == 4:
        quad_rank = group_ranks[0]
        kicker_rank = group_ranks[1]
        desc = f"Four of a Kind, {Rank(quad_rank).full_name}s"
        kicker_exp = f"Kicker: {Rank(kicker_rank).full_name}"
        score = (HandRank.FOUR_OF_A_KIND.value, quad_rank, kicker_rank)
        ordered_cards = [c for c in sorted_cards if c.rank.value == quad_rank] + \
                        [c for c in sorted_cards if c.rank.value == kicker_rank]
        return HandEvaluation(HandRank.FOUR_OF_A_KIND, score, ordered_cards, desc, kicker_exp)

    # 3. Full House
    if counts == [3, 2]:
        trips = group_ranks[0]
        pair = group_ranks[1]
        desc = f"Full House, {Rank(trips).full_name}s full of {Rank(pair).full_name}s"
        score = (HandRank.FULL_HOUSE.value, trips, pair)
        ordered_cards = [c for c in sorted_cards if c.rank.value == trips] + \
                        [c for c in sorted_cards if c.rank.value == pair]
        return HandEvaluation(HandRank.FULL_HOUSE, score, ordered_cards, desc)

    # 4. Flush
    if is_flush:
        high_name = Rank(ranks[0]).full_name
        desc = f"Flush, {high_name} High"
        score = (HandRank.FLUSH.value, *ranks)
        kicker_exp = f"Ranks: {', '.join(Rank(r).full_name for r in ranks)}"
        return HandEvaluation(HandRank.FLUSH, score, sorted_cards, desc, kicker_exp)

    # 5. Straight
    if is_straight:
        if straight_high == 5:
            desc = "Straight, Five High (Wheel A-2-3-4-5)"
            wheel_cards = [c for c in sorted_cards if c.rank.value != 14] + [c for c in sorted_cards if c.rank.value == 14]
            score = (HandRank.STRAIGHT.value, 5)
            return HandEvaluation(HandRank.STRAIGHT, score, wheel_cards, desc)
        high_name = Rank(straight_high).full_name
        desc = f"Straight, {high_name} High"
        score = (HandRank.STRAIGHT.value, straight_high)
        return HandEvaluation(HandRank.STRAIGHT, score, sorted_cards, desc)

    # 6. Three of a Kind
    if counts[0] == 3:
        trips = group_ranks[0]
        kickers = group_ranks[1:]
        desc = f"Three of a Kind, {Rank(trips).full_name}s"
        kicker_exp = f"Kickers: {', '.join(Rank(k).full_name for k in kickers)}"
        score = (HandRank.THREE_OF_A_KIND.value, trips, *kickers)
        ordered_cards = [c for c in sorted_cards if c.rank.value == trips] + \
                        [c for c in sorted_cards if c.rank.value != trips]
        return HandEvaluation(HandRank.THREE_OF_A_KIND, score, ordered_cards, desc, kicker_exp)

    # 7. Two Pair
    if counts == [2, 2, 1]:
        high_pair = group_ranks[0]
        low_pair = group_ranks[1]
        kicker = group_ranks[2]
        desc = f"Two Pair, {Rank(high_pair).full_name}s and {Rank(low_pair).full_name}s"
        kicker_exp = f"Kicker: {Rank(kicker).full_name}"
        score = (HandRank.TWO_PAIR.value, high_pair, low_pair, kicker)
        ordered_cards = [c for c in sorted_cards if c.rank.value == high_pair] + \
                        [c for c in sorted_cards if c.rank.value == low_pair] + \
                        [c for c in sorted_cards if c.rank.value == kicker]
        return HandEvaluation(HandRank.TWO_PAIR, score, ordered_cards, desc, kicker_exp)

    # 8. One Pair
    if counts[0] == 2:
        pair = group_ranks[0]
        kickers = group_ranks[1:]
        desc = f"One Pair of {Rank(pair).full_name}s"
        kicker_exp = f"Kickers: {', '.join(Rank(k).full_name for k in kickers)}"
        score = (HandRank.ONE_PAIR.value, pair, *kickers)
        ordered_cards = [c for c in sorted_cards if c.rank.value == pair] + \
                        [c for c in sorted_cards if c.rank.value != pair]
        return HandEvaluation(HandRank.ONE_PAIR, score, ordered_cards, desc, kicker_exp)

    # 9. High Card
    high_name = Rank(ranks[0]).full_name
    desc = f"High Card, {high_name}"
    kicker_exp = f"Kickers: {', '.join(Rank(r).full_name for r in ranks[1:])}"
    score = (HandRank.HIGH_CARD.value, *ranks)
    return HandEvaluation(HandRank.HIGH_CARD, score, sorted_cards, desc, kicker_exp)


def evaluate_hand(cards: List[Card]) -> HandEvaluation:
    """Evaluates any collection of 5 to 7 cards (standard Texas Hold'em).
    Finds the single best 5-card combination out of C(n, 5)."""
    if len(cards) < 5:
        raise ValueError(f"Need at least 5 cards to evaluate, got {len(cards)}")
    if len(cards) == 5:
        return evaluate_5_cards(cards)

    best_eval: Optional[HandEvaluation] = None
    for combo in combinations(cards, 5):
        current_eval = evaluate_5_cards(list(combo))
        if best_eval is None or current_eval > best_eval:
            best_eval = current_eval

    assert best_eval is not None
    return best_eval


def evaluate_omaha(hole_cards: List[Card], board_cards: List[Card]) -> HandEvaluation:
    """In Omaha, exactly 2 cards from hole and 3 cards from board must be used."""
    if len(hole_cards) != 4 or len(board_cards) < 3:
        raise ValueError("Omaha requires 4 hole cards and at least 3 board cards.")

    best_eval: Optional[HandEvaluation] = None
    for hole_combo in combinations(hole_cards, 2):
        for board_combo in combinations(board_cards, 3):
            combo = list(hole_combo) + list(board_combo)
            current_eval = evaluate_5_cards(combo)
            if best_eval is None or current_eval > best_eval:
                best_eval = current_eval

    assert best_eval is not None
    return best_eval
