import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import economics, meta, regression

app = FastAPI(
    title="MELBA API",
    description="REST API untuk integrasi library Python MELBA pada platform pembelajaran matematika bisnis.",
    version="0.1.0",
)

def get_allowed_origins() -> list[str]:
    local_origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:4177",
        "http://127.0.0.1:4177",
    ]
    configured_origins = [
        origin.strip()
        for origin in os.getenv("MELBA_CORS_ORIGINS", "").split(",")
        if origin.strip()
    ]
    return list(dict.fromkeys([*local_origins, *configured_origins]))

# Local development: localhost and private-network addresses (e.g. a phone
# opening the Vite dev server over Wi-Fi) on any port.
LOCAL_ORIGIN_REGEX = (
    r"http://(localhost|127\.0\.0\.1|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}"
    r"|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})(:\d+)?"
)


def get_allowed_origin_regex() -> str:
    """Combine the local regex with MELBA_CORS_ORIGIN_REGEX (e.g. Vercel previews)."""
    configured = os.getenv("MELBA_CORS_ORIGIN_REGEX", "").strip()
    patterns = [LOCAL_ORIGIN_REGEX, *([configured] if configured else [])]
    return "|".join(f"(?:{pattern})" for pattern in patterns)


app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_origin_regex=get_allowed_origin_regex(),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

app.include_router(meta.router)
app.include_router(regression.router)
app.include_router(economics.router)


@app.get("/")
def root() -> dict[str, str]:
    return {
        "name": "MELBA API",
        "health": "/api/health",
        "documentation": "/docs",
    }
