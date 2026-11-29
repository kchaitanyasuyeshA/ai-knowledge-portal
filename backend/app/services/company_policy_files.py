
import uuid
from pathlib import Path

from fastapi import UploadFile
from tika import parser


PROJECT_ROOT = Path(__file__).resolve().parents[3]

STORAGE_DIR = (
    PROJECT_ROOT
    / "private_storage"
    / "company_policies"
)

MAX_FILE_SIZE = 10 * 1024 * 1024
WRITE_CHUNK_SIZE = 64 * 1024


async def save_policy_file(
    upload: UploadFile,
) -> tuple[str, int, str]:
    """
    Save an uploaded company policy securely.

    Accepts files regardless of extension or MIME type.

    Returns:
        storage_key, file_size_bytes, mime_type
    """

    original_filename = Path(
        upload.filename or ""
    ).name

    mime_type = (
        upload.content_type or "application/octet-stream"
    ).lower().strip()

    STORAGE_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    # Do not rely on the original filename or extension
    # for the internal storage location.
    storage_key = uuid.uuid4().hex
    file_path = STORAGE_DIR / storage_key

    total_size = 0

    try:
        with file_path.open("wb") as destination:
            while True:
                content = await upload.read(
                    WRITE_CHUNK_SIZE
                )

                if not content:
                    break

                total_size += len(content)

                if total_size > MAX_FILE_SIZE:
                    raise ValueError(
                        "File size exceeds the 10 MB limit."
                    )

                destination.write(content)

        if total_size == 0:
            raise ValueError(
                "Uploaded file is empty."
            )

        return (
            storage_key,
            total_size,
            mime_type,
        )

    except Exception:
        file_path.unlink(missing_ok=True)
        raise

    finally:
        await upload.close()


def get_policy_file_path(
    storage_key: str,
) -> Path:
    """Resolve a stored policy file without allowing path traversal."""

    if not storage_key:
        raise ValueError("Storage key is required.")

    if Path(storage_key).name != storage_key:
        raise ValueError("Invalid storage key.")

    file_path = STORAGE_DIR / storage_key

    if not file_path.is_file():
        raise FileNotFoundError(
            "Stored policy file was not found."
        )

    return file_path


def extract_policy_text(
    file_path: Path,
) -> str:
    """
    Extract text from supported document formats using Apache Tika.

    Tika identifies the file format from its content instead
    of relying on the file extension.
    """

    if not file_path.is_file():
        raise FileNotFoundError(
            "The uploaded policy file was not found."
        )

    result = parser.from_file(str(file_path))

    status = result.get("status")

    if status not in (200, "200"):
        raise ValueError(
            f"Apache Tika could not process this file. "
            f"Extraction status: {status}"
        )

    text = (result.get("content") or "").strip()

    if not text:
        raise ValueError(
            "The file was uploaded, but no readable text "
            "could be extracted from it."
        )

    return text


def delete_policy_file(
    storage_key: str,
) -> None:
    """Delete a stored policy file safely."""

    file_path = get_policy_file_path(storage_key)
    file_path.unlink()
