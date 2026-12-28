import secrets
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.tenant import StudioContext, require_roles
from app.models.file import ProjectFile
from app.models.project import Project
from app.models.studio import Studio

router = APIRouter(prefix="/api/studios/{studio_id}/projects/{project_id}/review")
public_router = APIRouter(prefix="/api/public/review")

ROLES = ("owner", "producer", "client_manager")


class ReplyIn(BaseModel):
    decision: Literal["approved", "changes"]
    note: str = Field(default="", max_length=1000)


def team_project(db: Session, studio_id: int, project_id: int) -> Project:
    proj = db.get(Project, project_id)
    if not proj or proj.studio_id != studio_id:
        raise HTTPException(404, "Project not found in this studio")
    return proj


def client_project(db: Session, token: str) -> Project:
    proj = db.scalar(select(Project).where(Project.review_token == token))
    if not proj:
        raise HTTPException(404, "This review link is not valid")
    return proj


def team_view(proj: Project) -> dict:
    return {"token": proj.review_token, "status": proj.review_status, "note": proj.review_note}


@router.get("")
def get_review(
    project_id: int,
    ctx: StudioContext = Depends(require_roles(*ROLES)),
    db: Session = Depends(get_db),
):
    return team_view(team_project(db, ctx.studio_id, project_id))


@router.post("")
def create_link(
    project_id: int,
    ctx: StudioContext = Depends(require_roles(*ROLES)),
    db: Session = Depends(get_db),
):
    proj = team_project(db, ctx.studio_id, project_id)
    if not proj.review_token:
        proj.review_token = secrets.token_urlsafe(24)
        db.commit()
    return team_view(proj)


@public_router.get("/{token}")
def view(token: str, db: Session = Depends(get_db)):
    proj = client_project(db, token)
    files = db.scalars(
        select(ProjectFile)
        .where(ProjectFile.project_id == proj.id, ProjectFile.studio_id == proj.studio_id)
        .order_by(ProjectFile.id)
    ).all()
    return {
        "studio": db.get(Studio, proj.studio_id).name,
        "title": proj.title,
        "can_reply": proj.stage == "review" and proj.review_status != "approved",
        "status": proj.review_status,
        "files": [{"id": f.id, "name": f.name, "url": f.url} for f in files],
    }


@public_router.post("/{token}")
def reply(token: str, body: ReplyIn, db: Session = Depends(get_db)):
    proj = client_project(db, token)
    if proj.stage != "review" or proj.review_status == "approved":
        raise HTTPException(409, "This project is not open for review")
    note = body.note.strip()
    if body.decision == "changes" and not note:
        raise HTTPException(422, "Please describe the changes you need")
    proj.review_status = body.decision
    proj.review_note = note or None
    db.commit()
    return {"status": proj.review_status}