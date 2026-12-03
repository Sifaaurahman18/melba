from __future__ import annotations

import io
import json
import uuid

import numpy as np
import pandas as pd
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from melba import MELBA
from pydantic import BaseModel, Field

from app.schemas import StrictModel, PredictionRequest

router = APIRouter(prefix="/api/regression", tags=["Regression"])
MAX_CSV_BYTES = 5 * 1024 * 1024
MAX_ROWS = 10_000
MAX_COLUMNS = 30
_models: dict[str, tuple[MELBA, list[str]]] = {}


class RegressionConfig(StrictModel):
    learning_rate: float = Field(default=0.5, gt=0, le=1, allow_inf_nan=False)
    epochs: int = Field(default=1000, ge=1, le=10_000)
    tolerance: float = Field(default=1e-8, ge=0, allow_inf_nan=False)
    random_state: int = Field(default=42, ge=0)
    l2_penalty: float = Field(default=0.01, ge=0, allow_inf_nan=False)
    huber_delta: float = Field(default=1.345, gt=0, allow_inf_nan=False)
    quadratic_terms: bool = True


def _bad_request(message: str) -> HTTPException:
    return HTTPException(status_code=422, detail=message)


@router.post("/analyze")
async def analyze(
    file: UploadFile = File(...),
    x_columns: str = Form(...),
    y_column: str = Form(...),
    train_ratio: float = Form(default=0.8, gt=0.1, lt=0.95),
    learning_rate: float = Form(default=0.5, gt=0, le=1),
    epochs: int = Form(default=1000, ge=1, le=10_000),
    tolerance: float = Form(default=1e-8, ge=0),
    random_state: int = Form(default=42, ge=0),
    l2_penalty: float = Form(default=0.01, ge=0),
    huber_delta: float = Form(default=1.345, gt=0),
    quadratic_terms: bool = Form(default=True),
) -> dict:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise _bad_request("Unggah file berekstensi .csv.")
    content = await file.read(MAX_CSV_BYTES + 1)
    if len(content) > MAX_CSV_BYTES:
        raise HTTPException(status_code=413, detail="Ukuran CSV maksimal 5 MB.")
    if not content:
        raise _bad_request("File CSV kosong.")
    try:
        dataframe = pd.read_csv(io.BytesIO(content))
    except (
        UnicodeDecodeError,
        pd.errors.EmptyDataError,
        pd.errors.ParserError,
        ValueError,
    ) as exc:
        raise _bad_request(f"CSV tidak dapat dibaca: {exc}") from exc
    finally:
        await file.close()

    if dataframe.empty:
        raise _bad_request("CSV tidak memiliki baris data.")
    if len(dataframe) > MAX_ROWS or len(dataframe.columns) > MAX_COLUMNS:
        raise _bad_request(
            f"Batas CSV adalah {MAX_ROWS:,} baris dan {MAX_COLUMNS} kolom."
        )
    if dataframe.columns.has_duplicates:
        raise _bad_request("Nama kolom CSV harus unik.")
    if dataframe.isna().any().any():
        missing = dataframe.columns[dataframe.isna().any()].tolist()
        raise _bad_request(f"CSV berisi nilai kosong pada kolom: {', '.join(missing)}.")

    try:
        features = json.loads(x_columns)
    except json.JSONDecodeError as exc:
        raise _bad_request("Pilih satu atau beberapa kolom fitur yang valid.") from exc
    if (
        not isinstance(features, list)
        or not features
        or len(features) > 20
        or any(not isinstance(item, str) for item in features)
    ):
        raise _bad_request("Pilih antara 1 dan 20 kolom fitur.")
    if len(set(features)) != len(features):
        raise _bad_request("Kolom fitur tidak boleh berulang.")
    if y_column in features:
        raise _bad_request("Kolom target tidak boleh dipilih sebagai fitur.")
    unknown = [column for column in [*features, y_column] if column not in dataframe]
    if unknown:
        raise _bad_request(f"Kolom tidak ditemukan: {', '.join(unknown)}.")
    selected = dataframe[[*features, y_column]].copy()
    for column in selected.columns:
        try:
            selected[column] = pd.to_numeric(selected[column], errors="raise")
        except (ValueError, TypeError) as exc:
            raise _bad_request(f"Kolom '{column}' harus berisi angka.") from exc
    values = selected.to_numpy(dtype=float)
    if not np.isfinite(values).all():
        raise _bad_request("Kolom terpilih memiliki nilai NaN atau tak hingga.")

    sample_count = len(selected)
    training_count = int(sample_count * train_ratio)
    testing_count = sample_count - training_count
    if training_count < 2 or testing_count < 2:
        raise _bad_request(
            "Diperlukan minimal 4 baris agar data training dan testing masing-masing berisi 2 baris."
        )

    generator = np.random.default_rng(random_state)
    order = generator.permutation(sample_count)
    train_indices, test_indices = order[:training_count], order[training_count:]
    X = selected[features].to_numpy(dtype=float)
    y = selected[y_column].to_numpy(dtype=float)
    config = RegressionConfig(
        learning_rate=learning_rate,
        epochs=epochs,
        tolerance=tolerance,
        random_state=random_state,
        l2_penalty=l2_penalty,
        huber_delta=huber_delta,
        quadratic_terms=quadratic_terms,
    )
    model = MELBA(**config.model_dump())
    try:
        model.fit(X[train_indices], y[train_indices])
        predicted = model.predict(X[test_indices])
        metrics = model.evaluate(X[test_indices], y[test_indices])
    except (ValueError, RuntimeError, ArithmeticError, OverflowError) as exc:
        raise _bad_request(f"Model MELBA gagal dilatih: {exc}") from exc

    model_id = str(uuid.uuid4())
    _models[model_id] = (model, features)
    sample_limit = min(testing_count, 250)
    predictions = [
        {
            "row": int(test_indices[index]),
            "actual": float(y[test_indices[index]]),
            "predicted": float(predicted[index]),
            "residual": float(y[test_indices[index]] - predicted[index]),
        }
        for index in range(sample_limit)
    ]
    history = model.loss_history_
    history_step = max(1, len(history) // 100)
    return {
        "model_id": model_id,
        "dataset": {
            "filename": file.filename,
            "rows": sample_count,
            "columns": list(dataframe.columns),
            "feature_columns": features,
            "target_column": y_column,
            "training_rows": training_count,
            "testing_rows": testing_count,
            "missing_values": 0,
        },
        "parameters": config.model_dump(),
        "metrics": {key: float(value) for key, value in metrics.items()},
        "predictions": predictions,
        "training_progress": {
            "loss": [float(value) for value in history[::history_step]],
            "iterations": model.n_iter_,
            "converged": model.converged_,
        },
        "note": "Evaluasi dihitung pada data pengujian yang tidak digunakan untuk melatih model.",
    }


@router.post("/predict")
def predict(request: PredictionRequest) -> dict:
    stored = _models.get(request.model_id)
    if stored is None:
        raise HTTPException(
            status_code=404,
            detail="Model tidak ditemukan atau server telah dimulai ulang. Latih model kembali.",
        )
    model, feature_columns = stored
    if any(len(row) != len(feature_columns) for row in request.rows):
        raise _bad_request(
            f"Setiap baris prediksi harus memiliki {len(feature_columns)} nilai fitur."
        )
    try:
        result = model.predict(np.asarray(request.rows, dtype=float))
    except (ValueError, RuntimeError) as exc:
        raise _bad_request(f"Prediksi gagal: {exc}") from exc
    return {
        "model_id": request.model_id,
        "feature_columns": feature_columns,
        "predictions": [float(value) for value in result],
    }
