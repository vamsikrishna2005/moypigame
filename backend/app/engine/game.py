from __future__ import annotations
from enum import Enum
from typing import List, Dict, Optional, Any, Set, Tuple
import time

from app.engine.card import Card
from app.engine.deck import Deck
from app.engine.evaluator import evaluate_hand, HandEvaluation
from app.engine.pot import PotManager, PotAward
from app.engine.table import Player, PlayerStatus
from app.engine.betting import BettingStateMachine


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
        self.betting = BettingStateMachine(big_blind=big_blind)
        self.players: List[Player] = []
        self.community_cards: List[Card] = []

        self.button_idx: int = 0
        self.dealer_player_id: Optional[str] = None
        self.sb_player_id: Optional[str] = None
        self.bb_player_id: Optional[str] = None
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
        # Prevent duplicate player or duplicate seat occupancy
        if self.get_player(player.id) is not None:
            return False
        if any(p.seat_number == player.seat_number for p in self.players):
            return False

        # Never deal or activate a player mid-hand; queue them as WAITING for next hand
        if self.hand_number > 0 and self.street not in (Street.SHOWDOWN, Street.COMPLETED):
            if player.status not in (PlayerStatus.SITTING_OUT, PlayerStatus.ELIMINATED):
                player.status = PlayerStatus.WAITING

        curr_actor_id = (
            self.players[self.current_actor_idx].id
            if self.current_actor_idx is not None and self.current_actor_idx < len(self.players)
            else None
        )
        dealer_id = self.dealer_player_id

        self.players.append(player)
        self.players.sort(key=lambda p: p.seat_number)

        # Preserve actor & button indices after sorting
        if curr_actor_id:
            for idx, p in enumerate(self.players):
                if p.id == curr_actor_id:
                    self.current_actor_idx = idx
                    break
        if dealer_id:
            for idx, p in enumerate(self.players):
                if p.id == dealer_id:
                    self.button_idx = idx
                    break
        return True

    def remove_player(self, player_id: str) -> Optional[Player]:
        for i, p in enumerate(self.players):
            if p.id == player_id:
                was_active_turn = (
                    self.hand_number > 0
                    and self.street not in (Street.SHOWDOWN, Street.COMPLETED)
                    and self.current_actor_idx == i
                )
                in_active_hand = self.hand_number > 0 and self.street not in (Street.SHOWDOWN, Street.COMPLETED)
                if p.is_in_hand and in_active_hand:
                    self.pot_manager.player_folded(player_id)
                    p.status = PlayerStatus.FOLDED
                    self.action_history.append({
                        "player_id": p.id,
                        "player_name": p.name,
                        "action": "fold",
                        "amount": 0,
                        "street": self.street.value
                    })

                removed = self.players.pop(i)

                if not self.players:
                    self.button_idx = 0
                    self.current_actor_idx = None
                else:
                    if i < self.button_idx:
                        self.button_idx -= 1
                    self.button_idx = self.button_idx % len(self.players)

                    if self.current_actor_idx is not None:
                        if was_active_turn:
                            self.current_actor_idx = (i - 1) % len(self.players)
                            self._check_round_or_hand_completion()
                        else:
                            if i < self.current_actor_idx:
                                self.current_actor_idx -= 1
                            if in_active_hand:
                                self._reconcile_after_non_actor_exit()

                return removed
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
            self.current_actor_idx = None
            return False

        self.hand_number += 1
        self.deck.reset()
        self.pot_manager = PotManager()
        self.betting = BettingStateMachine(big_blind=self.big_blind)
        self.community_cards = []
        self.action_history = []
        self.hand_summary = None
        self.hand_awards = []

        # Reset player hand state
        for p in self.players:
            p.reset_for_new_hand()

        active = self.get_active_players()
        num_active = len(active)

        # Keep button_idx valid and rotate clockwise to an active player
        self.button_idx = self.button_idx % len(self.players)
        if self.hand_number > 1:
            self.button_idx = (self.button_idx + 1) % len(self.players)
        while self.players[self.button_idx].chips <= 0 or self.players[self.button_idx].status == PlayerStatus.SITTING_OUT:
            self.button_idx = (self.button_idx + 1) % len(self.players)

        self.dealer_player_id = self.players[self.button_idx].id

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

        self.sb_player_id = sb_player.id
        self.bb_player_id = bb_player.id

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

        self.betting.highest_bet = max(self.big_blind, sb_player.current_bet, bb_player.current_bet)
        self.betting.min_raise_size = self.big_blind
        self.betting.last_full_raise = self.big_blind
        self.highest_bet = self.betting.highest_bet
        self.min_raise_size = self.betting.min_raise_size
        self.last_raise_diff = self.big_blind

        self.street = Street.PREFLOP
        self.current_actor_idx = self.players.index(first_actor)

        # Check if first actor can act (might be all-in already from posting blind)
        if not first_actor.can_act:
            self._check_round_or_hand_completion()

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

        active_ids = [p.id for p in self.get_unfolded_players()]
        info = self.betting.get_legal_actions(
            player_id=current_player.id,
            player_chips=current_player.chips,
            player_current_bet=current_player.current_bet,
            pot_total=self.pot_manager.total_pot(),
            active_player_ids=active_ids
        )

        return {
            "player_id": current_player.id,
            "actions": info.actions,
            "to_call": info.to_call,
            "call_amount": info.call_amount,
            "current_bet": info.current_bet,
            "highest_bet": info.highest_bet,
            "min_raise_total": info.min_raise_total,
            "max_raise_total": info.max_raise_total,
            "pot_total": info.pot_total,
            "can_reopen_action": info.can_reopen_action
        }

    def handle_action(self, player_id: str, action: str, amount: int = 0) -> Dict[str, Any]:
        """
        Executes a player action and advances game state.
        amount is interpreted as total bet for the round for 'raise' or 'bet'.
        """
        if self.current_actor_idx is None or self.street in (Street.SHOWDOWN, Street.COMPLETED):
            raise ValueError("No player turn currently active.")

        current_player = self.players[self.current_actor_idx]
        if current_player.id != player_id:
            raise ValueError(f"Not player's turn. Expected {current_player.id}, got {player_id}")

        legal = self.get_legal_actions(player_id)
        action_lower = (action.value if isinstance(action, Enum) else str(action)).lower().strip()
        if action_lower not in legal["actions"]:
            raise ValueError(f"Illegal action: {action_lower}. Legal actions: {legal['actions']}")

        if not isinstance(amount, int) or amount < 0:
            raise ValueError("Bet amount must be a non-negative integer.")

        current_player.acted_in_round = True
        actual_committed = 0
        unfolded_ids = [p.id for p in self.get_unfolded_players()]

        if action_lower == ActionType.FOLD.value:
            current_player.status = PlayerStatus.FOLDED
            self.pot_manager.player_folded(current_player.id)
            self.betting.record_action(
                current_player.id, "fold", 0, current_player.current_bet, False, unfolded_ids
            )
            self.action_history.append({
                "player_id": current_player.id,
                "player_name": current_player.name,
                "action": "fold",
                "amount": 0,
                "street": self.street.value
            })

        elif action_lower == ActionType.CHECK.value:
            self.betting.record_action(
                current_player.id, "check", 0, current_player.current_bet, False, unfolded_ids
            )
            self.action_history.append({
                "player_id": current_player.id,
                "player_name": current_player.name,
                "action": "check",
                "amount": 0,
                "street": self.street.value
            })

        elif action_lower == ActionType.CALL.value:
            call_needed = self.betting.highest_bet - current_player.current_bet
            actual_committed = self._commit_chips(current_player, call_needed)
            self.betting.record_action(
                current_player.id,
                "call",
                actual_committed,
                current_player.current_bet,
                current_player.status == PlayerStatus.ALL_IN,
                unfolded_ids
            )
            self.action_history.append({
                "player_id": current_player.id,
                "player_name": current_player.name,
                "action": "call" if current_player.status != PlayerStatus.ALL_IN else "all_in",
                "amount": actual_committed,
                "street": self.street.value
            })

        elif action_lower in (ActionType.BET.value, ActionType.RAISE.value):
            target_bet = amount
            if target_bet > legal["max_raise_total"]:
                raise ValueError(f"Raise amount {target_bet} exceeds stack limit {legal['max_raise_total']}")
            if target_bet < legal["min_raise_total"] and target_bet < legal["max_raise_total"]:
                raise ValueError(f"Raise amount {target_bet} is less than min raise {legal['min_raise_total']}")

            chips_to_add = target_bet - current_player.current_bet
            if chips_to_add <= 0:
                raise ValueError("Bet/Raise must add positive chips.")
            actual_committed = self._commit_chips(current_player, chips_to_add)

            prev_highest = self.betting.highest_bet
            self.betting.record_action(
                current_player.id,
                action_lower,
                actual_committed,
                current_player.current_bet,
                current_player.status == PlayerStatus.ALL_IN,
                unfolded_ids
            )
            self.highest_bet = self.betting.highest_bet
            self.min_raise_size = self.betting.min_raise_size
            self.last_raise_diff = self.betting.last_full_raise

            if current_player.current_bet > prev_highest:
                for p in self.get_actionable_players():
                    if p.id != current_player.id and p.id not in self.betting.players_who_acted:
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
            if chips_to_add <= 0:
                raise ValueError("Player has no chips to go all-in.")
            actual_committed = self._commit_chips(current_player, chips_to_add)

            prev_highest = self.betting.highest_bet
            self.betting.record_action(
                current_player.id,
                "all_in",
                actual_committed,
                current_player.current_bet,
                True,
                unfolded_ids
            )
            self.highest_bet = self.betting.highest_bet
            self.min_raise_size = self.betting.min_raise_size
            self.last_raise_diff = self.betting.last_full_raise

            if current_player.current_bet > prev_highest:
                for p in self.get_actionable_players():
                    if p.id != current_player.id and p.id not in self.betting.players_who_acted:
                        p.acted_in_round = False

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

    def _reconcile_after_non_actor_exit(self) -> None:
        """Handles uncontested win or street completion when a non-acting player folds/leaves."""
        unfolded = self.get_unfolded_players()
        if len(unfolded) <= 1:
            self._end_hand_uncontested(unfolded[0] if unfolded else None)
            return
        active_info = [
            (p.id, p.current_bet, p.status == PlayerStatus.ALL_IN)
            for p in unfolded
        ]
        if self.betting.is_round_complete(active_info):
            self._advance_street()

    def _check_round_or_hand_completion(self) -> None:
        """Determines whether hand ends uncontested, street progresses, or next player acts."""
        unfolded = self.get_unfolded_players()

        # 1. Uncontested victory (only 1 player remaining)
        if len(unfolded) <= 1:
            self._end_hand_uncontested(unfolded[0] if unfolded else None)
            return

        # 2. Check if current street betting is complete via BettingStateMachine
        active_info = [
            (p.id, p.current_bet, p.status == PlayerStatus.ALL_IN)
            for p in unfolded
        ]
        if self.betting.is_round_complete(active_info):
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
        self.betting.reset_for_street()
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
        # Clockwise seat order starting left of dealer button
        num_p = len(self.players)
        seat_order = [
            self.players[(self.button_idx + 1 + i) % num_p].id
            for i in range(num_p)
        ]

        awards = self.pot_manager.award_showdown(evaluations, all_in_ids, seat_order)
        self.hand_awards = awards

        # Credit winnings to players
        for award in awards:
            recipient = self.get_player(award.player_id)
            if recipient:
                recipient.chips += award.amount

        self.street = Street.COMPLETED
        winner_ids = list(dict.fromkeys(a.player_id for a in awards))
        best_rank_name = ""
        if showdown_players_summary:
            winner_evals = [
                sp["evaluation"]
                for sp in showdown_players_summary
                if sp["player_id"] in winner_ids and sp.get("evaluation")
            ]
            if winner_evals:
                top_desc = winner_evals[0].get("description", "")
                best_rank_name = "Royal Flush" if "Royal Flush" in top_desc else winner_evals[0].get("rank_name", "")

        self.hand_summary = {
            "type": "showdown",
            "winner_ids": winner_ids,
            "winning_hand_name": best_rank_name,
            "community_cards": [c.to_dict() for c in self.community_cards],
            "awards": [{"player_id": a.player_id, "amount": a.amount, "reason": a.reason} for a in awards],
            "showdown_players": showdown_players_summary,
            "total_pot": sum(a.amount for a in awards)
        }

    # ------------------ State Representation for Clients ------------------

    def get_state_for_player(self, player_id: Optional[str] = None) -> Dict[str, Any]:
        """
        Creates an authoritative sanitized view of the table.
        Private cards are NEVER exposed before showdown, folded cards always stay hidden,
        and uncontested fold winners do NOT have their cards revealed.
        """
        is_showdown = (
            self.street in (Street.SHOWDOWN, Street.COMPLETED)
            and self.hand_summary is not None
            and self.hand_summary.get("type") == "showdown"
        )
        curr_actor_id = self.players[self.current_actor_idx].id if self.current_actor_idx is not None else None

        table_players = []
        for p in self.players:
            can_reveal = (player_id == p.id) or (
                is_showdown and p.status in (PlayerStatus.ACTIVE, PlayerStatus.ALL_IN)
            )
            table_players.append(p.to_dict(show_cards=can_reveal))

        legal = self.get_legal_actions(player_id) if player_id and player_id == curr_actor_id else None
        all_in_ids = {p.id for p in self.players if p.status == PlayerStatus.ALL_IN}
        pots_breakdown = self.pot_manager.get_pots_summary(all_in_ids)

        hero_hand_description = None
        if player_id:
            hero_p = self.get_player(player_id)
            if hero_p and hero_p.is_in_hand and len(hero_p.cards) + len(self.community_cards) >= 5:
                try:
                    hero_hand_description = evaluate_hand(hero_p.cards + self.community_cards).description
                except Exception:
                    hero_hand_description = None

        return {
            "table_id": self.table_id,
            "hand_number": self.hand_number,
            "street": self.street.value,
            "small_blind": self.small_blind,
            "big_blind": self.big_blind,
            "button_idx": self.button_idx,
            "dealer_player_id": self.dealer_player_id,
            "sb_player_id": self.sb_player_id,
            "bb_player_id": self.bb_player_id,
            "current_actor_id": curr_actor_id,
            "highest_bet": self.highest_bet,
            "pot_total": self.pot_manager.total_pot(),
            "pots": pots_breakdown,
            "hero_hand_description": hero_hand_description,
            "community_cards": [c.to_dict() for c in self.community_cards],
            "players": table_players,
            "legal_actions": legal,
            "hand_summary": self.hand_summary,
            "action_history": self.action_history[-15:] if self.action_history else []
        }
