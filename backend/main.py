from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.config import load_config

app = FastAPI(title="Dify Document Pipeline")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup():
    load_config()

@app.get("/api/health")
async def health():
    return {"status": "ok"}
