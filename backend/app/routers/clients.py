from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.tenant import StudioContext, require_roles
from app.models.client import Client

router = APIRouter(prefix="/api/studios/{studio_id}/clients")

class ClientIn(BaseModel):
    full_name: str = Field(max_length=120)
    whatsapp_number: str = Field(max_length=30)
    email: str | None = Field(default=None, max_length=255)

def to_dict(c: Client) -> dict:
    return {
        "id": c.id,
        "full_name": c.full_name,
        "whatsapp_number": c.whatsapp_number,
        "email": c.email,
    }

def clean_number(raw: str) -> str:
    digits = "".join(ch for ch in raw if ch.isdigit())
    if not digits:
        return ""
    if raw.strip().startswith("+"):
        return "+" + digits
    if digits.startswith("00"):
        return "+" + digits[2:]
    if digits.startswith("0"):
        return "+254" + digits[1:]
    if len(digits) == 9 and digits[0] in "17":
        return "+254" + digits
    return "+" + digits

@router.get("")
def list_clients(
    ctx: StudioContext = Depends(
        require_roles("owner", "producer", "client_manager")
    ),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Client).where(Client.studio_id == ctx.studio_id).order_by(Client.id)
    ).all()
    return [to_dict(c) for c in rows]

@router.post("")
def create_client(
    body: ClientIn,
    ctx: StudioContext = Depends(require_roles("owner", "client_manager")),
    db: Session = Depends(get_db),
):
    name = body.full_name.strip()
    number = clean_number(body.whatsapp_number)
    if not name or not number:
        raise HTTPException(
            status_code=422, detail="Name and WhatsApp number are required"
        )

    existing = db.scalar(
        select(Client).where(
            Client.studio_id == ctx.studio_id,
            Client.whatsapp_number == number,
        )
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail="A client with this WhatsApp number already exists",
        )

    client = Client(
        studio_id=ctx.studio_id,
        full_name=name,
        whatsapp_number=number,
        email=(body.email or "").strip() or None,
    )
    db.add(client)
    db.commit()
    db.refresh(client)
    return to_dict(client)