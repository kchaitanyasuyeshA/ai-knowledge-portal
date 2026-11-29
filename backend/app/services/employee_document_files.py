import uuid
import zipfile
from pathlib import Path

from docx import Document as DocxDocument
from fastapi import UploadFile
from pypdf import PdfReader


PROJECT_ROOT = Path(__file__).resolve().parents[3]

STORAGE_DIR = (
    PROJECT_ROOT
    / "private_storage"
    / "employee_documents"
)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
UPLOAD_CHUNK_BYTES = 64 * 1024

ALLOWED_EXTENSIONS = {
    ".pdf": "application/pdf",
    ".docx": (
        "application/vnd.openxmlformats-officedocument."
        "wordprocessingml.document"
    ),
    ".txt": "text/plain",
}


async def save_uploaded_file(
    upload: UploadFile,
) -> tuple[str, int, str]:
    """
    Save an uploaded file using a generated storage key.
    Never use the original filename as a filesystem path.
    """

    original_filename = Path(upload.filename or "").name
    extension = Path(original_filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError(
            "Only PDF, DOCX and TXT files are supported."
        )

    storage_key = f"{uuid.uuid4().hex}{extension}"

    STORAGE_DIR.mkdir(parents=True, exist_ok=True)

    destination = STORAGE_DIR / storage_key
    total_size = 0

    try:
        with destination.open("wb") as file:
            while True:
                chunk = await upload.read(UPLOAD_CHUNK_BYTES)

                if not chunk:
                    break

                total_size += len(chunk)

                if total_size > MAX_UPLOAD_BYTES:
                    raise ValueError(
                        "File size must not exceed 10 MB."
                    )

                file.write(chunk)

        if total_size == 0:
            raise ValueError("The uploaded file is empty.")

        if extension == ".pdf":
            with destination.open("rb") as file:
                if file.read(5) != b"%PDF-":
                    raise ValueError("Invalid PDF file.")

        elif extension == ".docx":
            if not zipfile.is_zipfile(destination):
                raise ValueError("Invalid DOCX file.")

            with zipfile.ZipFile(destination) as archive:
                if "word/document.xml" not in archive.namelist():
                    raise ValueError("Invalid DOCX document.")

        return (
            storage_key,
            total_size,
            ALLOWED_EXTENSIONS[extension],
        )

    except Exception:
        destination.unlink(missing_ok=True)
        raise

    finally:
        await upload.close()


def get_stored_file_path(storage_key: str) -> Path:
    """
    Resolve a generated storage key safely.
    """

    if (
        not storage_key
        or Path(storage_key).name != storage_key
        or "/" in storage_key
        or "\\" in storage_key
    ):
        raise ValueError("Invalid storage key.")

    file_path = STORAGE_DIR / storage_key

    if not file_path.is_file():
        raise FileNotFoundError("Stored document was not found.")

    return file_path


def extract_document_text(file_path: Path) -> str:
    """
    Extract text from PDF, DOCX or TXT documents.
    """

    extension = file_path.suffix.lower()

    if extension == ".pdf":
        reader = PdfReader(str(file_path))

        if reader.is_encrypted:
            raise ValueError(
                "Password-protected PDFs are not supported."
            )

        text = "\n".join(
            page.extract_text() or ""
            for page in reader.pages
        )

    elif extension == ".docx":
        document = DocxDocument(str(file_path))

        paragraphs = [
            paragraph.text
            for paragraph in document.paragraphs
            if paragraph.text.strip()
        ]

        text = "\n".join(paragraphs)

    elif extension == ".txt":
        text = file_path.read_text(encoding="utf-8-sig")

    else:
        raise ValueError("Unsupported document format.")

    text = text.replace("\x00", "").strip()

    if not text:
        raise ValueError(
            "No readable text was found in this document."
        )

    return text


def delete_stored_file(storage_key: str) -> None:
    """
    Delete a stored file using its generated storage key.
    """

    if (
        not storage_key
        or Path(storage_key).name != storage_key
        or "/" in storage_key
        or "\\" in storage_key
    ):
        raise ValueError("Invalid storage key.")

    file_path = STORAGE_DIR / storage_key
    file_path.unlink(missing_ok=True)
