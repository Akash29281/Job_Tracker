from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint

from db.connection import Base


class EmailAccount(Base):
    __tablename__ = "email_accounts"
    __table_args__ = (UniqueConstraint("user_id", name="uq_email_accounts_user_id"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    provider = Column(String(30), nullable=False, default="gmail")
    email = Column(String(255), nullable=False)
    encrypted_credentials = Column(Text, nullable=False)
    connected_at = Column(DateTime, default=datetime.utcnow, nullable=False)
