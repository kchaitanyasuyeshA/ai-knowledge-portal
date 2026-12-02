from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.chat import router as chat_router
from app.api.tickets import router as tickets_router
from app.api.auth import router as auth_router
from app.api.admin import router as admin_router
from app.api.admin_employee_documents import router as admin_employee_documents_router
from app.api.admin_knowledge_resources import router as admin_knowledge_resources_router
from app.api.employee_documents import router as employee_documents_router
from app.middleware.request_id import RequestIDMiddleware
from app.api.notifications import router as notifications_router
from app.api.theme import router as theme_router
from app.api.company_policies import (
    admin_router as admin_company_policies_router,
    employee_router as employee_company_policies_router,
)


from app.api.employee_questions import router as employee_questions_router
from app.api.employee_questions import admin_router as admin_employee_questions_router

app = FastAPI(
    title="AI Knowledge and Support Portal",
    description="Internal company knowledge and employee support system",
    version="1.0.0",
)

app.add_middleware(RequestIDMiddleware)

app.include_router(auth_router)
app.include_router(tickets_router)
app.include_router(admin_router)
app.include_router(admin_employee_documents_router)
app.include_router(admin_knowledge_resources_router)
app.include_router(chat_router)
app.include_router(employee_documents_router)
app.include_router(employee_questions_router)
app.include_router(admin_employee_questions_router)
app.include_router(notifications_router)
app.include_router(admin_company_policies_router)
app.include_router(employee_company_policies_router)
app.include_router(theme_router)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "https://ai-knowledge-portal-frontend-production.up.railway.app",],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)


@app.get("/")
def root():
    return {
        "message": "AI Knowledge and Support Portal API",
        "status": "running",
    }


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "healthy",
        "service": "backend",
    }
