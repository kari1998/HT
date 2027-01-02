import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import admin, analytics, clients, packages, payments, portfolio, project, project_files, review, studios, studio_settings, team

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("FRONTEND_ORIGINS", "http://localhost:3000").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(studios.router)
app.include_router(packages.router)
app.include_router(clients.router)
app.include_router(project.router)
app.include_router(payments.router)
app.include_router(portfolio.router)
app.include_router(portfolio.public_router)
app.include_router(studio_settings.router)
app.include_router(team.router)
app.include_router(project_files.router)
app.include_router(review.router)
app.include_router(review.public_router)
app.include_router(analytics.router)
app.include_router(admin.router)

@app.get("/")
def home():
    return {"message": "HT is running"}
