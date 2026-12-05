from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from datetime import datetime

class ModelRunResponse(BaseModel):
    id: str
    model_name: str
    trained_at: datetime
    oos_accuracy: float
    brier_score: float
    baseline_lr_accuracy: float
    xgb_accuracy: float
    lgbm_accuracy: float
    precision_recall: Dict[str, Any]
    confusion_matrix: List[List[int]]
    fold_scores: List[Dict[str, Any]]
    feature_importances: List[Dict[str, Any]]
    train_sample_count: int
    val_sample_count: int
    status: str
    notes: Optional[str] = None

class RetrainResponse(BaseModel):
    status: str
    message: str
    model_run: Optional[ModelRunResponse] = None
