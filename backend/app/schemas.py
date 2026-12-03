from __future__ import annotations
from typing import List, Optional, Any, Dict
from pydantic import BaseModel, Field


class CreateRoomRequest(BaseModel):
    room_name: str = Field(default="High Stakes Poker", min_length=1, max_length=60)
    host_id: str
    host_name: str
    game_mode: str = "cash"  # cash, tournament, team, practice
    max_players: int = Field(default=6, ge=2, le=9)
    small_blind: int = Field(default=10, ge=1, le=10000)
    big_blind: int = Field(default=20, ge=2, le=20000)
    starting_chips: int = Field(default=1000, ge=50, le=100000)
    min_buy_in: int = Field(default=200, ge=20, le=50000)
    max_buy_in: int = Field(default=5000, ge=100, le=100000)
    turn_timeout_seconds: int = Field(default=25, ge=5, le=120)
    client_request_id: Optional[str] = None


class RebuyRequest(BaseModel):
    amount: int = Field(default=1000, ge=50, le=50000)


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


class ClaimTaskRequest(BaseModel):
    task_id: str
