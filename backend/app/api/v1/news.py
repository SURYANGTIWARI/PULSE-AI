from fastapi import APIRouter
from typing import List, Dict, Any
from app.services.news_service import news_service

router = APIRouter(prefix="/news", tags=["Financial News & Sentiment"])

@router.get("")
@router.get("/sentiment")
def get_news_sentiment():
    return news_service.get_news_sentiment()
