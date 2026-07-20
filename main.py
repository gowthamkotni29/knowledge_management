from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.security.models import Base
from app.security.database import engine
from app.security.auth_router import auth_router
from app.apis.admin_api import admin_router
from app.apis.upload_api import upload_router
from app.apis.chat_api import chat_router

Base.metadata.create_all(bind =engine)

app = FastAPI(description="Knowledge Management Service")

app.include_router(auth_router)
app.include_router(upload_router)
app.include_router(admin_router)
app.include_router(chat_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        app="main:app",
        port=7000,
        reload=True
    )