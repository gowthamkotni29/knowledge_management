from app.security.database import get_db
from app.security.models import User

def make_admin(username: str):
    db = next(get_db())
    
    try:
        user = db.query(User).filter(User.username == username).first()
        
        if not user:
            print(f"❌ User '{username}' not found.")
            return
        
        if user.role == "ADMIN":
            print(f"✅ User '{username}' is already an ADMIN.")
            return
        
        user.role = "ADMIN"
        db.commit()
        print(f"✅ User '{username}' has been promoted to ADMIN successfully!")
        print(f"   User ID  : {user.user_id}")
        print(f"   Username : {user.username}")
        print(f"   Email    : {user.email}")
        print(f"   Role     : {user.role}")
        
    except Exception as e:
        db.rollback()
        print(f"❌ Error: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    # ✏️ Replace with your username
    make_admin("Gowtham")