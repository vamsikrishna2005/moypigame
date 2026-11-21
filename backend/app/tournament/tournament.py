from __future__ import annotations
from typing import List, Dict, Any, Optional
from dataclasses import dataclass, field


@dataclass
class BlindLevel:
    level: int
    small_blind: int
    big_blind: int
    duration_hands: int = 5  # Increases every 5 hands or minutes


DEFAULT_BLIND_SCHEDULE: List[BlindLevel] = [
    BlindLevel(1, 10, 20, 5),
    BlindLevel(2, 20, 40, 5),
    BlindLevel(3, 30, 60, 5),
    BlindLevel(4, 50, 100, 5),
    BlindLevel(5, 75, 150, 5),
    BlindLevel(6, 100, 200, 5),
    BlindLevel(7, 150, 300, 5),
    BlindLevel(8, 250, 500, 5),
    BlindLevel(9, 500, 1000, 5),
]


class TournamentManager:
    """
    Manages blind level progression, player eliminations, and rankings.
    """

    def __init__(
        self,
        tournament_id: str,
        starting_chips: int = 1500,
        blind_schedule: Optional[List[BlindLevel]] = None
    ):
        self.tournament_id = tournament_id
        self.starting_chips = starting_chips
        self.schedule = blind_schedule or DEFAULT_BLIND_SCHEDULE
        self.current_level_idx = 0
        self.hands_in_current_level = 0
        self.eliminated_players: List[Dict[str, Any]] = []  # In reverse order of elimination
        self.is_finished = False

    @property
    def current_blind_level(self) -> BlindLevel:
        return self.schedule[min(self.current_level_idx, len(self.schedule) - 1)]

    def record_hand_completed(self, remaining_players: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Called after each hand. Increments hand count, advances blind schedule if threshold reached,
        and checks for eliminated players.
        """
        self.hands_in_current_level += 1
        level = self.current_blind_level
        level_up = False

        if self.hands_in_current_level >= level.duration_hands:
            if self.current_level_idx < len(self.schedule) - 1:
                self.current_level_idx += 1
                self.hands_in_current_level = 0
                level_up = True

        # Check for newly eliminated players
        active_ids = {p["id"] for p in remaining_players if p["chips"] > 0}
        new_eliminations = []
        for p in remaining_players:
            if p["chips"] <= 0 and p["id"] not in [e["id"] for e in self.eliminated_players]:
                elim_record = {
                    "id": p["id"],
                    "name": p["name"],
                    "rank": len(remaining_players) - len(self.eliminated_players),
                    "chips": 0
                }
                self.eliminated_players.append(elim_record)
                new_eliminations.append(elim_record)

        if len(active_ids) <= 1:
            self.is_finished = True

        return {
            "level": self.current_blind_level.level,
            "small_blind": self.current_blind_level.small_blind,
            "big_blind": self.current_blind_level.big_blind,
            "level_up": level_up,
            "is_finished": self.is_finished,
            "new_eliminations": new_eliminations
        }
