import uuid
from fastapi.testclient import TestClient
from app.main import app


def test_tasks_and_rewards_flow():
    client = TestClient(app)
    tag = uuid.uuid4().hex[:6]

    # Unauthenticated request must be rejected
    assert client.get("/api/tasks").status_code == 401

    reg = client.post("/api/auth/register", json={
        "username": f"TaskPlayer_{tag}",
        "password": "Password123",
        "avatar": "avatar_diamond"
    }).json()
    assert reg["user"]["chips"] == 10000
    token = reg["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # List initial tasks
    tasks_res = client.get("/api/tasks", headers=headers)
    assert tasks_res.status_code == 200
    tasks = tasks_res.json()["tasks"]
    assert len(tasks) >= 5
    scholar = next(t for t in tasks if t["id"] == "poker_scholar")
    assert scholar["claimable"] is False

    # Claiming incomplete task must fail (400)
    bad_claim = client.post("/api/tasks/claim", headers=headers, json={"task_id": "poker_scholar"})
    assert bad_claim.status_code == 400

    # Solve challenge #1 while authenticated
    challenges = client.get("/api/challenges").json()
    verify = client.post("/api/challenges/verify", headers=headers, json={
        "challenge_id": challenges[0]["id"],
        "selected_option_id": "call"
    }).json()
    assert verify["is_correct"] is True

    # Task poker_scholar is now claimable!
    tasks_after = client.get("/api/tasks", headers=headers).json()["tasks"]
    scholar_after = next(t for t in tasks_after if t["id"] == "poker_scholar")
    assert scholar_after["completed"] is True
    assert scholar_after["claimable"] is True

    # Claim reward (+1,000 coins -> 11,000 coins)
    claim_res = client.post("/api/tasks/claim", headers=headers, json={"task_id": "poker_scholar"})
    assert claim_res.status_code == 200
    claim_data = claim_res.json()
    assert claim_data["reward"] == 1000
    assert claim_data["total_chips"] == 11000

    # Double claim must fail (400)
    dup_claim = client.post("/api/tasks/claim", headers=headers, json={"task_id": "poker_scholar"})
    assert dup_claim.status_code == 400
