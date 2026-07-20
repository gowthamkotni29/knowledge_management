import jwt
from datetime import datetime,timedelta,UTC
import hashlib

def create_access_token(
        data:dict,
        secret_key:str,
        expiry : timedelta = timedelta(minutes=30)
        ):
    try:
        payload = data.copy()
        now = datetime.now(UTC)
        payload.update({
        "iat": now,
        "exp": now + expiry
        })
        token = jwt.encode(
            payload=payload,
            algorithm="HS256",
            key=secret_key
        )
        return token
    except Exception as e:
        raise e
    
def decode_access_token(
        token:str,
        secret_key:str
):
    try:

        return jwt.decode(
            jwt=token,
            key=secret_key,
            algorithms=["HS256"]
        )
    except Exception as e:
        raise e
    
def create_hashed_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()

def verify_password(user_password: str, stored_password: str) -> bool:
    hashed_password = hashlib.sha256(user_password.encode("utf-8")).hexdigest()
    return hashed_password == stored_password
        