from __future__ import annotations
from enum import Enum
from typing import Dict, List, Optional, Set, Tuple
from dataclasses import dataclass


class ActionType(str, Enum):
    FOLD = "fold"
    CHECK = "check"
    CALL = "call"
    BET = "bet"
    RAISE = "raise"
    ALL_IN = "all_in"


@dataclass
class LegalActionInfo:
    actions: List[str]
    to_call: int
    call_amount: int
    current_bet: int
    highest_bet: int
    min_raise_total: int
    max_raise_total: int
    pot_total: int
    can_reopen_action: bool


class BettingStateMachine:
    """
    Manages No-Limit Texas Hold'em betting logic for a round.
    Enforces:
    - Minimum opening bet (Big Blind).
    - Minimum raise size (previous bet/raise difference).
    - Full-raise reopening rule: An all-in that does not meet the minimum raise size
      does NOT reopen betting for players who already acted facing the prior bet/raise.
    - Betting completion condition: All eligible (non-folded, non-all-in) players
      have acted and matched the highest bet.
    """

    def __init__(self, big_blind: int):
        self.big_blind = big_blind
        self.highest_bet: int = 0
        self.min_raise_size: int = big_blind
        self.last_full_raise: int = big_blind
        self.players_who_acted: Set[str] = set()
        self.players_facing_action: Set[str] = set()

    def reset_for_street(self) -> None:
        self.highest_bet = 0
        self.min_raise_size = self.big_blind
        self.last_full_raise = self.big_blind
        self.players_who_acted.clear()
        self.players_facing_action.clear()

    def get_legal_actions(
        self,
        player_id: str,
        player_chips: int,
        player_current_bet: int,
        pot_total: int,
        active_player_ids: List[str]
    ) -> LegalActionInfo:
        to_call = self.highest_bet - player_current_bet
        can_check = (to_call == 0)

        actions: List[str] = [ActionType.FOLD.value]
        if can_check:
            actions.append(ActionType.CHECK.value)
        else:
            actions.append(ActionType.CALL.value)

        call_amount = min(to_call, player_chips)
        remaining_chips = player_chips - call_amount

        # Calculate raise totals (player's total bet in round)
        min_raise_total = self.highest_bet + self.min_raise_size
        max_raise_total = player_current_bet + player_chips

        # Check if raise is permitted (full raise reopening rule)
        # If player has already acted and is only facing an incomplete short all-in raise,
        # they cannot re-raise; they may only call, fold, or check.
        already_acted = player_id in self.players_who_acted
        facing_full_raise = player_id in self.players_facing_action

        can_raise = (remaining_chips > 0)
        if already_acted and not facing_full_raise and to_call > 0:
            # Action was NOT reopened by a full raise
            can_raise = False

        if can_raise:
            if self.highest_bet == 0:
                actions.append(ActionType.BET.value)
            else:
                actions.append(ActionType.RAISE.value)
            actions.append(ActionType.ALL_IN.value)
        elif player_chips > 0 and not can_check:
            actions.append(ActionType.ALL_IN.value)

        return LegalActionInfo(
            actions=actions,
            to_call=to_call,
            call_amount=call_amount,
            current_bet=player_current_bet,
            highest_bet=self.highest_bet,
            min_raise_total=min(min_raise_total, max_raise_total),
            max_raise_total=max_raise_total,
            pot_total=pot_total,
            can_reopen_action=not (already_acted and not facing_full_raise)
        )

    def record_action(
        self,
        player_id: str,
        action: str,
        committed_amount: int,
        new_player_bet: int,
        is_all_in: bool,
        all_active_player_ids: List[str]
    ) -> None:
        self.players_who_acted.add(player_id)
        self.players_facing_action.discard(player_id)

        if new_player_bet > self.highest_bet:
            raise_diff = new_player_bet - self.highest_bet

            if raise_diff >= self.min_raise_size:
                # Full legal raise: Reopens betting for all other players!
                self.min_raise_size = raise_diff
                self.last_full_raise = raise_diff
                self.highest_bet = new_player_bet

                # Reopen action
                for other_pid in all_active_player_ids:
                    if other_pid != player_id:
                        self.players_who_acted.discard(other_pid)
                        self.players_facing_action.add(other_pid)
            else:
                # Short all-in: updates highest bet for call calculations,
                # but does NOT reopen action for players who already acted!
                self.highest_bet = new_player_bet
                # Players who haven't acted yet must still act
                for other_pid in all_active_player_ids:
                    if other_pid != player_id and other_pid not in self.players_who_acted:
                        self.players_facing_action.add(other_pid)

    def is_round_complete(
        self,
        active_players_info: List[Tuple[str, int, bool]] # (player_id, current_bet, is_all_in)
    ) -> bool:
        """
        Round is complete when:
        1. All non-all-in active players have acted at least once.
        2. All non-all-in active players have matched highest_bet.
        """
        non_all_in = [p for p in active_players_info if not p[2]]
        if len(non_all_in) == 0:
            return True
        if len(non_all_in) == 1:
            pid, cur_bet, _ = non_all_in[0]
            return (pid in self.players_who_acted) and (cur_bet == self.highest_bet)

        all_acted = all(p[0] in self.players_who_acted for p in non_all_in)
        all_matched = all(p[1] == self.highest_bet for p in non_all_in)
        return all_acted and all_matched
