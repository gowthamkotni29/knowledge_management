from fastapi import APIRouter,Depends,HTTPException,WebSocket
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordBearer
from fastapi.responses import JSONResponse
from .schemas import SignUpRequest,LoginRequest
from .database import get_db
from .models import User
from .helper import create_hashed_password,verify_password,decode_access_token,create_access_token
import logfire

oauth_scheme = OAuth2PasswordBearer(tokenUrl="/login")

auth_router = APIRouter(prefix="/auth",tags=["Authentication"])

@auth_router.post("/signup")
def sign_up_user(
    request: SignUpRequest,
    db: Session = Depends(get_db)
):
    
    logfire.info("Sign Up : Creating User Request Received.")

    existing_user = (
        db.query(User)
        .filter(User.username == request.username)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Username already exists."
        )

    user = User(
        username=request.username,
        email=request.email,
        password=create_hashed_password(request.password)
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return JSONResponse(status_code=201,content="User Registered Successfully!!")
@auth_router.post("/login")
def authenticate_user(
    request: LoginRequest,
    db: Session = Depends(get_db)
):
    try:
        email = request.email

        existing_user = db.query(User).filter(User.email == email).first()

        if not existing_user:
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password"
            )

        if not verify_password(
            user_password=request.password,
            stored_password=existing_user.password
        ):
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password"
            )

        data = {
            "sub": existing_user.username,
            "email": existing_user.email,
        }

        token = create_access_token(data=data,secret_key="ThisIsASecretKey")

        return {
            "access_token": token,
            "token_type": "Bearer"
        }

    except Exception as e:
        raise e
    

def get_role_of_user(
        token  = Depends(oauth_scheme),
        db: Session = Depends(get_db)
):
    
    try :
        decoded_details = decode_access_token(
            token=token,
            secret_key="ThisIsASecretKey"
        )

        user = db.query(User).filter(User.username == decoded_details["sub"]).first()

        return user.role
    
    except Exception as e:
        raise e

def get_current_user(
        token  = Depends(oauth_scheme),
        db: Session = Depends(get_db)
):
    try:
        decoded_details = decode_access_token(
            token=token,
            secret_key="ThisIsASecretKey"
        )

        user = db.query(User).filter(User.username == decoded_details["sub"]).first()

        return {
            "user_id": user.user_id,
            "sub": user.username,
            "email": user.email,
            "role": user.role
        }
    except Exception as e:
        raise e
    
@auth_router.get("/me")
def get_me(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Returns fresh user data from database (not from JWT)."""
    user = db.query(User).filter(User.user_id == current_user["user_id"]).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    return {
        "user_id": user.user_id,
        "username": user.username,
        "email": user.email,
        "role": user.role,
    }


async def get_current_user_ws(websocket: WebSocket,db: Session = Depends(get_db)):
    print("=" * 50)
    print("WebSocket URL:", websocket.url)
    print("Query Params:", websocket.query_params)
    print("Headers:", dict(websocket.headers))

    token = websocket.query_params.get("token")

    print("Extracted Token:", token)

    if not token:
        raise Exception("Token missing")

    decoded_details = decode_access_token(token,secret_key="ThisIsASecretKey")   # your existing verification
    user = db.query(User).filter(User.username == decoded_details["sub"]).first()

    return {
            "user_id": user.user_id,
            "sub": user.username,
            "email": user.email,
            "role": user.role
        }
