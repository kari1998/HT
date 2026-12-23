from dataclasses import dataclass

from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import require_auth
from app.core.database import get_db
from app.models.studio import Membership, User

@dataclass
class StudioContext:
    user_id: int
    studio_id: int
    role: str

def studio_context(
    studio_id: int,
    claims: dict = Depends(require_auth),
    db: Session = Depends(get_db),
) -> StudioContext:
    row = db.execute(
        select(User.id, Membership.role)
        .join(Membership, Membership.user_id == User.id)
        .where(User.clerk_id == claims["sub"], Membership.studio_id == studio_id)
    ).first()
    if row is None:
        raise HTTPException(status_code=403, detail="Not a member of this studio")
    return StudioContext(user_id=row[0], studio_id=studio_id, role=row[1])

def require_roles(*roles: str):
    def chack(ctx: StudioContext = Depends(studio_context)) -> StudioContext:
        if ctx.role not in roles:
            raise HTTPException(status_code=403, detail="Your role cannot do this")
        return ctx

    return chack