from fastapi import File,APIRouter,Depends,UploadFile,HTTPException
from fastapi.responses import JSONResponse
from fastapi.security import OAuth2PasswordBearer
from app.security.auth_router import get_current_user,get_role_of_user
oauth_scheme = OAuth2PasswordBearer(tokenUrl="/login")
import os,json
from langchain_community.document_loaders import PyPDFLoader,UnstructuredWordDocumentLoader,TextLoader
from app.utils import embedding_model,splitter,vector_store
from datetime import datetime
from app.security.database import get_db
from app.security.models import Document,User

upload_router = APIRouter(prefix="/upload",tags=["Upload API"])

@upload_router.post("/file")
async def process_pdf(
    file: UploadFile = File(...),
    current_user:dict = Depends(get_current_user),
    role : str = Depends(get_role_of_user),
    db = Depends(get_db)
):
    
    try :

        if role != "ADMIN":
            return JSONResponse(status_code=403,content="You do not have Admin Rights.Please contact Adminstrator")
        
        UPLOAD_DIR = os.getenv("UPLOAD_DIR")
        
        if not os.path.exists(UPLOAD_DIR):
            os.makedirs(UPLOAD_DIR,exist_ok=True)

        file_path = os.path.join(UPLOAD_DIR,file.filename)

        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)

        chunks = parse_document(file_path)

        JSON_DIR = "data/json_chunks"
        serializable_chunks = [
            {
                "page_content": chunk.page_content,
                "metadata": chunk.metadata,
            }
            for chunk in chunks
        ]

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        json_file_path = os.path.join(JSON_DIR, f"{file.filename}_{timestamp}.json")

        with open(json_file_path, "w", encoding="utf-8") as f:
            json.dump(serializable_chunks, f, indent=4, ensure_ascii=False)

        doc = Document(
            user_id = current_user["user_id"],
            file_name = file.filename,
            file_path = file_path
        )

        vector_store.add_documents(chunks)

        db.add(doc)
        db.commit()
        db.refresh(doc)

        return JSONResponse(status_code=200,content="Upload Successful")

    except Exception as e:
        raise e

def parse_document(path,user_id):
    try:
        if path.endswith(".pdf"):
            loader = PyPDFLoader(file_path=path)
            pages = loader.load()
            docs = splitter.split_documents(pages)
            for doc in docs:
                doc.metadata["user_id"] = user_id
            return docs
        
        elif path.endswith(".docx"):
            loader = UnstructuredWordDocumentLoader(file_path=path)
            pages = loader.load()
            docs = splitter.split_documents(pages)
            for doc in docs:
                doc.metadata["user_id"] = user_id
            return docs
        
        elif path.endswith(".txt"):
            loader = TextLoader(file_path=path)
            pages = loader.load()
            docs = splitter.split_documents(pages)
            for doc in docs:
                doc.metadata["user_id"] = user_id
            return docs
        
        
    except Exception as e:
        raise e

@upload_router.get("/documents")
def get_user_documents(
    current_user: dict = Depends(get_current_user),
    role: str = Depends(get_role_of_user),
    db= Depends(get_db)
):
    try:
        user_id = current_user["user_id"]

        files = (
            db.query(Document)
            .filter(Document.user_id == user_id)
            .all()
        )

        return {
            "documents": files
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
    

        

