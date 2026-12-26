import os
import re
import secrets

from clerk_backend_api import Clerk
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import require_auth
from app.core.database import get_db
from app.models.studio import Membership, Studio, User
from app.routers.team import claim_invitations

router = APIRouter(prefix="/api")

class StudioIn(BaseModel):
    name: str

def get_or_create_user(claims: dict, db: Session) -> User:
    clerk_id = claims["sub"]
    user = db.scalar(select(User).where(User.clerk_id == clerk_id))
    if user:
        return user
    with Clerk(bearer_auth=os.environ["CLERK_SECRET_KEY"]) as clerk:
        info = clerk.users.get(user_id=clerk_id)
    email = info.email_addresses[0].email_address
    user = User(clerk_id=clerk_id, email=email)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@router.get("/me")
def me(claims: dict = Depends(require_auth), db: Session = Depends(get_db)):
    user = get_or_create_user(claims, db)
    claim_invitations(user, db)
    rows = db.execute(
        select(Studio, Membership.role)
        .join(Membership, Membership.studio_id == Studio.id)
        .where(Membership.user_id == user.id)
    ).all()
    return {
        "email": user.email,
        "studios": [{"id": s.id, "name": s.name, "role": r} for s, r in rows],
    }

@router.post("/studios")
def create_studio(
    body: StudioIn,
    claims: dict = Depends(require_auth),
    db: Session = Depends(get_db),
):
    user = get_or_create_user(claims, db)
    base = re.sub(r"[^a-z0-9]+", "-", body.name.lower()).strip("-") or "studio"
    studio = Studio(name=body.name, slug=f"{base}-{secrets.token_hex(3)}")
    db.add(studio)
    db.flush()
    db.add(Membership(studio_id=studio.id, user_id=user.id, role="owner"))
    db.commit()
    return {"id": studio.id, "name": studio.name, "role": "owner"}