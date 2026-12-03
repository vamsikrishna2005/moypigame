from __future__ import annotations
from typing import Dict, List, Set, Tuple, Optional, Any
from dataclasses import dataclass, field


@dataclass
class PotTier:
    amount: int
    eligible_player_ids: List[str] = field(default_factory=list)


@dataclass
class PotAward:
    player_id: str
    amount: int
    pot_index: int
    reason: str


class PotManager:
    """
    Handles pot accumulation, side-pot calculation, and payout distribution.
    Maintains:
    - round_bets: dict[player_id, int] (bets in the current betting round)
    - total_contributions: dict[player_id, int] (total chips put in by each player across all rounds)
    - folded_players: set[player_id]
    """

    def __init__(self):
        self.round_bets: Dict[str, int] = {}
        self.total_contributions: Dict[str, int] = {}
        self.folded_players: Set[str] = set()

    def add_bet(self, player_id: str, amount: int) -> None:
        """Record bet placed by a player in the current round."""
        self.round_bets[player_id] = self.round_bets.get(player_id, 0) + amount
        self.total_contributions[player_id] = self.total_contributions.get(player_id, 0) + amount

    def player_folded(self, player_id: str) -> None:
        """Mark player as folded. Their chips remain in the pot, but they forfeit eligibility."""
        self.folded_players.add(player_id)

    def total_pot(self) -> int:
        """Total chips currently contributed across all players."""
        return sum(self.total_contributions.values())

    def end_round(self) -> None:
        """Resets round bets for the next street (flop/turn/river). Total contributions are retained."""
        self.round_bets.clear()

    def get_player_round_bet(self, player_id: str) -> int:
        return self.round_bets.get(player_id, 0)

    def get_player_total_contribution(self, player_id: str) -> int:
        return self.total_contributions.get(player_id, 0)

    def calculate_side_pots(self, all_in_player_ids: Set[str]) -> List[PotTier]:
        """
        Calculates side pots based on total contributions of all players.
        Returns a list of PotTier, where the first is the main pot, followed by side pots.
        """
        # Filter contributors who contributed > 0
        contributions = {pid: amt for pid, amt in self.total_contributions.items() if amt > 0}
        if not contributions:
            return []

        # Find distinct all-in levels + max non-all-in level
        levels = set()
        for pid in all_in_player_ids:
            if pid in contributions:
                levels.add(contributions[pid])

        # Also add maximum contribution level
        max_contrib = max(contributions.values())
        levels.add(max_contrib)

        sorted_levels = sorted(levels)
        pots: List[PotTier] = []
        prev_level = 0

        for level in sorted_levels:
            pot_amount = 0
            eligible: List[str] = []

            for pid, amt in contributions.items():
                if amt > prev_level:
                    # Contribution in this slice
                    slice_amt = min(amt, level) - prev_level
                    pot_amount += slice_amt
                    if amt >= level and pid not in self.folded_players:
                        eligible.append(pid)

            if pot_amount > 0 and eligible:
                pots.append(PotTier(amount=pot_amount, eligible_player_ids=eligible))
            elif pot_amount > 0 and not eligible:
                # Edge case: everyone in this tier folded (e.g. uncalled bet)
                # Give back to whoever contributed above prev_level
                pots.append(PotTier(amount=pot_amount, eligible_player_ids=[pid for pid, amt in contributions.items() if amt >= level]))

            prev_level = level

        return pots

    def get_pots_summary(self, all_in_player_ids: Set[str]) -> List[Dict[str, Any]]:
        """Returns labeled pot tiers (Main Pot, Side Pot 1, ...) for UI display."""
        tiers = self.calculate_side_pots(all_in_player_ids)
        summary = []
        for idx, tier in enumerate(tiers):
            label = "Main Pot" if idx == 0 else f"Side Pot {idx}"
            summary.append({
                "name": label,
                "amount": tier.amount,
                "eligible_player_ids": list(tier.eligible_player_ids)
            })
        return summary

    def award_uncontested(self, winner_id: str) -> List[PotAward]:
        """When all other players fold, remaining player wins the entire pot."""
        total = self.total_pot()
        return [PotAward(player_id=winner_id, amount=total, pot_index=0, reason="Uncontested (all opponents folded)")]

    def award_showdown(
        self,
        player_evaluations: Dict[str, Any],  # player_id -> HandEvaluation
        all_in_player_ids: Set[str],
        seat_order: List[str]  # Used to award odd chips starting from small blind / button
    ) -> List[PotAward]:
        """
        Distributes all pots (main & side pots) according to hand rankings.
        """
        pots = self.calculate_side_pots(all_in_player_ids)
        if not pots:
            return []

        awards: List[PotAward] = []

        for p_idx, pot in enumerate(pots):
            if pot.amount <= 0:
                continue

            # Eligible active players for this pot
            candidates = [pid for pid in pot.eligible_player_ids if pid in player_evaluations and pid not in self.folded_players]
            if not candidates:
                # Fallback: if no active players, award to first eligible
                if pot.eligible_player_ids:
                    fallback_winner = pot.eligible_player_ids[0]
                    awards.append(PotAward(player_id=fallback_winner, amount=pot.amount, pot_index=p_idx, reason="Refund/Folded residue"))
                continue

            # If only 1 candidate in this side pot, it's an uncalled bet refund!
            if len(candidates) == 1:
                winner_id = candidates[0]
                reason = "Uncalled bet refund" if p_idx > 0 else f"{player_evaluations[winner_id].description} (Main Pot)"
                awards.append(PotAward(player_id=winner_id, amount=pot.amount, pot_index=p_idx, reason=reason))
                continue

            # Determine best score among candidates
            best_eval = max(player_evaluations[pid] for pid in candidates)
            winners = [pid for pid in candidates if player_evaluations[pid] == best_eval]


            # Split pot among winners
            split_amount = pot.amount // len(winners)
            remainder = pot.amount % len(winners)

            # Order winners clockwise from left of dealer button for odd chip distribution
            ordered_winners = [pid for pid in seat_order if pid in winners]
            for pid in winners:
                if pid not in ordered_winners:
                    ordered_winners.append(pid)

            for i, winner_id in enumerate(ordered_winners):
                chips = split_amount + (1 if i < remainder else 0)
                reason = f"{best_eval.description} (Pot {p_idx + 1})"
                awards.append(PotAward(player_id=winner_id, amount=chips, pot_index=p_idx, reason=reason))

        return awards
