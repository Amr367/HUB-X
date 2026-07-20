import os
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.core.config import get_settings

from app.services.firebase import upload_to_firebase_storage, is_firebase_available

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_SIZE = 5 * 1024 * 1024


async def save_upload(file: UploadFile) -> str:
    settings = get_settings()
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=400, detail="نوع الملف غير مدعوم")

    content = await file.read()
    if len(content) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="حجم الملف أكبر من 5MB")

    # 1) Try uploading to Firebase Storage if available
    if is_firebase_available():
        firebase_url = upload_to_firebase_storage(
            file_bytes=content,
            filename=file.filename or "image.png",
            content_type=file.content_type or "image/png",
        )
        if firebase_url:
            return firebase_url

    # 2) Fallback to local storage
    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)

    ext = Path(file.filename or "img.png").suffix.lower() or ".png"
    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
        ext = ".png"
    name = f"{uuid.uuid4().hex}{ext}"
    dest = upload_dir / name

    dest.write_bytes(content)
    return f"/uploads/{name}"

