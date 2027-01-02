import os
import re
import secrets

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import require_auth
from app.core.database import get_db
from app.core.mailer import send_added_email
from app.models.studio import Membership, Studio, User
from app.routers.studios import get_or_create_user
from app.routers.team import email_is_verified, find_or_create_account

router = APIRouter(prefix="/api/admin")


class OwnerIn(BaseModel):
    owner_email: str = Field(min_length=3, max_length=120)


class AdminStudioIn(OwnerIn):
    name: str = Field(min_length=1, max_length=120)


def require_admin(claims: dict = Depends(require_auth), db: Session = Depends(get_db)) -> User:
    """Platform admins are listed by email in ADMIN_EMAILS in backend/.env."""
    user = get_or_create_user(claims, db)
    admins = [e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()]
    email = (user.email or "").lower()
    listed = email in admins
    verified = listed and email_is_verified(user.clerk_id, email)
    if not verified:
        print(f"ADMIN CHECK signed in as {email!r}; ADMIN_EMAILS is {admins}; listed: {listed}")
        if listed:
            print("ADMIN CHECK failed because Clerk does not show this email as verified")
        raise HTTPException(403, "Platform admin only")
    return user


def add_owner(db: Session, studio: Studio, raw_email: str) -> str:
    email = raw_email.strip().lower()
    if "@" not in email:
        raise HTTPException(422, "Enter a valid email")
    account, is_new = find_or_create_account(email)
    if not is_new and not email_is_verified(account.id, email):
        raise HTTPException(409, "That account's email is not verified")

    user = db.scalar(select(User).where(User.clerk_id == account.id))
    if user is None:
        user = User(clerk_id=account.id, email=email)
        db.add(user)
        db.flush()

    member = db.scalar(
        select(Membership).where(
            Membership.studio_id == studio.id, Membership.user_id == user.id
        )
    )
    if member:
        member.role = "owner"
    else:
        db.add(Membership(studio_id=studio.id, user_id=user.id, role="owner"))
    return email


@router.get("/studios")
def list_studios(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    studios = db.scalars(select(Studio).order_by(Studio.id)).all()
    owners = db.execute(
        select(Membership.studio_id, User.email)
        .join(User, User.id == Membership.user_id)
        .where(Membership.role == "owner")
    ).all()
    return [
        {"id": s.id, "name": s.name, "owners": [e for sid, e in owners if sid == s.id]}
        for s in studios
    ]


@router.post("/studios")
def create_studio(
    body: AdminStudioIn,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    name = body.name.strip()
    if not name:
        raise HTTPException(422, "Enter a studio name")
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:60] or "studio"
    studio = Studio(name=name, slug=f"{base}-{secrets.token_hex(3)}")
    db.add(studio)
    db.flush()
    email = add_owner(db, studio, body.owner_email)
    db.commit()
    return {"emailed": send_added_email(email, name, "owner")}


@router.post("/studios/{studio_id}/owners")
def assign_owner(
    studio_id: int,
    body: OwnerIn,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    studio = db.get(Studio, studio_id)
    if not studio:
        raise HTTPException(404, "Studio not found")
    email = add_owner(db, studio, body.owner_email)
    db.commit()
    return {"emailed": send_added_email(email, studio.name, "owner")}

