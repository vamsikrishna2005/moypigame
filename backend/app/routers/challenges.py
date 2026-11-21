from fastapi import APIRouter
from app.challenges.scenarios import get_all_challenges, verify_challenge_answer
from app.schemas import ChallengeAnswerRequest

router = APIRouter(prefix="/api/challenges", tags=["challenges"])


@router.get("")
def list_challenges():
    return get_all_challenges()


@router.post("/verify")
def verify_answer(req: ChallengeAnswerRequest):
    return verify_challenge_answer(req.challenge_id, req.selected_option_id)
