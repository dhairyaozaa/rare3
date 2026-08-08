"""Pluggable storage backend.

Local filesystem in development; S3 is a drop-in when credentials are provided.
Only the local backend is fully implemented; the S3 backend activates when
`S3_BUCKET` is configured (requires `boto3` to be installed).
"""
import mimetypes
import shutil
import uuid
from pathlib import Path

from app.core.config import settings


class StorageError(Exception):
    pass


class LocalStorage:
    """Stores files under `UPLOAD_DIR` and serves them via /uploads static mount."""

    def __init__(self, root: str | Path | None = None) -> None:
        root = root or settings.UPLOAD_DIR
        self.root = Path(root).resolve()

    def save(self, data: bytes, folder: str, filename: str | None = None, content_type: str | None = None) -> str:
        """Persist bytes and return the public URL path (e.g. /uploads/products/abc.jpg)."""
        # Guard against path traversal — the resolved target must stay under root.
        folder_path = (self.root / folder).resolve()
        if not str(folder_path).startswith(str(self.root)):
            raise StorageError("Invalid folder")
        folder_path.mkdir(parents=True, exist_ok=True)
        ext = Path(filename or "").suffix.lower()
        if not ext and content_type:
            ext = mimetypes.guess_extension(content_type) or ""
        name = f"{uuid.uuid4().hex}{ext}"
        target = folder_path / name
        target.write_bytes(data)
        return f"/uploads/{folder}/{name}"

    def delete(self, url: str) -> None:
        if not url.startswith("/uploads/"):
            return
        rel = Path(url.removeprefix("/uploads/"))
        target = (self.root / rel).resolve()
        # Guard against path traversal
        if not str(target).startswith(str(self.root)):
            return
        if target.exists():
            target.unlink()

    def save_file_obj(self, upload, folder: str) -> str:
        """Save a starlette UploadFile (or file-like) and return public URL."""
        content_type = getattr(upload, "content_type", None)
        filename = getattr(upload, "filename", None) or "file"
        if hasattr(upload, "read"):
            data = upload.file.read() if hasattr(upload, "file") else upload.read()
        else:
            data = upload.read()
        return self.save(data, folder, filename, content_type)


class S3Storage(LocalStorage):
    """Minimal S3 implementation using boto3 (installed separately)."""

    def __init__(self) -> None:
        import boto3  # lazy import — only needed for S3 mode

        self.client = boto3.client(
            "s3",
            region_name=settings.S3_REGION,
            aws_access_key_id=settings.S3_ACCESS_KEY,
            aws_secret_access_key=settings.S3_SECRET_KEY,
        )
        self.bucket = settings.S3_BUCKET
        self.root = None  # unused

    def save(self, data: bytes, folder: str, filename: str | None = None, content_type: str | None = None) -> str:
        ext = Path(filename or "").suffix.lower()
        key = f"{folder}/{uuid.uuid4().hex}{ext}"
        self.client.put_object(Bucket=self.bucket, Key=key, Body=data, ContentType=content_type or "application/octet-stream")
        return f"https://{self.bucket}.s3.amazonaws.com/{key}"

    def delete(self, url: str) -> None:
        key = url.split(f"https://{self.bucket}.s3.amazonaws.com/")[-1]
        self.client.delete_object(Bucket=self.bucket, Key=key)


_storage: LocalStorage | None = None


def get_storage() -> LocalStorage:
    global _storage
    if _storage is None:
        _storage = S3Storage() if settings.S3_BUCKET else LocalStorage()
    return _storage


def copy_placeholder(src_dir: Path, dest_dir: Path) -> None:
    """Copy bundled SVG placeholders into the uploads tree (used by seed)."""
    if src_dir.exists():
        shutil.copytree(src_dir, dest_dir, dirs_exist_ok=True)
