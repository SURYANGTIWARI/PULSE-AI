from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.model_run import ModelRun
from app.schemas.model import ModelRunResponse, RetrainResponse
from app.ml.train import train_pulse_pipeline
from app.api.v1.calibration import ensure_default_model_run

router = APIRouter(prefix="/models", tags=["Machine Learning Models"])

@router.get("/latest", response_model=ModelRunResponse)
def get_latest_model_run(db: Session = Depends(get_db)):
    return ensure_default_model_run(db)

@router.post("/retrain", response_model=RetrainResponse)
def trigger_retrain(background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    try:
        # Train synchronously or in background
        result = train_pulse_pipeline(n_splits=5, purge_gap=6)
        latest_run = db.query(ModelRun).filter(ModelRun.status == "ACTIVE").first()
        return RetrainResponse(
            status="SUCCESS",
            message=f"Model ensemble retrained successfully. OOS Accuracy: {result['oos_accuracy']}%, Brier Score: {result['brier_score']}",
            model_run=latest_run
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Model training failed: {str(e)}")
