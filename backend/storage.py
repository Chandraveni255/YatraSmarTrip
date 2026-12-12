
import os
import mimetypes
from pathlib import Path
from urllib.parse import quote

from fastapi import HTTPException


# Store uploaded files inside the backend/uploads folder.
BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"

storage_key = "local"


def init_storage(force: bool = False):
    """Initialize local file storage."""
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    return storage_key


def _safe_path(path: str) -> Path:
    """Prevent directory traversal outside the uploads folder."""
    cleaned = path.replace("\\", "/").lstrip("/")
    target = (UPLOAD_DIR / cleaned).resolve()

    if not target.is_relative_to(UPLOAD_DIR.resolve()):
        raise ValueError("Invalid storage path")

    return target


def put_object(path: str, data: bytes, content_type: str) -> dict:
    """Save an uploaded file locally."""
    init_storage()

    target = _safe_path(path)
    target.parent.mkdir(parents=True, exist_ok=True)

    target.write_bytes(data)

    return {
        "path": path,
        "content_type": content_type,
        "size": len(data),
        "url": f"/api/files/{quote(path, safe='/')}",
    }


def get_object(path: str):
    """Retrieve a locally stored file."""
    init_storage()

    try:
        target = _safe_path(path)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid file path")

    if not target.is_file():
        raise HTTPException(status_code=404, detail="File not found")

    content_type = (
        mimetypes.guess_type(target.name)[0]
        or "application/octet-stream"
    )

    return target.read_bytes(), content_type
