from __future__ import annotations
from enum import Enum
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, field
from app.engine.card import Card


class PlayerStatus(str, Enum):
    ACTIVE = "active"
    FOLDED = "folded"
    ALL_IN = "all_in"
    WAITING = "waiting"       # Joined mid-hand; sits in automatically on next hand
    SITTING_OUT = "sitting_out"
    ELIMINATED = "eliminated"


@dataclass
class Player:
    id: str
    name: str
    chips: int
    seat_number: int
    is_ai: bool = False
    ai_personality: Optional[str] = None  # beginner, casual, aggressive, defensive, bluffing, expert
    team_id: Optional[str] = None
    avatar: str = "default"
    cards: List[Card] = field(default_factory=list)
    status: PlayerStatus = PlayerStatus.ACTIVE
    current_bet: int = 0
    total_bet_in_hand: int = 0
    acted_in_round: bool = False

    @property
    def is_in_hand(self) -> bool:
        return self.status in (PlayerStatus.ACTIVE, PlayerStatus.ALL_IN)

    @property
    def can_act(self) -> bool:
        return self.status == PlayerStatus.ACTIVE and self.chips > 0

    def reset_for_new_hand(self) -> None:
        self.cards = []
        self.current_bet = 0
        self.total_bet_in_hand = 0
        self.acted_in_round = False
        if self.chips > 0 and self.status != PlayerStatus.SITTING_OUT:
            self.status = PlayerStatus.ACTIVE
        elif self.chips <= 0:
            self.status = PlayerStatus.ELIMINATED

    def reset_for_new_round(self) -> None:
        self.current_bet = 0
        self.acted_in_round = False

    def to_dict(self, show_cards: bool = False) -> Dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "chips": self.chips,
            "seat_number": self.seat_number,
            "is_ai": self.is_ai,
            "ai_personality": self.ai_personality,
            "team_id": self.team_id,
            "avatar": self.avatar,
            "status": self.status.value,
            "current_bet": self.current_bet,
            "total_bet_in_hand": self.total_bet_in_hand,
            "cards": [c.to_dict() for c in self.cards] if show_cards else [{"hidden": True} for _ in self.cards],
            "card_count": len(self.cards),
            "acted_in_round": self.acted_in_round
        }
