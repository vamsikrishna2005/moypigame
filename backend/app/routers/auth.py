from __future__ import annotations
import secrets
import socket
from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, PlayerStats, ChipTransaction, hash_password, verify_password
from app.schemas import RegisterRequest, LoginRequest, GuestLoginRequest, ClaimChipsRequest
from app.services.chip_service import record_transaction

router = APIRouter(prefix="/api/auth", tags=["auth"])


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db)
) -> User:
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing authorization header")
    token = authorization.replace("Bearer ", "").strip()
    user = db.query(User).filter(User.session_token == token).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid session token")
    return user


def get_lan_ip() -> str:
    """Discovers host LAN IPv4 address for multi-device cross-network play."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        # Doesn't have to be reachable; triggers OS routing table lookup
        s.connect(('8.8.8.8', 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        try:
            return socket.gethostbyname(socket.gethostname())
        except Exception:
            return "127.0.0.1"


@router.get("/network-info")
def get_network_info():
    """Returns local IP and direct URLs so mobile devices on the same Wi-Fi can connect."""
    lan_ip = get_lan_ip()
    port = 8008
    return {
        "lan_ip": lan_ip,
        "port": port,
        "web_url": f"http://{lan_ip}:{port}",
        "ws_url": f"ws://{lan_ip}:{port}",
        "device_guide": f"Open http://{lan_ip}:{port} on any phone or browser connected to the same Wi-Fi."
    }


@router.post("/register")
def register(req: RegisterRequest, db: Session = Depends(get_db)):
    clean_username = req.username.strip()
    existing = db.query(User).filter(User.username.ilike(clean_username)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username is already taken. Please choose another.")

    user_id = f"u_{secrets.token_hex(6)}"
    token = secrets.token_hex(32)
    pwd_hash = hash_password(req.password)

    user = User(
        id=user_id,
        username=clean_username,
        password_hash=pwd_hash,
        session_token=token,
        avatar=req.avatar or "avatar_1",
        chips=10000
    )
    stats = PlayerStats(user_id=user_id)
    tx = ChipTransaction(
        user_id=user_id,
        tx_type="welcome_bonus",
        amount=10000,
        balance_after=10000,
        description="Welcome bonus: 10,000 coins"
    )
    db.add(user)
    db.add(stats)
    db.add(tx)
    db.commit()
    db.refresh(user)

    return {
        "token": token,
        "user": user.to_dict()
    }


@router.post("/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    clean_username = req.username.strip()
    user = db.query(User).filter(User.username.ilike(clean_username)).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    if not user.password_hash or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    # Generate fresh session token
    user.session_token = secrets.token_hex(32)
    db.commit()
    db.refresh(user)

    return {
        "token": user.session_token,
        "user": user.to_dict()
    }


@router.post("/guest")
def guest_login(req: GuestLoginRequest, db: Session = Depends(get_db)):
    raise HTTPException(
        status_code=403,
        detail="Guest play is disabled. Please register or sign in to receive 10,000 coins and enter."
    )


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stats = db.query(PlayerStats).filter(PlayerStats.user_id == current_user.id).first()
    return {
        "user": current_user.to_dict(),
        "stats": stats.to_dict() if stats else {}
    }


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    current_user.session_token = None
    db.commit()
    return {"status": "ok", "message": "Logged out successfully."}


@router.post("/claim-chips")
def claim_free_chips(req: ClaimChipsRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    record_transaction(
        db=db,
        user=current_user,
        tx_type="claim_bonus",
        delta=req.amount,
        description=f"Claimed ${req.amount:,} free virtual chips"
    )
    db.commit()
    db.refresh(current_user)
    return {
        "status": "ok",
        "added": req.amount,
        "total_chips": current_user.chips,
        "message": f"Successfully claimed ${req.amount:,} free virtual chips!"
    }
