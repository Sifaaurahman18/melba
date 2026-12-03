from fastapi import APIRouter
from melba import __version__ as melba_version

from app.services.formulas import FORMULAS

router = APIRouter(prefix="/api", tags=["Platform"])


@router.get("/health")
def health() -> dict:
    return {"status": "ok", "engine": "MELBA", "melba_version": melba_version}


@router.get("/info")
def info() -> dict:
    return {
        "name": "MELBA",
        "full_name": "Mathematical Economics Learning-Based Algorithm",
        "version": melba_version,
        "regression_parameters": [
            "learning_rate",
            "epochs",
            "tolerance",
            "random_state",
            "l2_penalty",
            "huber_delta",
            "quadratic_terms",
        ],
        "regression_metrics": ["mae", "mse", "rmse", "r2"],
        "engines": ["Regression Engine", "Economic Mathematics Engine"],
        "source": "https://github.com/NezzyGremory/MELBA",
    }


@router.get("/formulas")
def formulas() -> list[dict]:
    return FORMULAS
