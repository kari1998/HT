from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.tenant import StudioContext, require_roles
from app.models.studio import Studio
from app.routers.clients import clean_number

router = APIRouter(prefix="/api/studios/{studio_id}/settings")

class SettingsIn(BaseModel):
    whatsapp_number: str = Field(max_length=30)

@router.get("")
def get_settings(
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    studio = db.get(Studio, ctx.studio_id)
    return {"whatsapp_number": studio.whatsapp_number}

@router.patch("")
def update_settings(
    body: SettingsIn,
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    number = clean_number(body.whatsapp_number)
    if body.whatsapp_number.strip() and not 9 <= len(number) <= 16:
        raise HTTPException(status_code=422, detail="Enter a valid WhatsApp number")

    studio = db.get(Studio, ctx.studio_id)
    studio.whatsapp_number = number or None
    db.commit()
    return {"whatsapp_number": studio.whatsapp_number}