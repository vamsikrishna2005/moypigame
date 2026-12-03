import uuid
from fastapi.testclient import TestClient
from app.main import app


def test_health():
    client = TestClient(app)
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_unauthenticated_rooms_blocked():
    client = TestClient(app)
    assert client.get("/api/rooms/list").status_code == 401
    assert client.post("/api/rooms/create", json={
        "room_name": "Unauthorized Room",
        "host_id": "fake",
        "host_name": "Fake",
    }).status_code == 401


def test_create_and_list_rooms_authenticated():
    client = TestClient(app)
    tag = uuid.uuid4().hex[:6]
    reg = client.post("/api/auth/register", json={
        "username": f"ApiUser_{tag}",
        "password": "Password123",
        "avatar": "avatar_king"
    }).json()
    token = reg["token"]
    user_id = reg["user"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    create_res = client.post("/api/rooms/create", headers=headers, json={
        "room_name": "Direct Room",
        "host_id": user_id,
        "host_name": reg["user"]["username"],
        "game_mode": "cash",
        "max_players": 6,
        "small_blind": 10,
        "big_blind": 20,
        "starting_chips": 1500
    })
    assert create_res.status_code == 200
    room_data = create_res.json()
    assert "room_code" in room_data
    assert room_data["room_name"] == "Direct Room"

    rooms_list = client.get("/api/rooms/list", headers=headers).json()
    assert any(r["room_code"] == room_data["room_code"] for r in rooms_list)


def test_challenges_flow():
    client = TestClient(app)
    challenges = client.get("/api/challenges").json()
    assert len(challenges) >= 5

    res = client.post("/api/challenges/verify", json={
        "challenge_id": challenges[0]["id"],
        "selected_option_id": "call"
    }).json()
    assert res["is_correct"] is True
