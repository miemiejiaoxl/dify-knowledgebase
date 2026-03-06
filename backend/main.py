from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.config import load_config
from backend.mq.producer import close_connection as close_mq
from backend.routes.datasets import router as datasets_router
from backend.routes.documents import router as documents_router
from backend.routes.models import router as models_router
from backend.routes.upload import router as upload_router
from backend.routes.jobs import router as jobs_router

app = FastAPI(title="Dify Document Pipeline")
app.include_router(datasets_router)
app.include_router(documents_router)
app.include_router(models_router)
app.include_router(upload_router)
app.include_router(jobs_router)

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

@app.on_event("shutdown")
async def shutdown():
    close_mq()

@app.get("/api/health")
async def health():
    return {"status": "ok"}
