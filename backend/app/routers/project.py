from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.tenant import StudioContext, require_roles, studio_context
from app.models.client import Client
from app.models.package import Package
from app.models.project import Project

router = APIRouter(prefix="/api/studios/{studio_id}/projects")

STAGES = [
    "inquiry",
    "scope",
    "quote",
    "deposit",
    "work",
    "review",
    "balance",
    "done",
]

class ProjectIn(BaseModel):
    title: str
    client_id: int
    package_id: int
    price_cents: int | None = None

class StageIn(BaseModel):
    stage: str

class DetailsIn(BaseModel):
    inquiry_details: str = ""
    scope_of_work: str = ""

class QuoteIn(BaseModel):
    price_cents: int

def serialize(db: Session, proj: Project) -> dict:
    client = db.get(Client, proj.client_id)
    package = db.get(Package, proj.package_id)
    return {
        "id": proj.id,
        "title": proj.title,
        "stage": proj.stage,
        "client_id": proj.client_id,
        "client_name": client.full_name if client else None,
        "package_id": proj.package_id,
        "package_name": package.name if package else None,
        "price_cents": proj.price_cents,
        "deposit_cents": proj.deposit_cents,
        "revision_limit": proj.revision_limit,
        "inquiry_details": proj.inquiry_details,
        "scope_of_work": proj.scope_of_work,
    }

def for_role(data: dict, role: str) -> dict:
    if role not in ("owner", "finance", "client_manager"):
        data["price_cents"] = None
        data["deposit_cents"] = None
    return data

@router.get("")
def list_projects(
    ctx: StudioContext = Depends(studio_context),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Project).where(Project.studio_id == ctx.studio_id).order_by(Project.id)
    ).all()
    return [for_role(serialize(db, p), ctx.role) for p in rows]

@router.post("")
def create_project(
    body: ProjectIn,
    ctx: StudioContext = Depends(
        require_roles("owner", "producer", "client_manager")
    ),
    db: Session = Depends(get_db),
):
    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="Title is required")

    client = db.get(Client, body.client_id)
    if not client or client.studio_id != ctx.studio_id:
        raise HTTPException(status_code=404, detail="Client not found in this studio")

    package = db.get(Package, body.package_id)
    if not package or package.studio_id != ctx.studio_id:
        raise HTTPException(status_code=404, detail="Package not found in this studio")

    price = body.price_cents if body.price_cents is not None else package.price_cents

    proj = Project(
        studio_id=ctx.studio_id,
        client_id=client.id,
        package_id=package.id,
        title=title,
        stage="inquiry",
        price_cents=price,
        deposit_cents=price // 2,
        revision_limit=package.revision_limit,
    )
    db.add(proj)
    db.commit()
    db.refresh(proj)
    return for_role(serialize(db, proj),ctx.role)

@router.patch("/{project_id}/stage")
def move_stage(
    project_id: int,
    body: StageIn,
    ctx: StudioContext = Depends(
        require_roles("owner", "producer", "client_manager")
    ),
    db: Session = Depends(get_db),
):
    if body.stage not in STAGES:
        raise HTTPException(status_code=422, detail="Unknown stage")

    proj = db.get(Project, project_id)
    if not proj or proj.studio_id != ctx.studio_id:
        raise HTTPException(status_code=404, detail="Project not found in this studio")

    proj.stage = body.stage
    db.commit()
    db.refresh(proj)
    return for_role(serialize(db, proj),ctx.role)

@router.patch("/{project_id}/details")
def save_details(
    project_id: int,
    body: DetailsIn,
    ctx: StudioContext = Depends(
        require_roles("owner", "producer", "client_manager")
    ),
    db: Session = Depends(get_db),
):
    proj = db.get(Project, project_id)
    if not proj or proj.studio_id != ctx.studio_id:
        raise HTTPException(status_code=404, detail="Project not found in this studio")

    proj.inquiry_details = body.inquiry_details.strip() or None
    proj.scope_of_work = body.scope_of_work.strip() or None
    db.commit()
    db.refresh(proj)
    return for_role(serialize(db, proj), ctx.role)

@router.patch("/{project_id}/quote")
def save_quote(project_id: int, body: QuoteIn, ctx: StudioContext = Depends(require_roles("owner", "client_manager")),
               db: Session = Depends(get_db)):
    proj = db.get(Project, project_id)
    if not proj or proj.studio_id != ctx.studio_id:
        raise HTTPException(404, "Project not found in this studio")
    if proj.stage not in ("inquiry", "scope", "quote"):
        raise HTTPException(409, "The price is locked after the quote stage")
    if not 0 < body.price_cents <= 2_000_000:
        raise HTTPException(422, "Enter a valid price")
    proj.price_cents = body.price_cents
    proj.deposit_cents = body.price_cents // 2
    db.commit()
    return serialize(db, proj)