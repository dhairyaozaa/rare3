"""Image upload endpoint with validation and lightweight compression."""
import io
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from PIL import Image

from app.api.deps import get_current_user
from app.core.storage import get_storage
from app.models.user import User

router = APIRouter(prefix="/uploads", tags=["uploads"])

ALLOWED = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}
ALLOWED_FOLDERS = {"products", "reviews", "avatars"}
MAX_BYTES = 6 * 1024 * 1024
MAX_DIMENSION = 1600


@router.post("/image")
def upload_image(
    file: Annotated[UploadFile, File()],
    user: Annotated[User, Depends(get_current_user)],
    folder: str = "products",
):
    if folder not in ALLOWED_FOLDERS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid upload folder")
    content_type = file.content_type or ""
    ext = ALLOWED.get(content_type)
    if ext is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Only JPEG, PNG or WebP images are allowed")
    raw = file.file.read()
    if len(raw) > MAX_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Image too large (max 6 MB)")

    try:
        img = Image.open(io.BytesIO(raw))
        img.verify()  # raises for corrupt files
        img = Image.open(io.BytesIO(raw))
        img.thumbnail((MAX_DIMENSION, MAX_DIMENSION))
    except Exception:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Image file is corrupt or unreadable")

    if img.mode in ("RGBA", "P", "LA"):
        img = img.convert("RGB")
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=82, optimize=True)

    url = get_storage().save(buf.getvalue(), folder, filename=f"upload{ext}", content_type="image/jpeg")
    return {"url": url, "width": img.width, "height": img.height}
