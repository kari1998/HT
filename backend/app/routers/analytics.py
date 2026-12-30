from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import Base, get_db
from app.core.tenant import StudioContext, require_roles

router = APIRouter(prefix="/api/studios/{studio_id}/analytics")

EAT = timezone(timedelta(hours=3))

def percent(part: int, whole: int) -> int:
    return round(part * 100 / whole) if whole else 0

@router.get("")
def get_analytics(
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    projects = Base.metadata.tables["projects"]
    payments = Base.metadata.tables["payments"]

    project_rows = db.execute(
        select(
            projects.c.id,
            projects.c.client_id,
            projects.c.price_cents,
            projects.c.deposit_cents,
        ).where(projects.c.studio_id == ctx.studio_id)
    ).all()
    payments_rows = db.execute(
        select(
            payments.c.project_id,
            payments.c.amounts_cents,
            payments.c.paid_at,
        ).where(payments.c.studio_id == ctx.studio_id)
    ).all()

    now = datetime.now(EAT)
    year, month = now.year, now.month
    months = []
    for _ in range(6):
        months.insert(0, f"{year}-{month:02d}")
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    income = dict.fromkeys(months, 0)

    paid = {}
    for project_id, amount, paid_at in payments_rows:
        paid[project_id] = paid.get(project_id, 0) + amount
        key = paid_at.astimezone(EAT).strftime("%Y-%m")
        if key in income:
            income[key] += amount

    clients, converted, paid_projects = set(), set(), {}
    outstanding = 0
    for project_id, client_id, price, deposit in project_rows:
        clients.add(client_id)
        total = paid.get(project_id, 0)
        if total > 0:
            paid_projects[client_id] = paid_projects.get(client_id, 0) + 1
        if deposit is None and price is not None:
            deposit = (price + 1) // 2
        if deposit and total >= deposit:
            converted.add(client_id)
        outstanding += max((price or 0) - total, 0)

    repeat = sum(1 for count in paid_projects.values() if count >= 2)

    return {
        "income": [{"month": m, "cents": c} for m, c in income.items()],
        "outstanding_cents": outstanding,
        "conversion_percent": percent(len(converted), len(clients)),
        "retention_percent": percent(repeat, len(paid_projects)),
        "total_income_cents": sum(paid.values()),
    }