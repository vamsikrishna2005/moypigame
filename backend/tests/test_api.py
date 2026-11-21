import pytest
from app.main import health_check
from app.routers.rooms import create_room, list_rooms
from app.routers.challenges import list_challenges, verify_answer
from app.schemas import CreateRoomRequest, ChallengeAnswerRequest


def test_health():
    res = health_check()
    assert res["status"] == "ok"


def test_create_and_list_rooms():
    req = CreateRoomRequest(
        room_name="Direct Room",
        host_id="user_test_99",
        host_name="CardShark",
        game_mode="cash",
        max_players=6,
        small_blind=10,
        big_blind=20,
        starting_chips=1500
    )
    room_data = create_room(req)
    assert "room_code" in room_data
    assert room_data["room_name"] == "Direct Room"

    rooms_list = list_rooms()
    assert any(r["room_code"] == room_data["room_code"] for r in rooms_list)


def test_challenges_flow():
    challenges = list_challenges()
    assert len(challenges) >= 5

    res = verify_answer(ChallengeAnswerRequest(
        challenge_id=challenges[0]["id"],
        selected_option_id="call"
    ))
    assert res["is_correct"] is True
