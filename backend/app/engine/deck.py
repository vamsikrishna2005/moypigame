from __future__ import annotations
import secrets
from typing import List, Optional
from app.engine.card import Card, Rank, Suit


class Deck:
    def __init__(self, rng: Optional[secrets.SystemRandom] = None):
        self._rng = rng or secrets.SystemRandom()
        self.cards: List[Card] = []
        self.reset()

    def reset(self) -> None:
        self.cards = [
            Card(rank, suit)
            for suit in Suit
            for rank in Rank
        ]
        self.shuffle()

    def shuffle(self) -> None:
        self._rng.shuffle(self.cards)

    def draw(self, n: int = 1) -> List[Card]:
        if n < 0:
            raise ValueError("Cannot draw negative cards")
        if n > len(self.cards):
            raise ValueError(f"Cannot draw {n} cards; only {len(self.cards)} remaining.")
        drawn = [self.cards.pop() for _ in range(n)]
        return drawn

    def draw_one(self) -> Card:
        return self.draw(1)[0]

    def remove_cards(self, cards_to_remove: List[Card]) -> None:
        """Used in Monte Carlo equity calculators and puzzle scenarios."""
        target_set = set(cards_to_remove)
        self.cards = [c for c in self.cards if c not in target_set]

    def __len__(self) -> int:
        return len(self.cards)

    def __repr__(self) -> str:
        return f"Deck({len(self.cards)} cards remaining)"
