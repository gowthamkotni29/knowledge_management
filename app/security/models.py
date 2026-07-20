from sqlalchemy.orm import declarative_base
from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from datetime import UTC, datetime

Base = declarative_base()


class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, nullable=False)
    email = Column(String, unique=True, nullable=False)
    password = Column(String, nullable=False)
    role = Column(String, nullable=False, default="USER")


class Role(Base):
    __tablename__ = "roles"

    role_id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.user_id"))
    role = Column(String, nullable=False)


class Document(Base):
    __tablename__ = "files"

    file_id = Column(Integer, primary_key=True)
    file_name = Column(String, unique=True, nullable=False)
    file_path = Column(String, nullable=False)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    uploaded_at = Column(
        DateTime,
        default=lambda: datetime.now(UTC),
        nullable=False
    )


class RoleRequest(Base):
    __tablename__ = "role_requests"

    request_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    username = Column(String, nullable=False)
    email = Column(String, nullable=False)
    current_role = Column(String, nullable=False, default="USER")
    reason = Column(String, nullable=False)
    requested_at = Column(
        DateTime,
        default=lambda: datetime.now(UTC),
        nullable=False
    )
    status = Column(String, nullable=False, default="pending")