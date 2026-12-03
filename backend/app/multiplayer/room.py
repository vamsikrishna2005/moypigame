from __future__ import annotations
import asyncio
import secrets
import time
from typing import Dict, List, Optional, Any, Set
from app.engine.game import TexasHoldemGame, Street, ActionType, GameType
from app.engine.table import Player, PlayerStatus
from app.ai.decision_maker import decide_action, AI_PROFILES
from app.tournament.tournament import TournamentManager
from app.tournament.team import TeamManager


class GameRoom:
    def __init__(
        self,
        room_code: str,
        room_name: str,
        host_id: str,
        game_mode: str = "cash",  # cash, tournament, team, practice
        max_players: int = 6,
        small_blind: int = 10,
        big_blind: int = 20,
        starting_chips: int = 1000,
        turn_timeout_seconds: int = 25,
        min_buy_in: int = 200,
        max_buy_in: int = 5000
    ):
        self.room_code = room_code
        self.room_name = room_name
        self.host_id = host_id
        self.game_mode = game_mode
        self.max_players = max_players
        self.starting_chips = starting_chips
        self.min_buy_in = min_buy_in
        self.max_buy_in = max(min_buy_in, max_buy_in)
        self.small_blind = small_blind
        self.big_blind = big_blind

        self.game: TexasHoldemGame = TexasHoldemGame(
            table_id=room_code,
            small_blind=small_blind,
            big_blind=big_blind,
            game_type=GameType.TEXAS_HOLDEM
        )
        self.tournament: Optional[TournamentManager] = None
        if game_mode == "tournament":
            self.tournament = TournamentManager(tournament_id=room_code, starting_chips=starting_chips)

        self.team_manager: Optional[TeamManager] = None
        if game_mode == "team":
            self.team_manager = TeamManager()

        self.spectators: Set[str] = set()
        self.ready_players: Set[str] = set()
        self.charged_buy_ins: Set[str] = set()
        self.disconnected_players: Set[str] = set()
        self.is_started: bool = False
        self.turn_timeout_seconds: int = turn_timeout_seconds
        self.turn_deadline: Optional[float] = None
        self.ai_task: Optional[asyncio.Task] = None
        self.turn_timer_task: Optional[asyncio.Task] = None
        self.last_ai_explanation: Optional[Dict[str, str]] = None

    def add_human_player(self, player_id: str, name: str, avatar: str = "default", chips: Optional[int] = None) -> Player:
        # Check if already seated
        existing = self.game.get_player(player_id)
        if existing:
            existing.name = name
            if avatar:
                existing.avatar = avatar
            return existing

        taken_seats = {p.seat_number for p in self.game.players}
        seat = 0
        while seat in taken_seats and seat < self.max_players:
            seat += 1

        buy_in = chips if (chips is not None and chips > 0) else self.starting_chips
        player = Player(
            id=player_id,
            name=name,
            chips=buy_in,
            seat_number=seat,
            is_ai=False,
            avatar=avatar
        )
        self.game.add_player(player)
        if self.spectators and player_id in self.spectators:
            self.spectators.remove(player_id)

        if self.team_manager:
            # Assign team alternatingly
            t_ids = list(self.team_manager.teams.keys())
            team_choice = t_ids[seat % len(t_ids)]
            player.team_id = team_choice
            self.team_manager.assign_player(player_id, team_choice)

        return player

    def add_bot_player(self, personality: str = "casual", seat_number: Optional[int] = None) -> Player:
        taken_seats = {p.seat_number for p in self.game.players}
        if seat_number is None or seat_number in taken_seats:
            seat_number = 0
            while seat_number in taken_seats and seat_number < self.max_players:
                seat_number += 1

        bot_id = f"bot_{personality}_{secrets.token_hex(3)}"
        name = f"{personality.capitalize()} Bot"
        bot = Player(
            id=bot_id,
            name=name,
            chips=self.starting_chips,
            seat_number=seat_number,
            is_ai=True,
            ai_personality=personality,
            avatar=f"bot_{personality}"
        )
        self.game.add_player(bot)

        if self.team_manager:
            t_ids = list(self.team_manager.teams.keys())
            team_choice = t_ids[seat_number % len(t_ids)]
            bot.team_id = team_choice
            self.team_manager.assign_player(bot.id, team_choice)

        return bot

    def setup_single_player_table(self, hero_id: str, hero_name: str, difficulty: str = "balanced") -> None:
        """Sets up a full 6-seat table with Hero + 5 distinct AI personalities."""
        # Ensure hero is seated at seat 0
        self.add_human_player(hero_id, hero_name, avatar="avatar_hero")

        # 5 distinct personalities matching Section 4:
        # Beginner, Conservative, Balanced, Aggressive, Tactical
        personalities = ["beginner", "conservative", "balanced", "aggressive", "tactical"]
        for p in personalities:
            if len(self.game.players) < 6:
                self.add_bot_player(personality=p)


    def remove_player(self, player_id: str) -> None:
        self.game.remove_player(player_id)
        if player_id in self.ready_players:
            self.ready_players.remove(player_id)
        if player_id in self.spectators:
            self.spectators.remove(player_id)

    def start_game(self) -> bool:
        if len(self.game.get_active_players()) < 2:
            return False
        self.is_started = True
        return self.game.start_hand()

    def advance_to_next_hand(self) -> bool:
        if self.tournament:
            # Check tournament blind level advancement
            remaining = [{"id": p.id, "name": p.name, "chips": p.chips} for p in self.game.players]
            t_res = self.tournament.record_hand_completed(remaining)
            self.game.small_blind = t_res["small_blind"]
            self.game.big_blind = t_res["big_blind"]

        return self.game.start_hand()

    def get_room_state_for(self, player_id: Optional[str] = None) -> Dict[str, Any]:
        game_state = self.game.get_state_for_player(player_id)

        # Team scores if applicable
        team_scores = None
        if self.team_manager:
            player_dicts = [{"id": p.id, "name": p.name, "chips": p.chips} for p in self.game.players]
            team_scores = self.team_manager.get_team_scores(player_dicts)

        tournament_state = None
        if self.tournament:
            level = self.tournament.current_blind_level
            tournament_state = {
                "level": level.level,
                "small_blind": level.small_blind,
                "big_blind": level.big_blind,
                "is_finished": self.tournament.is_finished,
                "eliminated": self.tournament.eliminated_players
            }

        now = time.time()
        turn_remaining = None
        if self.turn_deadline is not None:
            turn_remaining = max(0.0, round(self.turn_deadline - now, 1))

        return {
            "room_code": self.room_code,
            "room_name": self.room_name,
            "host_id": self.host_id,
            "game_mode": self.game_mode,
            "max_players": self.max_players,
            "small_blind": self.game.small_blind,
            "big_blind": self.game.big_blind,
            "min_buy_in": self.min_buy_in,
            "max_buy_in": self.max_buy_in,
            "is_started": self.is_started,
            "spectator_count": len(self.spectators),
            "disconnected_player_ids": list(self.disconnected_players),
            "turn_timeout_seconds": self.turn_timeout_seconds,
            "turn_deadline": self.turn_deadline,
            "turn_remaining_seconds": turn_remaining,
            "server_time": now,
            "game_state": game_state,
            "team_scores": team_scores,
            "tournament_state": tournament_state,
            "last_ai_explanation": self.last_ai_explanation
        }
