from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.config import settings
from app.database import init_db

app = FastAPI(
    title="Sistem Sertifikat Digital Ed25519 & 2D-DCT Watermarking",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    settings.ensure_storage_dirs()
    init_db()


app.include_router(router, prefix="/api")


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Ed25519 + 2D-DCT Certificate API"}