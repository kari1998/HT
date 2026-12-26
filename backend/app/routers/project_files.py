from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.tenant import StudioContext, require_roles, studio_context
from app.models.file import ProjectFile
from app.models.project import Project

router = APIRouter(prefix="/api/studios/{studio_id}/projects/{project_id}/files")

class FileIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    url: str = Field(min_length=1, max_length=2000)

def check_project(db: Session, studio_id: int, project_id: int) -> None:
    proj = db.get(Project, project_id)
    if not proj or proj.studio_id != studio_id:
        raise HTTPException(status_code=404, detail="Project not found in this studio")

def to_dict(f: ProjectFile) -> dict:
    return {"id": f.id, "name": f.name, "url": f.url}

@router.get("")
def list_files(
    project_id: int,
    ctx: StudioContext = Depends(studio_context),
    db: Session = Depends(get_db),
):
    check_project(db, ctx.studio_id, project_id)
    rows = db.scalars(
        select(ProjectFile)
        .where(
            ProjectFile.studio_id == ctx.studio_id,
            ProjectFile.project_id == project_id,
        )
        .order_by(ProjectFile.id)
    ).all()
    return [to_dict(f) for f in rows]

@router.post("")
def add_file(
    project_id: int,
    body: FileIn,
    ctx: StudioContext = Depends(
        require_roles("owner", "producer", "editor", "client_manager")
    ),
    db: Session = Depends(get_db),
):
    check_project(db, ctx.studio_id, project_id)
    name, url = body.name.strip(), body.url.strip()
    if not name or not url.lower().startswith(("http://", "https://")):
        raise HTTPException(
            status_code=422,
            detail="Enter a name and a link starting with http:// or https://",
        )
    row = ProjectFile(
        studio_id=ctx.studio_id,
        project_id=project_id,
        name=name,
        url=url,
        source="link",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return to_dict(row)

@router.delete("/{file_id}")
def delete_file(
    project_id: int,
    file_id: int,
    ctx: StudioContext = Depends(require_roles("owner", "producer")),
    db: Session = Depends(get_db),
):
    row = db.get(ProjectFile, file_id)
    if not row or row.studio_id != ctx.studio_id or row.project_id != project_id:
        raise HTTPException(status_code=404, detail="File not found")
    db.delete(row)
    db.commit()
    return {"deleted": file_id}