from __future__ import annotations

import csv
import io
import json
import math
import tempfile
from pathlib import Path
from typing import Literal

import numpy as np
import pandas as pd
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import PlainTextResponse
from melba import MELBA, __version__ as melba_version
from melba.datasets import load_business_sales
from melba.model_selection import cross_validate, train_test_split
from pydantic import Field

from app.schemas import PredictionRequest, StrictModel

router = APIRouter(prefix="/api/regression", tags=["Regression"])
MAX_CSV_BYTES = 5 * 1024 * 1024
MAX_ROWS = 10_000
MAX_COLUMNS = 30
MAX_MODEL_BYTES = 2_000_000
CROSS_VALIDATION_FOLDS = 5
HISTORY_POINTS = 100


def _bad_request(message: str) -> HTTPException:
    return HTTPException(status_code=422, detail=message)


def _split_counts(sample_count: int, train_ratio: float) -> tuple[int, int]:
    """Training and testing row counts, matching melba.model_selection.train_test_split."""
    testing = math.ceil((1 - train_ratio) * sample_count)
    return sample_count - testing, testing


def minimum_rows_for_split(train_ratio: float) -> int:
    """Smallest dataset size giving at least 2 training and 2 testing rows."""
    rows = 4
    while True:
        training, testing = _split_counts(rows, train_ratio)
        if training >= 2 and testing >= 2:
            return rows
        rows += 1


def _read_csv(content: bytes) -> pd.DataFrame:
    text = content.decode("utf-8-sig")
    first_line = text.splitlines()[0] if text.splitlines() else ""
    semicolon = first_line.count(";") > first_line.count(",")
    delimiter = ";" if semicolon else ","
    header = next(csv.reader([first_line], delimiter=delimiter), [])
    names = [name.strip() for name in header]
    if len(names) != len(set(names)):
        raise _bad_request("Nama kolom CSV harus unik.")
    dataframe = pd.read_csv(
        io.StringIO(text),
        sep=delimiter,
        decimal="," if semicolon else ".",
    )
    dataframe.columns = [str(column).strip() for column in dataframe.columns]
    return dataframe


