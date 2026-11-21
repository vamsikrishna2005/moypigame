from __future__ import annotations
from enum import Enum
from typing import Dict, Any, Tuple


class Suit(str, Enum):
    HEARTS = "h"
    DIAMONDS = "d"
    CLUBS = "c"
    SPADES = "s"

    @property
    def symbol(self) -> str:
        symbols = {"h": "♥", "d": "♦", "c": "♣", "s": "♠"}
        return symbols[self.value]

    @property
    def color(self) -> str:
        return "red" if self.value in ("h", "d") else "black"


class Rank(int, Enum):
    TWO = 2
    THREE = 3
    FOUR = 4
    FIVE = 5
    SIX = 6
    SEVEN = 7
    EIGHT = 8
    NINE = 9
    TEN = 10
    JACK = 11
    QUEEN = 12
    KING = 13
    ACE = 14

    @property
    def label(self) -> str:
        labels = {
            2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8", 9: "9",
            10: "T", 11: "J", 12: "Q", 13: "K", 14: "A"
        }
        return labels[self.value]

    @property
    def full_name(self) -> str:
        names = {
            2: "Deuce", 3: "Three", 4: "Four", 5: "Five", 6: "Six", 7: "Seven",
            8: "Eight", 9: "Nine", 10: "Ten", 11: "Jack", 12: "Queen",
            13: "King", 14: "Ace"
        }
        return names[self.value]


RANK_LOOKUP = {
    "2": Rank.TWO, "3": Rank.THREE, "4": Rank.FOUR, "5": Rank.FIVE,
    "6": Rank.SIX, "7": Rank.SEVEN, "8": Rank.EIGHT, "9": Rank.NINE,
    "T": Rank.TEN, "10": Rank.TEN, "t": Rank.TEN,
    "J": Rank.JACK, "j": Rank.JACK,
    "Q": Rank.QUEEN, "q": Rank.QUEEN,
    "K": Rank.KING, "k": Rank.KING,
    "A": Rank.ACE, "a": Rank.ACE,
}

SUIT_LOOKUP = {
    "h": Suit.HEARTS, "H": Suit.HEARTS, "♥": Suit.HEARTS,
    "d": Suit.DIAMONDS, "D": Suit.DIAMONDS, "♦": Suit.DIAMONDS,
    "c": Suit.CLUBS, "C": Suit.CLUBS, "♣": Suit.CLUBS,
    "s": Suit.SPADES, "S": Suit.SPADES, "♠": Suit.SPADES,
}


class Card:
    __slots__ = ("rank", "suit")

    def __init__(self, rank: Rank | int, suit: Suit | str):
        if isinstance(rank, int) and not isinstance(rank, Rank):
            rank = Rank(rank)
        if isinstance(suit, str) and not isinstance(suit, Suit):
            suit = Suit(suit.lower())
        self.rank: Rank = rank
        self.suit: Suit = suit

    @classmethod
    def from_str(cls, card_str: str) -> Card:
        card_str = card_str.strip()
        if len(card_str) < 2:
            raise ValueError(f"Invalid card string: '{card_str}'")
        if card_str.startswith("10"):
            r_str = "10"
            s_str = card_str[2:]
        else:
            r_str = card_str[0]
            s_str = card_str[1:]
        
        if r_str not in RANK_LOOKUP:
            raise ValueError(f"Invalid rank in '{card_str}'")
        if s_str not in SUIT_LOOKUP:
            raise ValueError(f"Invalid suit in '{card_str}'")
            
        return cls(RANK_LOOKUP[r_str], SUIT_LOOKUP[s_str])

    def to_dict(self) -> Dict[str, Any]:
        return {
            "rank": self.rank.value,
            "rank_label": self.rank.label,
            "suit": self.suit.value,
            "symbol": self.suit.symbol,
            "color": self.suit.color,
            "display": f"{self.rank.label}{self.suit.symbol}",
            "notation": f"{self.rank.label}{self.suit.value}"
        }

    def __repr__(self) -> str:
        return f"{self.rank.label}{self.suit.value}"

    def __str__(self) -> str:
        return f"{self.rank.label}{self.suit.symbol}"

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, Card):
            return False
        return self.rank == other.rank and self.suit == other.suit

    def __hash__(self) -> int:
        return hash((self.rank, self.suit))

    def __lt__(self, other: Card) -> bool:
        return self.rank < other.rank
