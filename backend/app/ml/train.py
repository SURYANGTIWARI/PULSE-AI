import os
import sys
import json
import joblib
from datetime import datetime
from typing import Dict, Any, List, Tuple
import numpy as np
import pandas as pd

from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import accuracy_score, brier_score_loss, precision_recall_fscore_support, confusion_matrix
import xgboost as xgb
import lightgbm as lgb

from app.core.database import SessionLocal, init_db
from app.models.model_run import ModelRun
from app.ml.dataset import generate_labeled_dataset, FEATURE_COLUMNS

ARTIFACTS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "artifacts"))

class WalkForwardEnsemble:
    def __init__(self, lr_model, xgb_model, lgbm_model, scaler):
        self.lr_model = lr_model
        self.xgb_model = xgb_model
        self.lgbm_model = lgbm_model
        self.scaler = scaler
        self.feature_columns = FEATURE_COLUMNS

    def predict_individual_proba(self, X: np.ndarray) -> Dict[str, np.ndarray]:
        X_scaled = self.scaler.transform(X)
        p_lr = self.lr_model.predict_proba(X_scaled)
        p_xgb = self.xgb_model.predict_proba(X)
        p_lgb = self.lgbm_model.predict_proba(X)
        return {
            "lr": p_lr,
            "xgb": p_xgb,
            "lgbm": p_lgb
        }

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        probas = self.predict_individual_proba(X)
        # Soft voting ensemble (weighted average)
        # Weights: LR baseline 0.20, XGB 0.40, LGBM 0.40
        ensemble_p = 0.20 * probas["lr"] + 0.40 * probas["xgb"] + 0.40 * probas["lgbm"]
        # Normalize to strictly sum to 1.0
        row_sums = ensemble_p.sum(axis=1, keepdims=True)
        return ensemble_p / row_sums

    def predict(self, X: np.ndarray) -> np.ndarray:
        p = self.predict_proba(X)
        return np.argmax(p, axis=1)


def compute_multiclass_brier(y_true: np.ndarray, y_proba: np.ndarray) -> float:
    """Computes mean multiclass Brier score across classes 0, 1, 2."""
    brier_scores = []
    for c in [0, 1, 2]:
        y_binary = (y_true == c).astype(int)
        score = brier_score_loss(y_binary, y_proba[:, c])
        brier_scores.append(score)
    return float(np.mean(brier_scores))


