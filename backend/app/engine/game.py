from __future__ import annotations
from enum import Enum
from typing import List, Dict, Optional, Any, Set, Tuple
import time

from app.engine.card import Card
from app.engine.deck import Deck
from app.engine.evaluator import evaluate_hand, HandEvaluation
from app.engine.pot import PotManager, PotAward
from app.engine.table import Player, PlayerStatus


class Street(str, Enum):
    PREFLOP = "preflop"
    FLOP = "flop"
    TURN = "turn"
    RIVER = "river"
    SHOWDOWN = "showdown"
    COMPLETED = "completed"


class ActionType(str, Enum):
    FOLD = "fold"
    CHECK = "check"
    CALL = "call"
    BET = "bet"
    RAISE = "raise"
    ALL_IN = "all_in"


class GameType(str, Enum):
    TEXAS_HOLDEM = "texas_holdem"
    OMAHA = "omaha"


class TexasHoldemGame:
    def __init__(
        self,
        table_id: str,
        small_blind: int = 10,
        big_blind: int = 20,
        game_type: GameType = GameType.TEXAS_HOLDEM
    ):
        self.table_id = table_id
        self.small_blind = small_blind
        self.big_blind = big_blind
        self.game_type = game_type

        self.deck = Deck()
        self.pot_manager = PotManager()
        self.players: List[Player] = []
        self.community_cards: List[Card] = []

        self.button_idx: int = 0
        self.current_actor_idx: Optional[int] = None
        self.street: Street = Street.PREFLOP

        self.highest_bet: int = 0
        self.min_raise_size: int = big_blind
        self.last_raise_diff: int = big_blind

        self.hand_number: int = 0
        self.action_history: List[Dict[str, Any]] = []
        self.hand_summary: Optional[Dict[str, Any]] = None
        self.hand_awards: List[PotAward] = []

    # ------------------ Player Management ------------------

    def add_player(self, player: Player) -> bool:
        if len(self.players) >= 9:
            return False
        # Insert sorted by seat_number
        self.players.append(player)
        self.players.sort(key=lambda p: p.seat_number)
        return True

    def remove_player(self, player_id: str) -> Optional[Player]:
        for i, p in enumerate(self.players):
            if p.id == player_id:
                # If game is in progress and player was in hand, fold them
                if p.is_in_hand and self.street not in (Street.SHOWDOWN, Street.COMPLETED):
                    self.pot_manager.player_folded(player_id)
                    p.status = PlayerStatus.FOLDED
                return self.players.pop(i)
        return None

    def get_player(self, player_id: str) -> Optional[Player]:
        for p in self.players:
            if p.id == player_id:
                return p
        return None

    def get_active_players(self) -> List[Player]:
        return [p for p in self.players if p.chips > 0 and p.status != PlayerStatus.SITTING_OUT]

    def get_in_hand_players(self) -> List[Player]:
        return [p for p in self.players if p.is_in_hand]

    def get_unfolded_players(self) -> List[Player]:
        return [p for p in self.players if p.status in (PlayerStatus.ACTIVE, PlayerStatus.ALL_IN)]

    def get_actionable_players(self) -> List[Player]:
        return [p for p in self.players if p.can_act]

    # ------------------ Hand Lifecycle ------------------

    def start_hand(self) -> bool:
        active = self.get_active_players()
        if len(active) < 2:
            return False

        self.hand_number += 1
        self.deck.reset()
        self.pot_manager = PotManager()
        self.community_cards = []
        self.action_history = []
        self.hand_summary = None
        self.hand_awards = []

        # Reset player hand state
        for p in self.players:
            p.reset_for_new_hand()

        active = self.get_active_players()
        num_active = len(active)

        # Advance dealer button to next active player
        if self.hand_number > 1:
            self.button_idx = (self.button_idx + 1) % len(self.players)
            while self.players[self.button_idx].chips <= 0 or self.players[self.button_idx].status == PlayerStatus.SITTING_OUT:
                self.button_idx = (self.button_idx + 1) % len(self.players)

        # Deal cards: 2 for Texas Hold'em, 4 for Omaha
        cards_per_player = 4 if self.game_type == GameType.OMAHA else 2
        for _ in range(cards_per_player):
            for p in active:
                p.cards.append(self.deck.draw_one())

        # Determine blinds and turn order
        # Standard vs Heads-Up (2 players):
        # In Heads-Up: Button posts SB and acts FIRST pre-flop, but acts LAST post-flop.
        # Other player posts BB.
        if num_active == 2:
            sb_player = self.players[self.button_idx]
            # Find the other player
            bb_player = [p for p in active if p.id != sb_player.id][0]
            first_actor = sb_player
        else:
            # Multiway: SB is left of button, BB is left of SB
            active_indices = [i for i, p in enumerate(self.players) if p.chips > 0 and p.status != PlayerStatus.SITTING_OUT]
            btn_pos_in_active = active_indices.index(self.button_idx) if self.button_idx in active_indices else 0
            sb_idx = active_indices[(btn_pos_in_active + 1) % num_active]
            bb_idx = active_indices[(btn_pos_in_active + 2) % num_active]
            utg_idx = active_indices[(btn_pos_in_active + 3) % num_active]
            sb_player = self.players[sb_idx]
            bb_player = self.players[bb_idx]
            first_actor = self.players[utg_idx]

        # Post Small Blind
        sb_amount = min(self.small_blind, sb_player.chips)
        self._commit_chips(sb_player, sb_amount)
        self.action_history.append({
            "player_id": sb_player.id,
            "player_name": sb_player.name,
            "action": "post_sb",
            "amount": sb_amount,
            "street": Street.PREFLOP.value
        })

        # Post Big Blind
        bb_amount = min(self.big_blind, bb_player.chips)
        self._commit_chips(bb_player, bb_amount)
        self.action_history.append({
            "player_id": bb_player.id,
            "player_name": bb_player.name,
            "action": "post_bb",
            "amount": bb_amount,
            "street": Street.PREFLOP.value
        })

        self.highest_bet = self.big_blind
        self.min_raise_size = self.big_blind
        self.last_raise_diff = self.big_blind

        self.street = Street.PREFLOP
        self.current_actor_idx = self.players.index(first_actor)

        # Check if first actor can act (might be all-in already from posting blind)
        if not first_actor.can_act:
            self._advance_turn()

        return True

    def _commit_chips(self, player: Player, amount: int) -> int:
        actual = min(amount, player.chips)
        player.chips -= actual
        player.current_bet += actual
        player.total_bet_in_hand += actual
        self.pot_manager.add_bet(player.id, actual)
        if player.chips == 0:
            player.status = PlayerStatus.ALL_IN
        return actual

    # ------------------ Action Validation & Execution ------------------

    def get_legal_actions(self, player_id: Optional[str] = None) -> Dict[str, Any]:
        """Returns legal actions for current actor (or specified player)."""
        if self.current_actor_idx is None or self.street in (Street.SHOWDOWN, Street.COMPLETED):
            return {"actions": [], "call_amount": 0, "min_raise": 0, "max_raise": 0}

        current_player = self.players[self.current_actor_idx]
        if player_id and current_player.id != player_id:
            return {"actions": [], "call_amount": 0, "min_raise": 0, "max_raise": 0}

        if not current_player.can_act:
            return {"actions": [], "call_amount": 0, "min_raise": 0, "max_raise": 0}

        to_call = self.highest_bet - current_player.current_bet
        can_check = (to_call == 0)

        actions = [ActionType.FOLD.value]
        if can_check:
            actions.append(ActionType.CHECK.value)
        else:
            actions.append(ActionType.CALL.value)

        # Raise / Bet
        call_cost = min(to_call, current_player.chips)
        remaining_after_call = current_player.chips - call_cost

        # Calculate min raise amount (in terms of total player bet this round)
        min_raise_total = self.highest_bet + self.min_raise_size
        max_raise_total = current_player.current_bet + current_player.chips

        if remaining_after_call > 0:
            if self.highest_bet == 0:
                actions.append(ActionType.BET.value)
            else:
                actions.append(ActionType.RAISE.value)
            actions.append(ActionType.ALL_IN.value)
        elif current_player.chips > 0 and not can_check:
            # Player can only call/all-in
            actions.append(ActionType.ALL_IN.value)

        return {
            "player_id": current_player.id,
            "actions": actions,
            "to_call": to_call,
            "call_amount": call_cost,
            "current_bet": current_player.current_bet,
            "highest_bet": self.highest_bet,
            "min_raise_total": min(min_raise_total, max_raise_total),
            "max_raise_total": max_raise_total,
            "pot_total": self.pot_manager.total_pot()
        }

    def handle_action(self, player_id: str, action: str, amount: int = 0) -> Dict[str, Any]:
        """
        Executes a player action and advances game state.
        amount is interpreted as total bet for the round for 'raise' or 'bet'.
        """
        if self.current_actor_idx is None:
            raise ValueError("No player turn currently active.")

        current_player = self.players[self.current_actor_idx]
        if current_player.id != player_id:
            raise ValueError(f"Not player's turn. Expected {current_player.id}, got {player_id}")

        legal = self.get_legal_actions(player_id)
        action_lower = action.lower()
        if action_lower not in legal["actions"]:
            raise ValueError(f"Illegal action: {action_lower}. Legal actions: {legal['actions']}")

        current_player.acted_in_round = True
        actual_committed = 0

        if action_lower == ActionType.FOLD.value:
            current_player.status = PlayerStatus.FOLDED
            self.pot_manager.player_folded(current_player.id)
            self.action_history.append({
                "player_id": current_player.id,
                "player_name": current_player.name,
                "action": "fold",
                "amount": 0,
                "street": self.street.value
            })

        elif action_lower == ActionType.CHECK.value:
            self.action_history.append({
                "player_id": current_player.id,
                "player_name": current_player.name,
                "action": "check",
                "amount": 0,
                "street": self.street.value
            })

        elif action_lower == ActionType.CALL.value:
            call_needed = self.highest_bet - current_player.current_bet
            actual_committed = self._commit_chips(current_player, call_needed)
            self.action_history.append({
                "player_id": current_player.id,
                "player_name": current_player.name,
                "action": "call" if current_player.status != PlayerStatus.ALL_IN else "all_in",
                "amount": actual_committed,
                "street": self.street.value
            })

        elif action_lower in (ActionType.BET.value, ActionType.RAISE.value):
            # Target total bet for this round
            target_bet = amount
            if target_bet < legal["min_raise_total"] and target_bet < legal["max_raise_total"]:
                raise ValueError(f"Raise amount {target_bet} is less than min raise {legal['min_raise_total']}")

            chips_to_add = target_bet - current_player.current_bet
            actual_committed = self._commit_chips(current_player, chips_to_add)

            # Update min raise
            raise_diff = current_player.current_bet - self.highest_bet
            if raise_diff > 0:
                self.min_raise_size = max(self.min_raise_size, raise_diff)
                self.last_raise_diff = raise_diff
                self.highest_bet = current_player.current_bet

                # Reopen action for other players who haven't folded or gone all-in
                for p in self.get_actionable_players():
                    if p.id != current_player.id:
                        p.acted_in_round = False

            self.action_history.append({
                "player_id": current_player.id,
                "player_name": current_player.name,
                "action": action_lower if current_player.status != PlayerStatus.ALL_IN else "all_in",
                "amount": actual_committed,
                "total_bet": current_player.current_bet,
                "street": self.street.value
            })

        elif action_lower == ActionType.ALL_IN.value:
            chips_to_add = current_player.chips
            actual_committed = self._commit_chips(current_player, chips_to_add)

            if current_player.current_bet > self.highest_bet:
                raise_diff = current_player.current_bet - self.highest_bet
                # If full raise, reopen action
                if raise_diff >= self.min_raise_size:
                    self.min_raise_size = raise_diff
                    for p in self.get_actionable_players():
                        if p.id != current_player.id:
                            p.acted_in_round = False
                self.highest_bet = current_player.current_bet

            self.action_history.append({
                "player_id": current_player.id,
                "player_name": current_player.name,
                "action": "all_in",
                "amount": actual_committed,
                "street": self.street.value
            })

        # Advance state
        self._check_round_or_hand_completion()
        return self.get_state_for_player(player_id)

    def _check_round_or_hand_completion(self) -> None:
        """Determines whether hand ends uncontested, street progresses, or next player acts."""
        unfolded = self.get_unfolded_players()

        # 1. Uncontested victory (only 1 player remaining)
        if len(unfolded) <= 1:
            self._end_hand_uncontested(unfolded[0] if unfolded else None)
            return

        # 2. Check if current street betting is complete:
        # A round is complete when:
        # - All actionable players have acted, AND
        # - All non-folded, non-all-in players have matched the highest bet
        actionable = self.get_actionable_players()
        all_acted = all(p.acted_in_round for p in actionable)
        all_matched = all(p.current_bet == self.highest_bet for p in actionable)

        if (len(actionable) <= 1 and (all_acted or len(actionable) == 0)) or (all_acted and all_matched):
            self._advance_street()
        else:
            self._advance_turn()

    def _advance_turn(self) -> None:
        """Finds next actionable player clockwise."""
        actionable = self.get_actionable_players()
        if not actionable:
            # No players can act; run out the board
            self._advance_street()
            return

        num_players = len(self.players)
        curr = (self.current_actor_idx + 1) % num_players
        while not self.players[curr].can_act:
            curr = (curr + 1) % num_players

        self.current_actor_idx = curr

    def _advance_street(self) -> None:
        """Transitions between preflop -> flop -> turn -> river -> showdown."""
        # Reset round bets for pot manager and players
        self.pot_manager.end_round()
        for p in self.players:
            p.reset_for_new_round()

        self.highest_bet = 0
        self.min_raise_size = self.big_blind

        if self.street == Street.PREFLOP:
            # Deal Flop (3 cards)
            self.community_cards.extend(self.deck.draw(3))
            self.street = Street.FLOP
        elif self.street == Street.FLOP:
            # Deal Turn (1 card)
            self.community_cards.append(self.deck.draw_one())
            self.street = Street.TURN
        elif self.street == Street.TURN:
            # Deal River (1 card)
            self.community_cards.append(self.deck.draw_one())
            self.street = Street.RIVER
        elif self.street == Street.RIVER:
            # Move to Showdown
            self._resolve_showdown()
            return

        # Check if 1 or 0 actionable players remain (all others are all-in)
        actionable = self.get_actionable_players()
        if len(actionable) <= 1:
            # Auto-advance streets to river & showdown!
            while self.street != Street.RIVER:
                if self.street == Street.FLOP:
                    self.community_cards.append(self.deck.draw_one())
                    self.street = Street.TURN
                elif self.street == Street.TURN:
                    self.community_cards.append(self.deck.draw_one())
                    self.street = Street.RIVER
            self._resolve_showdown()
            return

        # Next street starts clockwise from dealer button
        num_players = len(self.players)
        idx = (self.button_idx + 1) % num_players
        while not self.players[idx].can_act:
            idx = (idx + 1) % num_players

        self.current_actor_idx = idx

    def _end_hand_uncontested(self, winner: Optional[Player]) -> None:
        self.street = Street.COMPLETED
        self.current_actor_idx = None
        if not winner:
            return

        awards = self.pot_manager.award_uncontested(winner.id)
        self.hand_awards = awards
        winner.chips += sum(a.amount for a in awards)

        self.hand_summary = {
            "type": "uncontested",
            "winner_id": winner.id,
            "winner_name": winner.name,
            "total_pot": sum(a.amount for a in awards),
            "awards": [{"player_id": a.player_id, "amount": a.amount, "reason": a.reason} for a in awards],
            "community_cards": [c.to_dict() for c in self.community_cards],
            "showdown_players": []
        }

    def _resolve_showdown(self) -> None:
        self.street = Street.SHOWDOWN
        self.current_actor_idx = None

        unfolded = self.get_unfolded_players()
        evaluations: Dict[str, HandEvaluation] = {}
        showdown_players_summary = []

        for p in unfolded:
            eval_res = evaluate_hand(p.cards + self.community_cards)
            evaluations[p.id] = eval_res
            showdown_players_summary.append({
                "player_id": p.id,
                "player_name": p.name,
                "cards": [c.to_dict() for c in p.cards],
                "evaluation": eval_res.to_dict()
            })

        all_in_ids = {p.id for p in self.players if p.status == PlayerStatus.ALL_IN}
        # Clockwise seat order starting from small blind
        seat_order = [p.id for p in self.players]

        awards = self.pot_manager.award_showdown(evaluations, all_in_ids, seat_order)
        self.hand_awards = awards

        # Credit winnings to players
        for award in awards:
            recipient = self.get_player(award.player_id)
            if recipient:
                recipient.chips += award.amount

        self.street = Street.COMPLETED
        self.hand_summary = {
            "type": "showdown",
            "community_cards": [c.to_dict() for c in self.community_cards],
            "awards": [{"player_id": a.player_id, "amount": a.amount, "reason": a.reason} for a in awards],
            "showdown_players": showdown_players_summary,
            "total_pot": sum(a.amount for a in awards)
        }

    # ------------------ State Representation for Clients ------------------

    def get_state_for_player(self, player_id: Optional[str] = None) -> Dict[str, Any]:
        """
        Creates an authoritative sanitized view of the table.
        Hidden cards of other players are NEVER revealed unless hand is at SHOWDOWN/COMPLETED.
        """
        is_terminal = self.street in (Street.SHOWDOWN, Street.COMPLETED)
        curr_actor_id = self.players[self.current_actor_idx].id if self.current_actor_idx is not None else None

        table_players = []
        for p in self.players:
            # Reveal cards only if it's the player themselves or if it's showdown and player didn't fold
            can_reveal = (player_id == p.id) or (is_terminal and p.status != PlayerStatus.FOLDED)
            table_players.append(p.to_dict(show_cards=can_reveal))

        legal = self.get_legal_actions(player_id) if player_id and player_id == curr_actor_id else None

        return {
            "table_id": self.table_id,
            "hand_number": self.hand_number,
            "street": self.street.value,
            "small_blind": self.small_blind,
            "big_blind": self.big_blind,
            "button_idx": self.button_idx,
            "current_actor_id": curr_actor_id,
            "highest_bet": self.highest_bet,
            "pot_total": self.pot_manager.total_pot(),
            "community_cards": [c.to_dict() for c in self.community_cards],
            "players": table_players,
            "legal_actions": legal,
            "hand_summary": self.hand_summary,
            "action_history": self.action_history[-10:] if self.action_history else []
        }
