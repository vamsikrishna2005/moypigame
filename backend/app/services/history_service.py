from __future__ import annotations
import json
from typing import Dict, Any, List, Optional
from app.database import SessionLocal
from app.models import User, PlayerStats, HandHistory, Achievement


HAND_RANK_STRENGTH = [
    "High Card",
    "One Pair",
    "Two Pair",
    "Three of a Kind",
    "Straight",
    "Flush",
    "Full House",
    "Four of a Kind",
    "Straight Flush",
    "Royal Flush",
]


def _hand_desc_score(desc: str) -> int:
    if not desc:
        return -1
    for idx in range(len(HAND_RANK_STRENGTH) - 1, -1, -1):
        if HAND_RANK_STRENGTH[idx].lower() in desc.lower():
            return idx
    return 0


def _unlock_achievement_once(db, user_id: str, code: str, name: str, description: str) -> None:
    existing = (
        db.query(Achievement)
        .filter(Achievement.user_id == user_id, Achievement.code == code)
        .first()
    )
    if not existing:
        db.add(Achievement(user_id=user_id, code=code, name=name, description=description))


def record_completed_hand(
    room_code: str,
    summary: Dict[str, Any],
    hand_number: int = 1,
    players_snapshot: Optional[List[Dict[str, Any]]] = None,
    action_history: Optional[List[Dict[str, Any]]] = None
) -> None:
    """
    Persists completed hand histories, updates accurate stats (VPIP, PFR, win rate,
    best winning hand) for every human participant, and unlocks unique achievements.
    """
    db = SessionLocal()
    try:
        awards = summary.get("awards", [])
        total_pot = summary.get("total_pot", 0)
        winner_id = summary.get("winner_id")
        winner_name = summary.get("winner_name")
        if not winner_name and awards:
            winner_names = [a.get("player_id") for a in awards]
            if players_snapshot:
                id_to_name = {p["id"]: p["name"] for p in players_snapshot}
                winner_names = [id_to_name.get(pid, pid) for pid in winner_names]
            winner_name = ", ".join(dict.fromkeys(winner_names))

        community_cards_str = " ".join(
            c.get("display", "") for c in summary.get("community_cards", [])
        ).strip()
        winning_desc = awards[0].get("reason", "Win") if awards else "Win"

        # Group awards won by each player
        won_by_player: Dict[str, int] = {}
        win_reason_by_player: Dict[str, str] = {}
        for a in awards:
            pid = a.get("player_id")
            if pid:
                won_by_player[pid] = won_by_player.get(pid, 0) + int(a.get("amount", 0))
                if pid not in win_reason_by_player:
                    win_reason_by_player[pid] = a.get("reason", winning_desc)

        # Fallback if callers only passed summary without snapshot
        human_participants = (
            [p for p in players_snapshot if not p.get("is_ai")]
            if players_snapshot
            else ([{"id": winner_id, "name": winner_name or winner_id, "cards": []}] if winner_id else [])
        )

        actions_list = action_history or []

        for p in human_participants:
            pid = p.get("id")
            if not pid or str(pid).startswith("bot_"):
                continue

            hero_cards_str = " ".join(
                c.get("display", "") for c in p.get("cards", []) if not c.get("hidden")
            ).strip()

            # Save a hand history record for this human participant if user exists
            user_obj = db.query(User).filter(User.id == pid).first()
            if not user_obj:
                continue

            hh = HandHistory(
                table_id=room_code,
                hand_number=hand_number,
                hero_id=pid,
                hero_cards=hero_cards_str,
                community_cards=community_cards_str,
                winner_id=winner_id or (awards[0].get("player_id") if awards else "split"),
                winner_name=winner_name or "Split Pot",
                pot_total=total_pot,
                winning_hand_desc=winning_desc,
                actions_json=json.dumps({
                    "awards": awards,
                    "actions": actions_list[-20:],
                }),
            )
            db.add(hh)

            stats = db.query(PlayerStats).filter(PlayerStats.user_id == pid).first()
            if not stats:
                stats = PlayerStats(user_id=pid)
                db.add(stats)
                db.flush()

            stats.hands_played += 1

            # Compute VPIP, PFR, Fold from actual hand action log
            my_actions = [a for a in actions_list if a.get("player_id") == pid]
            if any(
                a.get("street") == "preflop" and a.get("action") in ("call", "bet", "raise", "all_in")
                for a in my_actions
            ):
                stats.vpip_count += 1
            if any(
                a.get("street") == "preflop" and a.get("action") in ("bet", "raise")
                for a in my_actions
            ):
                stats.pfr_count += 1
            if any(a.get("action") == "fold" for a in my_actions):
                stats.fold_count += 1

            chips_won = won_by_player.get(pid, 0)
            if chips_won > 0:
                stats.hands_won += 1
                stats.total_chips_won += chips_won
                if summary.get("type") == "showdown":
                    stats.showdowns_won += 1

                # Update best winning hand if stronger
                reason = win_reason_by_player.get(pid, winning_desc)
                # Strip trailing "(Pot 1)" / "(Main Pot)" for clean rank detection
                clean_reason = reason.split(" (")[0].strip()
                if summary.get("type") == "showdown" and _hand_desc_score(clean_reason) > _hand_desc_score(stats.best_winning_hand or ""):
                    stats.best_winning_hand = clean_reason

                if stats.hands_won >= 1:
                    _unlock_achievement_once(db, pid, "first_win", "First Blood", "Won your first poker hand!")
                if stats.hands_won >= 10:
                    _unlock_achievement_once(db, pid, "ten_wins", "Shark in Training", "Won 10 poker hands!")
                if stats.total_chips_won >= 10000:
                    _unlock_achievement_once(db, pid, "high_roller", "High Roller", "Accumulated $10,000+ total winnings!")
                if "royal flush" in clean_reason.lower():
                    _unlock_achievement_once(db, pid, "royal_flush", "Royal Legend", "Won a hand with a Royal Flush!")

        db.commit()
    except Exception as e:
        print(f"Error persisting hand history: {e}")
        db.rollback()
    finally:
        db.close()