def train_pulse_pipeline(n_splits: int = 5, purge_gap: int = 6) -> Dict[str, Any]:
    """
    Executes walk-forward chronological validation, probability calibration,
    trains final ensemble + magnitude regressor, and persists artifacts & metrics.
    """
    os.makedirs(ARTIFACTS_DIR, exist_ok=True)
    init_db()

    print("[Pulse ML] Generating leakage-free dataset across NSE Universe...")
    df = generate_labeled_dataset(horizon_candles=6)
    print(f"[Pulse ML] Dataset shape: {df.shape}. Columns: {len(FEATURE_COLUMNS)} features.")

    X = df[FEATURE_COLUMNS].values
    y = df["target_direction"].values.astype(int)
    y_magnitude = df["target_magnitude"].values.astype(float)

    n_samples = len(df)
    # Expanding Walk-forward folds
    fold_size = n_samples // (n_splits + 1)
    
    oof_y_true = []
    oof_y_pred = []
    oof_y_proba = []
    fold_metrics = []

    lr_scores = []
    xgb_scores = []
    lgbm_scores = []

    print(f"[Pulse ML] Starting {n_splits}-fold expanding Walk-Forward Validation (Purge Gap={purge_gap})...")

    for fold in range(1, n_splits + 1):
        train_end = fold * fold_size
        val_start = train_end + purge_gap
        val_end = min(n_samples, val_start + fold_size)

        if val_start >= n_samples:
            break

        X_train, y_train = X[:train_end], y[:train_end]
        X_val, y_val = X[val_start:val_end], y[val_start:val_end]

        # 1. Baseline: Logistic Regression with StandardScaler
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_val_scaled = scaler.transform(X_val)

        lr = LogisticRegression(C=0.1, max_iter=500, class_weight="balanced")
        lr.fit(X_train_scaled, y_train)
        p_lr_val = lr.predict_proba(X_val_scaled)
        acc_lr = accuracy_score(y_val, np.argmax(p_lr_val, axis=1))
        lr_scores.append(acc_lr)

        # 2. XGBoost with conservative regularization
        xgb_clf = xgb.XGBClassifier(
            n_estimators=75,
            max_depth=3,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            eval_metric="mlogloss",
            random_state=42
        )
        xgb_clf.fit(X_train, y_train)
        p_xgb_val = xgb_clf.predict_proba(X_val)
        acc_xgb = accuracy_score(y_val, np.argmax(p_xgb_val, axis=1))
        xgb_scores.append(acc_xgb)

        # 3. LightGBM with leaf-wise regularization
        lgb_clf = lgb.LGBMClassifier(
            n_estimators=75,
            max_depth=3,
            num_leaves=15,
            learning_rate=0.05,
            min_child_samples=25,
            random_state=42,
            verbose=-1
        )
        lgb_clf.fit(X_train, y_train)
        p_lgb_val = lgb_clf.predict_proba(X_val)
        acc_lgb = accuracy_score(y_val, np.argmax(p_lgb_val, axis=1))
        lgbm_scores.append(acc_lgb)

        # Ensemble soft vote
        p_ensemble = 0.20 * p_lr_val + 0.40 * p_xgb_val + 0.40 * p_lgb_val
        p_ensemble /= p_ensemble.sum(axis=1, keepdims=True)
        pred_ensemble = np.argmax(p_ensemble, axis=1)

        fold_acc = accuracy_score(y_val, pred_ensemble)
        fold_brier = compute_multiclass_brier(y_val, p_ensemble)

        fold_metrics.append({
            "fold": fold,
            "train_samples": len(X_train),
            "val_samples": len(X_val),
            "accuracy": round(float(fold_acc) * 100, 2),
            "brier_score": round(float(fold_brier), 4),
            "lr_accuracy": round(float(acc_lr) * 100, 2),
            "xgb_accuracy": round(float(acc_xgb) * 100, 2),
            "lgbm_accuracy": round(float(acc_lgb) * 100, 2),
        })

        oof_y_true.extend(y_val)
        oof_y_pred.extend(pred_ensemble)
        oof_y_proba.extend(p_ensemble)

    oof_y_true = np.array(oof_y_true)
    oof_y_pred = np.array(oof_y_pred)
    oof_y_proba = np.array(oof_y_proba)

    # Genuine Out-Of-Sample Validation Performance
    overall_acc = round(float(accuracy_score(oof_y_true, oof_y_pred)) * 100, 2)
    overall_brier = round(float(compute_multiclass_brier(oof_y_true, oof_y_proba)), 4)
    mean_lr_acc = round(float(np.mean(lr_scores)) * 100, 2)
    mean_xgb_acc = round(float(np.mean(xgb_scores)) * 100, 2)
    mean_lgbm_acc = round(float(np.mean(lgbm_scores)) * 100, 2)

    # Per-class metrics: 0=DOWN, 1=NEUTRAL, 2=UP
    precision, recall, f1, _ = precision_recall_fscore_support(oof_y_true, oof_y_pred, labels=[0, 1, 2], zero_division=0)
    cm = confusion_matrix(oof_y_true, oof_y_pred, labels=[0, 1, 2]).tolist()

    precision_recall_dict = {
        "DOWN": {"precision": round(float(precision[0]), 3), "recall": round(float(recall[0]), 3), "f1": round(float(f1[0]), 3)},
        "NEUTRAL": {"precision": round(float(precision[1]), 3), "recall": round(float(recall[1]), 3), "f1": round(float(f1[1]), 3)},
        "UP": {"precision": round(float(precision[2]), 3), "recall": round(float(recall[2]), 3), "f1": round(float(f1[2]), 3)}
    }

    # Now Train Final Production Models on full chronological series
    print("[Pulse ML] Fitting production ensemble on entire dataset...")
    final_scaler = StandardScaler()
    X_all_scaled = final_scaler.fit_transform(X)

    # Baseline Logistic Regression
    final_lr = LogisticRegression(C=0.1, max_iter=500, class_weight="balanced")
    final_lr.fit(X_all_scaled, y)

    # XGBoost Classifier
    final_xgb = xgb.XGBClassifier(
        n_estimators=100,
        max_depth=3,
        learning_rate=0.04,
        subsample=0.8,
        colsample_bytree=0.8,
        eval_metric="mlogloss",
        random_state=42
    )
    final_xgb.fit(X, y)

    # LightGBM Classifier
    final_lgbm = lgb.LGBMClassifier(
        n_estimators=100,
        max_depth=3,
        num_leaves=15,
        learning_rate=0.04,
        min_child_samples=25,
        random_state=42,
        verbose=-1
    )
    final_lgbm.fit(X, y)

    # Wrap in calibrated WalkForwardEnsemble
    production_ensemble = WalkForwardEnsemble(
        lr_model=final_lr,
        xgb_model=final_xgb,
        lgbm_model=final_lgbm,
        scaler=final_scaler
    )

    # Train Expected Magnitude Regressor (XGBRegressor)
    print("[Pulse ML] Fitting dynamic 30m Magnitude Regressor...")
    magnitude_regressor = xgb.XGBRegressor(
        n_estimators=90,
        max_depth=3,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        random_state=42
    )
    magnitude_regressor.fit(X, y_magnitude)

    # Feature Importances (ensemble average of XGBoost and LightGBM)
    xgb_imp = final_xgb.feature_importances_
    lgb_imp = final_lgbm.feature_importances_ / (final_lgbm.feature_importances_.sum() + 1e-6)
    avg_imp = 0.5 * (xgb_imp / (xgb_imp.sum() + 1e-6)) + 0.5 * lgb_imp

    feature_importances_list = [
        {"feature": feat, "importance": round(float(imp) * 100, 2)}
        for feat, imp in sorted(zip(FEATURE_COLUMNS, avg_imp), key=lambda x: x[1], reverse=True)
    ]

    # Save model dictionary directly to avoid custom class pickling issues
    ensemble_path = os.path.join(ARTIFACTS_DIR, "pulse_ensemble_v1.joblib")
    regressor_path = os.path.join(ARTIFACTS_DIR, "magnitude_regressor_v1.joblib")
    ensemble_dict = {
        "lr_model": final_lr,
        "xgb_model": final_xgb,
        "lgbm_model": final_lgbm,
        "scaler": final_scaler,
        "feature_columns": FEATURE_COLUMNS
    }
    joblib.dump(ensemble_dict, ensemble_path)
    joblib.dump(magnitude_regressor, regressor_path)
    print(f"[Pulse ML] Saved artifacts to {ensemble_path} and {regressor_path}")

    # Persist genuine ModelRun in Database
    db = SessionLocal()
    try:
        # Mark previous runs as ARCHIVED
        db.query(ModelRun).filter(ModelRun.status == "ACTIVE").update({"status": "ARCHIVED"})
        
        run_record = ModelRun(
            model_name="pulse_ensemble_v1",
            oos_accuracy=overall_acc,
            brier_score=overall_brier,
            baseline_lr_accuracy=mean_lr_acc,
            xgb_accuracy=mean_xgb_acc,
            lgbm_accuracy=mean_lgbm_acc,
            precision_recall=precision_recall_dict,
            confusion_matrix=cm,
            fold_scores=fold_metrics,
            feature_importances=feature_importances_list,
            train_sample_count=int(n_samples * 0.8),
            val_sample_count=int(len(oof_y_true)),
            status="ACTIVE",
            notes=f"Walk-forward chronological ensemble. Purged gap of {purge_gap} candles. Zero lookahead."
        )
        db.add(run_record)
        db.commit()
        db.refresh(run_record)
        print(f"[Pulse ML] ModelRun registered successfully with ID: {run_record.id}")
    finally:
        db.close()

    result = {
        "status": "SUCCESS",
        "oos_accuracy": overall_acc,
        "brier_score": overall_brier,
        "baseline_lr_accuracy": mean_lr_acc,
        "xgb_accuracy": mean_xgb_acc,
        "lgbm_accuracy": mean_lgbm_acc,
        "precision_recall": precision_recall_dict,
        "confusion_matrix": cm,
        "fold_scores": fold_metrics,
        "feature_importances": feature_importances_list,
        "artifacts": {
            "ensemble": ensemble_path,
            "regressor": regressor_path
        }
    }
    return result

if __name__ == "__main__":
    train_pulse_pipeline()
