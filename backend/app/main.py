from __future__ import annotations

import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

from app.db import repo
from app.rag.retriever import rotator
from app.routers.admin import router as admin_router
from app.routers.arena import router as arena_router
from app.routers.lab import router as lab_router


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    repo.open_pool()
    try:
        yield
    finally:
        repo.close_pool()


app = FastAPI(
    title="LabX 3D API (KHTN 6-9 GDPT 2018)",
    version="1.2.0",
    description="Deterministic 3-Tier Chemistry Rule Engine + Hybrid RAG + psycopg_pool Supabase API",
    lifespan=lifespan,
)

raw_origins = (
    os.getenv("CORS_ORIGINS")
    or os.getenv("ALLOWED_ORIGINS")
    or "http://localhost:5173,http://127.0.0.1:5173,https://labx3d.vercel.app,https://localhost,capacitor://localhost,http://localhost"
)
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
# Hỗ trợ mọi preview/production *.vercel.app và Android/iOS Capacitor schemes
allowed_origin_regex = os.getenv(
    "CORS_ORIGIN_REGEX",
    r"^https://([a-zA-Z0-9-]+\.)*vercel\.app$|^https?://(localhost|127\.0\.0\.1)(:\d+)?$|^capacitor://localhost$",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=allowed_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(lab_router)
app.include_router(arena_router)
app.include_router(admin_router)


@app.get("/health")
def health_check() -> dict[str, object]:
    db_ok = repo.check_db_connected()
    return {
        "status": "ok",
        "service": "labx-3d-backend",
        "db_connected": db_ok,
        "serverless": os.getenv("VERCEL") == "1",
        "gemini_keys_loaded": rotator.key_count,
        "db": repo.get_status(),
    }
