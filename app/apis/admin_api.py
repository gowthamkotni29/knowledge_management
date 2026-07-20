from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from fastapi.responses import JSONResponse

from app.security.schemas import RoleRequestCreate, UpdateRoleRequest
from app.security.database import get_db
from app.security.models import User, RoleRequest
from app.security.auth_router import get_current_user,get_role_of_user

admin_router = APIRouter(prefix="/admin", tags=["Admin API"])


def require_admin(current_user: dict):
    """Helper to enforce admin-only access."""
    if current_user["role"] != "ADMIN":
        raise HTTPException(
            status_code=403,
            detail="You do not have Admin Rights. Please contact the Administrator."
        )


# ─────────────────────────────────────────────
# GET /admin/users
# ─────────────────────────────────────────────
@admin_router.get("/users")
def get_all_users(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    require_admin(current_user)

    users = db.query(User).order_by(User.user_id.asc()).all()

    data = [
        {
            "user_id": user.user_id,
            "username": user.username,
            "email": user.email,
            "role": user.role,
        }
        for user in users
    ]

    return {
        "users": data,
        "total": len(data),
    }


# ─────────────────────────────────────────────
# PUT /admin/users/{user_id}/role
# ─────────────────────────────────────────────
@admin_router.put("/users/{user_id}/role")
def update_user_role(
    user_id: int,
    request: UpdateRoleRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_admin(current_user)

    # Prevent admin from modifying their own role
    if current_user["user_id"] == user_id:
        raise HTTPException(
            status_code=400,
            detail="You cannot modify your own role."
        )

    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    allowed_roles = {"ADMIN", "USER"}
    if request.role not in allowed_roles:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid role. Allowed roles: {', '.join(allowed_roles)}"
        )

    old_role = user.role
    user.role = request.role

    # If demoting a user, also mark their pending requests as rejected
    if old_role == "ADMIN" and request.role == "USER":
        pending_requests = db.query(RoleRequest).filter(
            RoleRequest.user_id == user_id,
            RoleRequest.status == "pending"
        ).all()
        for r in pending_requests:
            r.status = "rejected"

    db.commit()

    return JSONResponse(
        status_code=200,
        content={
            "message": "User role updated successfully.",
            "user_id": user_id,
            "old_role": old_role,
            "new_role": request.role,
        }
    )


# ─────────────────────────────────────────────
# POST /admin/request-admin-access
# ─────────────────────────────────────────────
@admin_router.post("/request-admin-access")
def request_admin_access(
    request: RoleRequestCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
    role = Depends(get_role_of_user)
):
    # Already an admin — no need to request
    if role == "ADMIN":
        raise HTTPException(
            status_code=400,
            detail="You are already an Admin."
        )

    existing_pending = db.query(RoleRequest).filter(
        RoleRequest.user_id == current_user["user_id"],
        RoleRequest.status == "pending"
    ).first()

    if existing_pending:
        raise HTTPException(
            status_code=400,
            detail="You already have a pending admin access request."
        )

    role_request = RoleRequest(
        user_id=current_user["user_id"],
        username=current_user["sub"],
        email=current_user["email"],
        current_role=current_user["role"],
        reason=request.reason,
        status="pending",
    )

    db.add(role_request)
    db.commit()
    db.refresh(role_request)

    return JSONResponse(
        status_code=201,
        content={
            "message": "Admin access request submitted successfully.",
            "request_id": role_request.request_id,
        }
    )


# ─────────────────────────────────────────────
# GET /admin/role-requests
# ─────────────────────────────────────────────
@admin_router.get("/role-requests")
def get_role_requests(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    require_admin(current_user)

    requests = (
        db.query(RoleRequest)
        .order_by(RoleRequest.requested_at.desc())
        .all()
    )

    data = [
        {
            "request_id": r.request_id,
            "user_id": r.user_id,
            "username": r.username,
            "email": r.email,
            "current_role": r.current_role,
            "reason": r.reason,
            "requested_at": r.requested_at.isoformat() if r.requested_at else None,
            "status": r.status,
        }
        for r in requests
    ]

    return {
        "requests": data,
        "total": len(data),
        "pending_count": sum(1 for r in data if r["status"] == "pending"),
    }


# ─────────────────────────────────────────────
# POST /admin/approve-role/{request_id}
# ─────────────────────────────────────────────
@admin_router.post("/approve-role/{request_id}")
def approve_role_request(
    request_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    require_admin(current_user)

    role_request = db.query(RoleRequest).filter(
        RoleRequest.request_id == request_id,
        RoleRequest.status == "pending"
    ).first()

    if not role_request:
        raise HTTPException(
            status_code=404,
            detail="Pending role request not found."
        )

    user = db.query(User).filter(User.user_id == role_request.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Associated user not found.")

    user.role = "ADMIN"
    role_request.status = "approved"
    db.commit()

    return JSONResponse(
        status_code=200,
        content={
            "message": "Admin access approved successfully.",
            "request_id": request_id,
            "user_id": role_request.user_id,
            "username": role_request.username,
            "new_role": "ADMIN",
        }
    )


# ─────────────────────────────────────────────
# POST /admin/reject-role/{request_id}
# ─────────────────────────────────────────────
@admin_router.post("/reject-role/{request_id}")
def reject_role_request(
    request_id: int,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    require_admin(current_user)

    role_request = db.query(RoleRequest).filter(
        RoleRequest.request_id == request_id,
        RoleRequest.status == "pending"
    ).first()

    if not role_request:
        raise HTTPException(
            status_code=404,
            detail="Pending role request not found."
        )

    role_request.status = "rejected"
    db.commit()

    return JSONResponse(
        status_code=200,
        content={
            "message": "Admin access request rejected successfully.",
            "request_id": request_id,
            "user_id": role_request.user_id,
            "username": role_request.username,
        }
    )