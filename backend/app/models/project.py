from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(primary_key=True)
    studio_id: Mapped[int] = mapped_column(ForeignKey("studios.id"))
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"))
    package_id: Mapped[int] = mapped_column(ForeignKey("packages.id"))
    title: Mapped[str] = mapped_column(String(160))
    review_token: Mapped[str | None] = mapped_column(String(64), unique=True, index=True)
    review_status: Mapped[str | None] = mapped_column(String(20))
    review_note: Mapped[str | None] = mapped_column(String(1000))
    revisions_used: Mapped[int] = mapped_column(default=0, server_default="0")
    inquiry_details: Mapped[str | None] = mapped_column(Text)
    scope_of_work: Mapped[str | None] = mapped_column(Text)

    stage: Mapped[str] = mapped_column(String(20), default="inquiry")
    price_cents: Mapped[int | None]
    deposit_cents: Mapped[int | None]
    revision_limit: Mapped[int] = mapped_column(default=2)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    update_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )