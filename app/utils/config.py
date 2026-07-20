import os
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_groq import ChatGroq
from langchain_huggingface import HuggingFaceEmbeddings
from qdrant_client import QdrantClient
from langchain_qdrant import QdrantVectorStore
from dotenv import load_dotenv
from qdrant_client.models import Distance, VectorParams




load_dotenv(".env")

splitter = RecursiveCharacterTextSplitter(
    chunk_size = int(os.getenv("CHUNK_SIZE")),
    chunk_overlap =int(os.getenv("CHUNK_OVERLAP")),
    separators=["\n\n","\n","."," ",""]
)

llm = ChatGroq(
    model=os.getenv("GROQ_MODEL_NAME"),
    api_key=os.getenv("GROQ_API_KEY"),
    temperature=0.3
)

embedding_model = HuggingFaceEmbeddings(
    model_name="Qwen/Qwen3-Embedding-0.6B",
    model_kwargs={
        "device": "cpu"    
    },
    encode_kwargs={
        "normalize_embeddings": True
    }
)

qdrant_client = QdrantClient(
    url=os.getenv("QDRANT_ENDPOINT"),
    api_key=os.getenv("QDRANT_API_KEY")
)

collection_name = os.getenv("QDRANT_COLLECTION_NAME")

if not qdrant_client.collection_exists(collection_name):
    qdrant_client.create_collection(
        collection_name=collection_name,
        vectors_config=VectorParams(
            size=1024,
            distance=Distance.COSINE
        )
    )

vector_store = QdrantVectorStore(
    client=qdrant_client,
    embedding=embedding_model,
    collection_name=os.getenv("QDRANT_COLLECTION_NAME")
)