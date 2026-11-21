from __future__ import annotations
from typing import List, Optional, Any, Dict
from pydantic import BaseModel, Field


class CreateRoomRequest(BaseModel):
    room_name: str = "High Stakes Poker"
    host_id: str
    host_name: str
    game_mode: str = "cash"  # cash, tournament, team, practice
    max_players: int = Field(default=6, ge=2, le=9)
    small_blind: int = 10
    big_blind: int = 20
    starting_chips: int = 1000


class AddBotRequest(BaseModel):
    personality: str = "casual"  # beginner, casual, aggressive, defensive, bluffing, expert
    seat_number: Optional[int] = None


class UserCreate(BaseModel):
    id: str
    username: str
    avatar: str = "avatar_1"


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=32)
    password: str = Field(min_length=4, max_length=64)
    avatar: str = "avatar_1"


class LoginRequest(BaseModel):
    username: str
    password: str


class GuestLoginRequest(BaseModel):
    username: Optional[str] = None
    avatar: str = "avatar_1"


class ClaimChipsRequest(BaseModel):
    amount: int = Field(default=2000, ge=500, le=10000)


class ChallengeAnswerRequest(BaseModel):
    challenge_id: str
    selected_option_id: str
