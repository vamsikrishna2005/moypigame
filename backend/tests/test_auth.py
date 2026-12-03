import uuid
import pytest
from app.models import hash_password, verify_password
from app.database import SessionLocal, init_db
from app.routers.auth import register, login, guest_login, claim_free_chips, get_network_info
from app.schemas import RegisterRequest, LoginRequest, GuestLoginRequest, ClaimChipsRequest
from fastapi import HTTPException

# Ensure database tables and columns are migrated
init_db()


def test_password_hashing():
    pwd = "SecretPassword123"
    hashed = hash_password(pwd)
    assert ":" in hashed
    assert verify_password(pwd, hashed) is True
    assert verify_password("WrongPassword", hashed) is False


def test_register_and_login():
    db = SessionLocal()
    try:
        username = f"TestUser_{uuid.uuid4().hex[:6]}"
        # Register -> must award 10,000 basic welcome coins!
        reg_req = RegisterRequest(username=username, password="password123", avatar="avatar_shark")
        reg_res = register(reg_req, db=db)
        assert "token" in reg_res
        assert reg_res["user"]["username"] == username
        assert reg_res["user"]["chips"] == 10000

        # Login success
        log_req = LoginRequest(username=username, password="password123")
        log_res = login(log_req, db=db)
        assert "token" in log_res
        assert log_res["user"]["username"] == username

        # Claim chips works for authenticated registered user
        from app.models import User
        user = db.query(User).filter(User.id == reg_res["user"]["id"]).first()
        claim_res = claim_free_chips(ClaimChipsRequest(amount=2000), current_user=user, db=db)
        assert claim_res["status"] == "ok"
        assert claim_res["total_chips"] == 12000

        # Login failure (wrong password)
        with pytest.raises(HTTPException):
            login(LoginRequest(username=username, password="bad_password"), db=db)
    finally:
        db.close()


def test_guest_login_disabled_without_registration():
    db = SessionLocal()
    try:
        with pytest.raises(HTTPException) as exc:
            guest_login(GuestLoginRequest(avatar="avatar_king"), db=db)
        assert exc.value.status_code == 403
    finally:
        db.close()


def test_network_info():
    info = get_network_info()
    assert "lan_ip" in info
    assert "port" in info
    assert "web_url" in info
    assert "ws_url" in info
    assert info["port"] == 8008
