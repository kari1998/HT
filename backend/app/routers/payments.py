from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.tenant import StudioContext, require_roles
from app.models.payment import Payment
from app.models.project import Project

router = APIRouter(
    prefix="/api/studios/{studio_id}/projects/{project_id}/payments"
)

class PaymentIn(BaseModel):
    amount_cents: int
    note: str | None = None

def get_project(db: Session, ctx: StudioContext, project_id: int) -> Project:
    proj = db.get(Project, project_id)
    if not proj or proj.studio_id != ctx.studio_id:
        raise HTTPException(status_code=404, detail="Project not found in this studio")
    return proj

def total_paid(db: Session, studio_id: int, project_id: int) -> int:
    total = db.scalar(
        select(func.coalesce(func.sum(Payment.amounts_cents), 0)).where(
            Payment.studio_id == studio_id,
            Payment.project_id == project_id,
        )
    )
    return int(total or 0)

def summary(db: Session, proj: Project) -> dict:
    paid = total_paid(db, proj.studio_id, proj.id)
    price = proj.price_cents
    return {
        "price_cents": price,
        "deposit_cents": proj.deposit_cents,
        "paid_cents": paid,
        "remaining_cents": None if price is None else price - paid,
    }

def to_dict(p: Payment) -> dict:
    return {
        "id": p.id,
        "amount_cents": p.amounts_cents,
        "paid_at": p.paid_at.isoformat() if p.paid_at else None,
        "note": p.note,
    }

@router.get("")
def list_payments(
    project_id: int,
    ctx: StudioContext = Depends(
        require_roles("owner", "finance", "client_manager")
    ),
    db: Session = Depends(get_db),
):
    proj = get_project(db, ctx, project_id)
    rows = db.scalars(
        select(Payment)
        .where(
            Payment.studio_id == ctx.studio_id,
            Payment.project_id == proj.id,
        )
        .order_by(Payment.id)
    ).all()
    return {"payments": [to_dict(p) for p in rows], "summary": summary(db, proj)}

@router.post("")
def record_payment(
    project_id: int,
    body: PaymentIn,
    ctx: StudioContext = Depends(require_roles("owner", "finance")),
    db: Session = Depends(get_db),
):
    proj = get_project(db, ctx, project_id)

    if body.amount_cents <= 0:
        raise HTTPException(status_code=422, detail="Amount must be more than zero")

    note = (body.note or "").strip()
    if len(note) > 255:
        raise HTTPException(status_code=422, detail="Note is too long")

    paid = total_paid(db, proj.studio_id, proj.id)
    if proj.price_cents is not None and paid + body.amount_cents > proj.price_cents:
        raise HTTPException(
            status_code=422,
            detail="This payment is more than the amount still owed",
        )

    payment = Payment(
        studio_id=ctx.studio_id,
        project_id=proj.id,
        amounts_cents=body.amount_cents,
        note=note or None,
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)
    return {"payment": to_dict(payment), "summary": summary(db, proj)}