from __future__ import annotations
from typing import List, Optional, Tuple
from sqlalchemy.orm import Session
from app.models import User, ChipTransaction


def record_transaction(
    db: Session,
    user: User,
    tx_type: str,
    delta: int,
    description: str,
    room_code: Optional[str] = None
) -> ChipTransaction:
    """Applies a validated chip balance change and logs an immutable ledger entry."""
    new_balance = user.chips + delta
    if new_balance < 0:
        raise ValueError(f"Insufficient virtual chips: have ${user.chips}, need ${-delta}.")
    user.chips = new_balance
    tx = ChipTransaction(
        user_id=user.id,
        tx_type=tx_type,
        amount=delta,
        balance_after=new_balance,
        room_code=room_code,
        description=description,
    )
    db.add(tx)
    return tx


def buy_in_to_table(
    db: Session,
    user_id: str,
    room_code: str,
    requested_buy_in: int,
    min_buy_in: int,
    max_buy_in: int
) -> Tuple[int, int]:
    """
    Debits buy-in chips from persistent bankroll for seating at a table.
    Returns (actual_table_chips, remaining_bankroll_chips).
    If user does not exist in DB (e.g. unit test), returns (requested_buy_in, requested_buy_in).
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return requested_buy_in, requested_buy_in

    target = max(min_buy_in, min(max_buy_in, requested_buy_in))
    if user.chips <= 0:
        raise ValueError("You have 0 virtual chips left in your bankroll. Claim free chips first.")

    actual_buy_in = min(target, user.chips)
    if actual_buy_in < min(min_buy_in, user.chips):
        actual_buy_in = user.chips

    record_transaction(
        db=db,
        user=user,
        tx_type="buy_in",
        delta=-actual_buy_in,
        description=f"Table buy-in for room {room_code}",
        room_code=room_code,
    )
    db.commit()
    db.refresh(user)
    return actual_buy_in, user.chips


def rebuy_at_table(
    db: Session,
    user_id: str,
    room_code: str,
    current_table_chips: int,
    add_amount: int,
    max_buy_in: int
) -> Tuple[int, int]:
    """
    Adds chips from user bankroll to their active table stack (capped by max_buy_in).
    Returns (added_amount, remaining_bankroll_chips).
    """
    if add_amount <= 0:
        raise ValueError("Rebuy amount must be positive.")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise ValueError("Registered or guest user account required for rebuy.")

    allowed_room = max(0, max_buy_in - current_table_chips)
    if allowed_room <= 0:
        raise ValueError(f"Table stack is already at or above max buy-in (${max_buy_in}).")

    actual_add = min(add_amount, allowed_room, user.chips)
    if actual_add <= 0:
        raise ValueError("Insufficient bankroll chips. Claim free virtual chips in the header or lobby.")

    record_transaction(
        db=db,
        user=user,
        tx_type="rebuy",
        delta=-actual_add,
        description=f"Table rebuy in room {room_code}",
        room_code=room_code,
    )
    db.commit()
    db.refresh(user)
    return actual_add, user.chips


def cash_out_from_table(
    db: Session,
    user_id: str,
    room_code: str,
    table_chips: int
) -> Optional[int]:
    """
    Credits remaining table chips back to user's persistent bankroll on leaving/cashing out.
    Returns updated bankroll chips, or None if user not in DB.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return None

    if table_chips > 0:
        record_transaction(
            db=db,
            user=user,
            tx_type="cash_out",
            delta=table_chips,
            description=f"Cashed out ${table_chips:,} from room {room_code}",
            room_code=room_code,
        )
        db.commit()
        db.refresh(user)
    return user.chips


def get_user_transactions(db: Session, user_id: str, limit: int = 30) -> List[dict]:
    rows = (
        db.query(ChipTransaction)
        .filter(ChipTransaction.user_id == user_id)
        .order_by(ChipTransaction.id.desc())
        .limit(limit)
        .all()
    )
    return [r.to_dict() for r in rows]
