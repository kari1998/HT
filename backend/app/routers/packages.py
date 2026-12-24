from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.tenant import StudioContext, require_roles, studio_context
from app.models.package import Package

router = APIRouter(prefix="/api/studios/{studio_id}/packages")

class PackageIn(BaseModel):
    name: str
    description: str | None = None
    price_cents: int
    revision_limit: int = 2

def to_dict(p: Package) -> dict:
    return {
        "id": p.id,
        "name": p.name,
        "description": p.description,
        "price_cents": p.price_cents,
        "revision_limit": p.revision_limit,
    }

def for_role(data: dict, role: str) -> dict:
    if role not in ("owner", "finance", "client_manager"):
        data["price_cents"] = None
    return data

@router.get("")
def list_packages(
    ctx: StudioContext = Depends(studio_context),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Package).where(Package.studio_id == ctx.studio_id).order_by(Package.id)
    ).all()
    return [for_role(to_dict(p), ctx.role) for p in rows]

@router.post("")
def create_package(
    body: PackageIn,
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db)
):
    pkg = Package(
        studio_id=ctx.studio_id,
        name=body.name,
        description=body.description,
        price_cents=body.price_cents,
        revision_limit=body.revision_limit,
    )
    db.add(pkg)
    db.commit()
    db.refresh(pkg)
    return to_dict(pkg)