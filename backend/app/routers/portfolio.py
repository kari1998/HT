from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.tenant import StudioContext, require_roles, studio_context
from app.models.portfolio import PortfolioItem
from app.models.studio import Studio

router = APIRouter(prefix="/api/studios/{studio_id}/portfolio")
public_router = APIRouter(prefix="/api/public/studios")

def check_url(v: str) -> str:
    v = v.strip()
    if not v.lower().startswith(("http://", "https://")):
        raise ValueError("Media link must start with http:// or https://")
    return v

class ItemIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    category: str = Field(min_length=1, max_length=40)
    media_url: str = Field(min_length=1, max_length=2000)
    description: str | None = Field(default=None, max_length=2000)
    is_published: bool = True

    @field_validator("media_url")
    @classmethod
    def media_url_ok(cls, v: str) -> str:
        return check_url(v)

class ItemUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = Field(default=None, min_length=1, max_length=40)
    media_url: str | None = Field(default=None, min_length=1, max_length=2000)
    description: str | None = Field(default=None, max_length=2000)
    is_published: bool | None = None

    @field_validator("media_url")
    @classmethod
    def media_url_ok(cls, v: str | None) -> str | None:
        return  None if v is None else check_url(v)

def to_dict(p: PortfolioItem) -> dict:
    return {
        "id": p.id,
        "title": p.title,
        "category": p.category,
        "media_url": p.media_url,
        "description": p.description,
        "is_published": p.is_published,
    }

def get_item(db: Session, studio_id: int, item_id: int) -> PortfolioItem:
    item = db.scalar(
        select(PortfolioItem).where(
            PortfolioItem.id == item_id, PortfolioItem.studio_id == studio_id
        )
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Portfolio item not found")
    return item

@router.get("")
def list_items(
    ctx: StudioContext = Depends(studio_context),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(PortfolioItem)
        .where(PortfolioItem.studio_id == ctx.studio_id)
        .order_by(PortfolioItem.id.desc())
    ).all()
    return [to_dict(p) for p in rows]

@router.post("")
def create_item(
    body: ItemIn,
    ctx: StudioContext = Depends(require_roles("owner", "producer")),
    db: Session = Depends(get_db),
):
    item = PortfolioItem(
        studio_id=ctx.studio_id,
        title=body.title.strip(),
        category= body.category.strip(),
        media_url=body.media_url,
        description=body.description,
        is_published=body.is_published,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return to_dict(item)


@router.patch("/{item_id}")
def update_item(
    item_id: int,
    body: ItemUpdate,
    ctx: StudioContext = Depends(require_roles("owner", "producer")),
    db: Session = Depends(get_db),
):
    item = get_item(db, ctx.studio_id, item_id)
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return to_dict(item)

@router.delete("/{item_id}")
def delete_item(
    item_id: int,
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    item = get_item(db, ctx.studio_id, item_id)
    db.delete(item)
    db.commit()
    return {"deleted": item_id}

@public_router.get("/{slug}/portfolio")
def public_portfolio(slug: str, db: Session = Depends(get_db)):
    studio = db.scalar(select(Studio).where(Studio.slug == slug))
    if studio is None:
        raise HTTPException(status_code=404, detail="Studio not found")
    rows = db.scalars(
        select(PortfolioItem)
        .where(
            PortfolioItem.studio_id == studio.id,
            PortfolioItem.is_published.is_(True),
        )
        .order_by(PortfolioItem.id.desc())
    ).all()
    return {
        "studio": {"name": studio.name, "slug": studio.slug, "whatsapp_number": studio.whatsapp_number, },
        "items": [
            {
                "id": p.id,
                "title": p.title,
                "category": p.category,
                "media_url": p.media_url,
                "description": p.description,
            }
            for p in rows
        ],
    }
