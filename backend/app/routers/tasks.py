from __future__ import annotations
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, PlayerStats, TaskClaim
from app.routers.auth import get_current_user
from app.schemas import ClaimTaskRequest
from app.services.chip_service import record_transaction

router = APIRouter(prefix="/api/tasks", tags=["tasks"])

TASK_DEFINITIONS: List[Dict[str, Any]] = [
    {
        "id": "first_deal",
        "title": "First Deal",
        "description": "Play 1 complete poker hand at any table.",
        "metric": "hands_played",
        "target": 1,
        "reward": 500,
    },
    {
        "id": "active_regular",
        "title": "Active Regular",
        "description": "Play 5 complete poker hands.",
        "metric": "hands_played",
        "target": 5,
        "reward": 1500,
    },
    {
        "id": "first_win",
        "title": "First Victory",
        "description": "Win 1 poker hand.",
        "metric": "hands_won",
        "target": 1,
        "reward": 1000,
    },
    {
        "id": "hot_streak",
        "title": "Hot Streak",
        "description": "Win 3 poker hands.",
        "metric": "hands_won",
        "target": 3,
        "reward": 2500,
    },
    {
        "id": "showdown_master",
        "title": "Showdown Winner",
        "description": "Win a hand by showing the best hand at showdown.",
        "metric": "showdowns_won",
        "target": 1,
        "reward": 1500,
    },
    {
        "id": "poker_scholar",
        "title": "Poker Scholar",
        "description": "Solve 1 Strategy Challenge correctly.",
        "metric": "challenges_solved",
        "target": 1,
        "reward": 1000,
    },
    {
        "id": "pot_builder",
        "title": "Pot Builder",
        "description": "Accumulate 2,000+ total coins won across hands.",
        "metric": "total_chips_won",
        "target": 2000,
        "reward": 3000,
    },
]


def build_tasks_for_user(db: Session, user_id: str) -> List[Dict[str, Any]]:
    stats = db.query(PlayerStats).filter(PlayerStats.user_id == user_id).first()
    claimed_ids = {
        c.task_id
        for c in db.query(TaskClaim).filter(TaskClaim.user_id == user_id).all()
    }

    result = []
    for t in TASK_DEFINITIONS:
        raw_val = getattr(stats, t["metric"], 0) if stats else 0
        progress = min(t["target"], int(raw_val or 0))
        completed = int(raw_val or 0) >= t["target"]
        claimed = t["id"] in claimed_ids
        result.append({
            "id": t["id"],
            "title": t["title"],
            "description": t["description"],
            "progress": progress,
            "target": t["target"],
            "reward": t["reward"],
            "completed": completed,
            "claimed": claimed,
            "claimable": completed and not claimed,
        })
    return result


@router.get("")
def list_tasks(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {
        "user_id": current_user.id,
        "chips": current_user.chips,
        "tasks": build_tasks_for_user(db, current_user.id),
    }


@router.post("/claim")
def claim_task_reward(
    req: ClaimTaskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task_def = next((t for t in TASK_DEFINITIONS if t["id"] == req.task_id), None)
    if not task_def:
        raise HTTPException(status_code=404, detail="Task not found.")

    existing_claim = (
        db.query(TaskClaim)
        .filter(TaskClaim.user_id == current_user.id, TaskClaim.task_id == req.task_id)
        .first()
    )
    if existing_claim:
        raise HTTPException(status_code=400, detail="Reward for this task has already been claimed.")

    stats = db.query(PlayerStats).filter(PlayerStats.user_id == current_user.id).first()
    current_val = int(getattr(stats, task_def["metric"], 0) or 0) if stats else 0
    if current_val < task_def["target"]:
        raise HTTPException(
            status_code=400,
            detail=f"Task not completed yet ({current_val}/{task_def['target']}).",
        )

    reward = task_def["reward"]
    claim = TaskClaim(
        user_id=current_user.id,
        task_id=task_def["id"],
        reward_amount=reward,
    )
    db.add(claim)
    record_transaction(
        db=db,
        user=current_user,
        tx_type="task_reward",
        delta=reward,
        description=f"Task reward: {task_def['title']} (+{reward:,} coins)",
    )
    db.commit()
    db.refresh(current_user)

    return {
        "status": "ok",
        "task_id": task_def["id"],
        "reward": reward,
        "total_chips": current_user.chips,
        "message": f"Claimed +{reward:,} coins for completing '{task_def['title']}'!",
        "tasks": build_tasks_for_user(db, current_user.id),
    }
