import os

from clerk_backend_api import Clerk
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.tenant import StudioContext, require_roles
from app.models.studio import Invitation, Membership, User
from app.core.mailer import send_added_email
from app.models.studio import Studio

router = APIRouter(prefix="/api/studios/{studio_id}/team")

TEAM_ROLES = ("producer", "editor", "client_manager", "finance")

class InviteIn(BaseModel):
    email: str = Field(min_length=3, max_length=120)
    role: str

class RoleIn(BaseModel):
    role: str

def check_role(role: str)-> None:
    if role not in TEAM_ROLES:
        raise HTTPException(status_code=422, detail="Unknown role")

def email_is_verified(clerk_id: str, email: str) -> bool:
    with Clerk(bearer_auth=os.environ["CLERK_SECRET_KEY"]) as clerk:
        info = clerk.users.get(user_id=clerk_id)
    for address in info.email_addresses:
        if address.email_address.lower() == email.lower() and address.verification:
            status = address.verification.status
            return str(getattr(status, "value", status)) == "verified"
        return False

def claim_invitations(user: User, db: Session) -> None:
    if not user.email:
        return
    invites = db.scalars(
        select(Invitation).where(Invitation.email == user.email.lower())
    ).all()
    if not invites or not email_is_verified(user.clerk_id, user.email):
        return
    for invite in invites:
        member = db.scalar(
            select(Membership).where(
                Membership.studio_id == invite.studio_id, Membership.user_id == user.id
            )
        )
        if member is None:
            db.add(Membership(studio_id=invite.studio_id, user_id=user.id, role=invite.role))
        db.delete(invite)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()

def get_member(db: Session, studio_id: int, member_id: int) -> Membership:
    member = db.get(Membership, member_id)
    if not member or member.studio_id != studio_id:
        raise HTTPException(status_code=404, detail="Team member not found")
    if member.role == "owner":
        raise HTTPException(status_code=403, detail="The owner cannot be changed")
    return member

@router.get("")
def list_team(
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    members = db.execute(
        select(Membership.id, User.email, Membership.role)
        .join(User, User.id == Membership.user_id)
        .where(Membership.studio_id == ctx.studio_id)
        .order_by(Membership.id)
    ).all()
    invites = db.scalars(
        select(Invitation)
        .where(Invitation.studio_id == ctx.studio_id)
        .order_by(Invitation.id)
    ).all()
    return {
        "members": [{"id": i, "email": e, "role": r} for i, e, r in members],
        "invites": [{"id": v.id, "email": v.email, "role": v.role} for v in invites],
    }

def find_or_create_account(email:str):
    try:
        with Clerk(bearer_auth=os.environ["CLERK_SECRET_KEY"]) as clerk:
            found = clerk.users.list(request={"email_address": [email]})
            if found:
                return found[0], False
            account = clerk.users.create(
                email_address=[email], skip_password_requirement=True
            )
            return account, True
    except Exception as e:
        print("Clerk error:", e)
        raise HTTPException(502, f"Clerk could not add them: {str(e)[:200]}")

@router.post("")
def invite(
    body: InviteIn,
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    check_role(body.role)
    email = body.email.strip().lower()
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
            Membership.studio_id == ctx.studio_id, Membership.user_id == user.id
        )
    )
    if member:
        raise HTTPException(409, "That person is already on the team")
    db.add(Membership(studio_id=ctx.studio_id, user_id=user.id, role=body.role))

    for old in db.scalars(
        select(Invitation).where(
            Invitation.studio_id == ctx.studio_id, Invitation.email == email
        )
    ).all():
        db.delete(old)
    db.commit()
    print(f"Member added: user {user.id}, studio {ctx.studio_id}, role {body.role}")
    send_added_email(email, db.get(Studio, ctx.studio_id).name, body.role)
    return {"ok": True}

@router.patch("/members/{member_id}")
def change_role(
    member_id: int,
    body: RoleIn,
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    check_role(body.role)
    get_member(db, ctx.studio_id, member_id).role = body.role
    db.commit()
    return {"ok": True}

@router.delete("/members/{member_id}")
def remove_member(
    member_id: int,
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    check_role(body.role)
    get_member(db, ctx.studio_id, member_id).role = body.role
    db.commit()
    return {"ok": True}

@router.delete("/members/{member_id}")
def remove_member(
    member_id: int,
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    db.delete(get_member(db, ctx.studio_id, member_id))
    db.commit()
    return {"ok": True}

@router.delete("/invites/{invite_id}")
def cancel_invite(
    invite_id: int,
    ctx: StudioContext = Depends(require_roles("owner")),
    db: Session = Depends(get_db),
):
    row = db.get(Invitation, invite_id)
    if not row or row.studio_id != ctx.studio_id:
        raise HTTPException(status_code=404, detail="Invitation not found")
    db.delete(row)
    db.commit()
    return {"ok": True}