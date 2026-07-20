from pydantic import BaseModel
from typing import Optional, Literal


class SignUpRequest(BaseModel):
    username: str
    email: str
    password: str
    role: Optional[str] = "USER"


class LoginRequest(BaseModel):
    email: str
    password: str


class RoleRequestCreate(BaseModel):
    reason: str


class RoleRequestResponse(BaseModel):
    request_id: int
    user_id: int
    username: str
    email: str
    current_role: str
    reason: str
    requested_at: str
    status: Literal["pending", "approved", "rejected"]


class UpdateRoleRequest(BaseModel):
    role: str