"""Top-level API router."""
from fastapi import APIRouter

from app.api.v1.router import api_router

api = APIRouter()
api.include_router(api_router)
