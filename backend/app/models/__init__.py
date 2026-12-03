from __future__ import annotations
import datetime
import hashlib
import secrets
from sqlalchemy import Column, Integer, String, DateTime, Text, Float, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


def hash_password(password: str) -> str:
    """PBKDF2 HMAC SHA256 password hashing with random 16-byte salt."""
    salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 100000)
    return f"{salt}:{key.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verifies a plain password against stored salt:hash."""
    if not stored_hash or ":" not in stored_hash:
        return False
    try:
        salt, key_hex = stored_hash.split(":", 1)
        expected_key = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 100000)
        return secrets.compare_digest(expected_key.hex(), key_hex)
    except Exception:
        return False


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=True)
    session_token = Column(String, nullable=True, index=True)
    avatar = Column(String, default="avatar_1")
    chips = Column(Integer, default=10000)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    stats = relationship("PlayerStats", back_populates="user", uselist=False, cascade="all, delete-orphan")
    achievements = relationship("Achievement", back_populates="user", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "username": self.username,
            "avatar": self.avatar,
            "chips": self.chips,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }


class PlayerStats(Base):
    __tablename__ = "player_stats"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id"), unique=True, nullable=False)
    hands_played = Column(Integer, default=0)
    hands_won = Column(Integer, default=0)
    showdowns_won = Column(Integer, default=0)
    total_chips_won = Column(Integer, default=0)
    vpip_count = Column(Integer, default=0)  # Voluntarily put money in pot
    pfr_count = Column(Integer, default=0)   # Pre-flop raise
    fold_count = Column(Integer, default=0)
    tournaments_played = Column(Integer, default=0)
    tournaments_won = Column(Integer, default=0)
    challenges_solved = Column(Integer, default=0)
    best_winning_hand = Column(String, default="")

    user = relationship("User", back_populates="stats")

    def to_dict(self):
        total = max(1, self.hands_played)
        return {
            "user_id": self.user_id,
            "hands_played": self.hands_played,
            "hands_won": self.hands_won,
            "win_rate": round((self.hands_won / total) * 100, 1) if self.hands_played > 0 else 0.0,
            "showdowns_won": self.showdowns_won,
            "total_chips_won": self.total_chips_won,
            "vpip_pct": round((self.vpip_count / total) * 100, 1) if self.hands_played > 0 else 0.0,
            "pfr_pct": round((self.pfr_count / total) * 100, 1) if self.hands_played > 0 else 0.0,
            "fold_frequency": round((self.fold_count / total) * 100, 1) if self.hands_played > 0 else 0.0,
            "aggression_factor": round((self.pfr_count / max(1, self.hands_played - self.fold_count)), 2) if self.hands_played > 0 else 0.0,
            "tournaments_played": self.tournaments_played,
            "tournaments_won": self.tournaments_won,
            "challenges_solved": self.challenges_solved or 0,
            "best_winning_hand": self.best_winning_hand or ""
        }


class HandHistory(Base):
    __tablename__ = "hand_histories"

    id = Column(Integer, primary_key=True, autoincrement=True)
    table_id = Column(String, index=True)
    hand_number = Column(Integer)
    hero_id = Column(String, index=True)
    hero_cards = Column(String)
    community_cards = Column(String)
    winner_id = Column(String)
    winner_name = Column(String)
    pot_total = Column(Integer)
    winning_hand_desc = Column(String)
    actions_json = Column(Text)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class Achievement(Base):
    __tablename__ = "achievements"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id"), index=True)
    code = Column(String, nullable=False)
    name = Column(String, nullable=False)
    description = Column(String, nullable=False)
    unlocked_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="achievements")


class ChipTransaction(Base):
    __tablename__ = "chip_transactions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id"), index=True, nullable=False)
    tx_type = Column(String, nullable=False)  # welcome_bonus, claim_bonus, buy_in, rebuy, cash_out, payout
    amount = Column(Integer, nullable=False)
    balance_after = Column(Integer, nullable=False)
    room_code = Column(String, nullable=True, index=True)
    description = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "tx_type": self.tx_type,
            "amount": self.amount,
            "balance_after": self.balance_after,
            "room_code": self.room_code,
            "description": self.description,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class TaskClaim(Base):
    __tablename__ = "task_claims"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id"), index=True, nullable=False)
    task_id = Column(String, index=True, nullable=False)
    reward_amount = Column(Integer, nullable=False)
    claimed_at = Column(DateTime, default=datetime.datetime.utcnow)


class PokerTableRecord(Base):
    __tablename__ = "poker_tables"

    room_code = Column(String, primary_key=True, index=True)
    room_name = Column(String, nullable=False)
    host_id = Column(String, index=True, nullable=False)
    game_mode = Column(String, default="cash")
    max_players = Column(Integer, default=6)
    small_blind = Column(Integer, default=10)
    big_blind = Column(Integer, default=20)
    min_buy_in = Column(Integer, default=200)
    max_buy_in = Column(Integer, default=5000)
    turn_timeout_seconds = Column(Integer, default=25)
    status = Column(String, default="waiting")  # waiting, playing, closed
    player_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    closed_at = Column(DateTime, nullable=True)
