from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, PlayerStats, HandHistory, Achievement
from app.schemas import UserCreate
from app.services.chip_service import get_user_transactions

router = APIRouter(prefix="/api/stats", tags=["stats"])


@router.post("/user")
def get_or_create_user(req: UserCreate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == req.id).first()
    if not user:
        user = User(id=req.id, username=req.username, avatar=req.avatar, chips=5000)
        stats = PlayerStats(user_id=req.id)
        db.add(user)
        db.add(stats)
        db.commit()
        db.refresh(user)

    return {
        "id": user.id,
        "username": user.username,
        "avatar": user.avatar,
        "chips": user.chips
    }


@router.get("/user/{user_id}")
def get_user_stats(user_id: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    stats = db.query(PlayerStats).filter(PlayerStats.user_id == user_id).first()
    achievements = db.query(Achievement).filter(Achievement.user_id == user_id).all()
    history = db.query(HandHistory).filter(HandHistory.hero_id == user_id).order_by(HandHistory.id.desc()).limit(25).all()
    transactions = get_user_transactions(db, user_id, limit=30)

    return {
        "user": {
            "id": user.id,
            "username": user.username,
            "avatar": user.avatar,
            "chips": user.chips
        },
        "stats": stats.to_dict() if stats else {},
        "achievements": [
            {"code": a.code, "name": a.name, "description": a.description, "unlocked_at": a.unlocked_at.isoformat()}
            for a in achievements
        ],
        "hand_histories": [
            {
                "id": h.id,
                "table_id": h.table_id,
                "hand_number": h.hand_number,
                "hero_cards": h.hero_cards,
                "community_cards": h.community_cards,
                "winner_name": h.winner_name,
                "pot_total": h.pot_total,
                "winning_hand_desc": h.winning_hand_desc,
                "created_at": h.created_at.isoformat()
            }
            for h in history
        ],
        "transactions": transactions
    }


@router.get("/transactions/{user_id}")
def list_user_transactions(user_id: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {
        "user_id": user.id,
        "chips": user.chips,
        "transactions": get_user_transactions(db, user_id, limit=50)
    }
