from typing import Optional
from fastapi import APIRouter, Header, Depends
from sqlalchemy.orm import Session
from app.challenges.scenarios import get_all_challenges, verify_challenge_answer
from app.database import get_db
from app.models import User, PlayerStats, Achievement
from app.schemas import ChallengeAnswerRequest

router = APIRouter(prefix="/api/challenges", tags=["challenges"])


@router.get("")
def list_challenges():
    return get_all_challenges()


@router.post("/verify")
def verify_answer(
    req: ChallengeAnswerRequest,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db)
):
    result = verify_challenge_answer(req.challenge_id, req.selected_option_id)
    if result.get("is_correct") and isinstance(authorization, str) and hasattr(db, "query"):
        token = authorization.replace("Bearer ", "").strip()
        user = db.query(User).filter(User.session_token == token).first()
        if user:
            ach_code = f"challenge_{req.challenge_id}"
            already = (
                db.query(Achievement)
                .filter(Achievement.user_id == user.id, Achievement.code == ach_code)
                .first()
            )
            if not already:
                db.add(Achievement(
                    user_id=user.id,
                    code=ach_code,
                    name="Challenge Solved",
                    description=f"Solved strategy challenge {req.challenge_id}"
                ))
                stats = db.query(PlayerStats).filter(PlayerStats.user_id == user.id).first()
                if stats:
                    stats.challenges_solved = (stats.challenges_solved or 0) + 1
                db.commit()
    return result
