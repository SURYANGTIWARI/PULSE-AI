import uuid
from sqlalchemy import Column, String, Float, Integer, DateTime, JSON
from datetime import datetime
from app.core.database import Base

class ModelRun(Base):
    __tablename__ = "model_runs"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    model_name = Column(String, default="pulse_ensemble_v1")
    trained_at = Column(DateTime, default=datetime.utcnow)
    
    # Genuine Out-of-sample metrics
    oos_accuracy = Column(Float)              # e.g., 54.8% (honest out-of-sample directional accuracy)
    brier_score = Column(Float)               # Lower is better calibrated (0.0 to 1.0)
    baseline_lr_accuracy = Column(Float)      # Baseline Logistic Regression accuracy
    xgb_accuracy = Column(Float)              # XGBoost accuracy
    lgbm_accuracy = Column(Float)             # LightGBM accuracy
    
    # Detailed metrics
    precision_recall = Column(JSON)           # Per-class precision, recall, f1 for DOWN, NEUTRAL, UP
    confusion_matrix = Column(JSON)           # 3x3 array [[tn, fp...], ...]
    fold_scores = Column(JSON)                # Array of scores across walk-forward folds
    feature_importances = Column(JSON)        # Dict or list of {feature, importance}
    
    train_sample_count = Column(Integer)
    val_sample_count = Column(Integer)
    status = Column(String, default="ACTIVE") # ACTIVE | ARCHIVED
    notes = Column(String, nullable=True)
