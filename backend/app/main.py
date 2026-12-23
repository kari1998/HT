from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import clients, packages, payments, portfolio, project, studios

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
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

@app.get("/")
def home():
    return {"message": "HT is running"}