def _sample(values: list[float], points: int = HISTORY_POINTS) -> list[float]:
    step = max(1, len(values) // points)
    sampled = [float(value) for value in values[::step]]
    if values and (len(values) - 1) % step:
        sampled.append(float(values[-1]))
    return sampled


def _model_document(model: MELBA) -> dict:
    """The model as MELBA's JSON save format, without the bulky loss histories."""
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "model.json"
        model.save(path)
        document = json.loads(path.read_text(encoding="utf-8"))
    document["state"]["loss_history"] = []
    document["state"]["validation_loss_history"] = []
    return document


def _load_model(document: dict) -> MELBA:
    encoded = json.dumps(document)
    if len(encoded) > MAX_MODEL_BYTES:
        raise _bad_request("Berkas model terlalu besar.")
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "model.json"
        path.write_text(encoded, encoding="utf-8")
        try:
            return MELBA.load(path)
        except ValueError as exc:
            raise _bad_request(
                "Model tidak valid. Latih ulang model, lalu coba prediksi kembali."
            ) from exc


class RegressionConfig(StrictModel):
    learning_rate: float = Field(default=0.5, gt=0, le=1, allow_inf_nan=False)
    epochs: int = Field(default=1000, ge=1, le=10_000)
    tolerance: float = Field(default=1e-8, ge=0, allow_inf_nan=False)
    random_state: int = Field(default=42, ge=0)
    l2_penalty: float = Field(default=0.01, ge=0, allow_inf_nan=False)
    huber_delta: float = Field(default=1.345, gt=0, allow_inf_nan=False)
    quadratic_terms: bool = True
    solver: Literal["gd", "sgd", "adam"] = "gd"
    batch_size: int = Field(default=32, ge=1, le=10_000)
    momentum: float = Field(default=0.9, ge=0, lt=1, allow_inf_nan=False)
    early_stopping: bool = False
    validation_fraction: float = Field(default=0.1, ge=0.05, le=0.5, allow_inf_nan=False)
    n_iter_no_change: int = Field(default=10, ge=1, le=1_000)
    shuffle: bool = True


@router.get("/sample-dataset", response_class=PlainTextResponse)
def sample_dataset() -> PlainTextResponse:
    """MELBA's bundled 1,000-row synthetic business sales table as CSV."""
    return PlainTextResponse(
        load_business_sales().to_csv(index=False),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="melba-business-sales.csv"'},
    )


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
    solver: Literal["gd", "sgd", "adam"] = Form(default="gd"),
    batch_size: int = Form(default=32, ge=1, le=10_000),
    momentum: float = Form(default=0.9, ge=0, lt=1),
    early_stopping: bool = Form(default=False),
    validation_fraction: float = Form(default=0.1, ge=0.05, le=0.5),
    n_iter_no_change: int = Form(default=10, ge=1, le=1_000),
    shuffle: bool = Form(default=True),
    cross_validation: bool = Form(default=False),
) -> dict:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise _bad_request("Unggah file berekstensi .csv.")
    content = await file.read(MAX_CSV_BYTES + 1)
    if len(content) > MAX_CSV_BYTES:
        raise HTTPException(status_code=413, detail="Ukuran CSV maksimal 5 MB.")
    if not content:
        raise _bad_request("File CSV kosong.")
    try:
        dataframe = _read_csv(content)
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
    if selected.isna().any().any():
        missing = selected.columns[selected.isna().any()].tolist()
        raise _bad_request(f"CSV berisi nilai kosong pada kolom: {', '.join(missing)}.")
    for column in selected.columns:
        try:
            selected[column] = pd.to_numeric(selected[column], errors="raise").astype(float)
        except (ValueError, TypeError) as exc:
            raise _bad_request(f"Kolom '{column}' harus berisi angka.") from exc
    if not np.isfinite(selected.to_numpy(dtype=float)).all():
        raise _bad_request("Kolom terpilih memiliki nilai NaN atau tak hingga.")

    sample_count = len(selected)
    training_count, testing_count = _split_counts(sample_count, train_ratio)
    if training_count < 2 or testing_count < 2:
        minimum = minimum_rows_for_split(train_ratio)
        raise _bad_request(
            f"Dataset berisi {sample_count} baris. Dengan proporsi data uji "
            f"{round((1 - train_ratio) * 100)}%, diperlukan minimal {minimum} baris "
            "agar data latih dan data uji masing-masing berisi 2 baris."
        )
    if cross_validation and training_count < CROSS_VALIDATION_FOLDS * 2:
        raise _bad_request(
            f"Validasi silang {CROSS_VALIDATION_FOLDS}-fold membutuhkan minimal "
            f"{CROSS_VALIDATION_FOLDS * 2} baris data latih; dataset ini hanya punya "
            f"{training_count}. Matikan validasi silang atau tambah data."
        )

    config = RegressionConfig(
        learning_rate=learning_rate,
        epochs=epochs,
        tolerance=tolerance,
        random_state=random_state,
        l2_penalty=l2_penalty,
        huber_delta=huber_delta,
        quadratic_terms=quadratic_terms,
        solver=solver,
        batch_size=batch_size,
        momentum=momentum,
        early_stopping=early_stopping,
        validation_fraction=validation_fraction,
        n_iter_no_change=n_iter_no_change,
        shuffle=shuffle,
    )
    # Positional index so prediction rows can be reported as dataset row numbers.
    X = selected[features].reset_index(drop=True)
    y = selected[y_column].reset_index(drop=True)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=testing_count, random_state=random_state
    )
    model = MELBA(**config.model_dump())
    try:
        model.fit(X_train, y_train)
        predicted = model.predict(X_test)
        metrics = model.evaluate(X_test, y_test)
        cv_scores = (
            cross_validate(
                MELBA(**config.model_dump()),
                X_train,
                y_train,
                cv=CROSS_VALIDATION_FOLDS,
                random_state=random_state,
            )
            if cross_validation
            else None
        )
    except (ValueError, RuntimeError, ArithmeticError, OverflowError) as exc:
        raise _bad_request(f"Model MELBA gagal dilatih: {exc}") from exc

    sample_limit = min(testing_count, 250)
    predictions = [
        {
            "row": int(X_test.index[index]),
            "actual": float(y_test.iloc[index]),
            "predicted": float(predicted[index]),
            "residual": float(y_test.iloc[index] - predicted[index]),
        }
        for index in range(sample_limit)
    ]
    summary = model.summary()
    cross_validation_result = None
    if cv_scores is not None:
        cross_validation_result = {
            "folds": CROSS_VALIDATION_FOLDS,
            "mean": {
                metric: float(np.mean(cv_scores[f"test_{metric}"]))
                for metric in ("mae", "mse", "rmse", "r2")
            },
            "std": {
                metric: float(np.std(cv_scores[f"test_{metric}"]))
                for metric in ("mae", "mse", "rmse", "r2")
            },
            "fold_r2": [float(value) for value in cv_scores["test_r2"]],
            "train_r2_mean": float(np.mean(cv_scores["train_r2"])),
        }

    return {
        "model": _model_document(model),
        "melba_version": melba_version,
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
            "loss": _sample(model.loss_history_),
            "validation_loss": _sample(model.validation_loss_history_),
            "epochs_recorded": len(model.loss_history_),
            "iterations": model.n_iter_,
            "converged": model.converged_,
            "best_iteration": model.best_iteration_,
            "stopped_early": model.stopped_early_,
        },
        "interpretation": {
            "feature_importances": sorted(
                (
                    {"feature": feature, "importance": float(importance)}
                    for feature, importance in zip(features, model.feature_importances_)
                ),
                key=lambda item: item["importance"],
                reverse=True,
            ),
            "terms": [
                {"term": str(row.term), "coefficient": float(row.coefficient)}
                for row in summary.head(12).itertuples()
            ],
            "term_count": len(summary),
        },
        "cross_validation": cross_validation_result,
        "note": "Evaluasi dihitung pada data pengujian yang tidak digunakan untuk melatih model.",
    }


@router.post("/predict")
def predict(request: PredictionRequest) -> dict:
    model = _load_model(request.model)
    if model.feature_names_in_ is not None:
        feature_columns = [str(name) for name in model.feature_names_in_]
    else:
        feature_columns = [f"x{index}" for index in range(model.n_features_in_ or 0)]
    if any(len(row) != len(feature_columns) for row in request.rows):
        raise _bad_request(
            f"Setiap baris prediksi harus memiliki {len(feature_columns)} nilai fitur."
        )
    try:
        result = model.predict(pd.DataFrame(request.rows, columns=feature_columns, dtype=float))
    except (ValueError, RuntimeError) as exc:
        raise _bad_request(f"Prediksi gagal: {exc}") from exc
    return {
        "feature_columns": feature_columns,
        "predictions": [float(value) for value in result],
    }
