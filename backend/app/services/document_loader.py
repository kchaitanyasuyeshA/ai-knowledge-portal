
import json
from pathlib import Path
from typing import Any

# Project root: C:\ai-knowledge-portal
PROJECT_ROOT = Path(__file__).resolve().parents[3]

# Assessment fixture locations
FIXTURES_DIR = PROJECT_ROOT / "fixtures"
DOCUMENTS_DIR = FIXTURES_DIR / "documents"
MANIFEST_PATH = FIXTURES_DIR / "manifest.json"


def load_manifest() -> list[dict[str, Any]]:
    """Load authoritative document metadata from manifest.json."""

    if not MANIFEST_PATH.exists():
        raise FileNotFoundError(
            f"Manifest not found: {MANIFEST_PATH}"
        )

    with MANIFEST_PATH.open("r", encoding="utf-8") as file:
        manifest = json.load(file)

    documents = manifest.get("documents", [])

    if not documents:
        raise ValueError("No documents found in manifest.")

    return documents


def load_documents() -> list[dict[str, Any]]:
    """Load document content along with its manifest metadata."""

    metadata_list = load_manifest()
    loaded_documents = []

    for metadata in metadata_list:
        file_path = DOCUMENTS_DIR / metadata["file"]

        if not file_path.exists():
            raise FileNotFoundError(
                f"Document {metadata['document_id']} not found: "
                f"{file_path}"
            )

        content = file_path.read_text(encoding="utf-8").strip()

        if not content:
            raise ValueError(
                f"Document {metadata['document_id']} is empty."
            )

        loaded_documents.append({
            "document_id": metadata["document_id"],
            "title": metadata["title"],
            "version": metadata["version"],
            "access_level": metadata["access"],
            "active": metadata["active"],
            "file_name": metadata["file"],
            "content": content,
        })

    return loaded_documents


if __name__ == "__main__":
    documents = load_documents()

    print(f"\nSuccessfully loaded {len(documents)} documents\n")

    for document in documents:
        print(
            f"{document['document_id']} | "
            f"{document['title']} | "
            f"Version: {document['version']} | "
            f"Access: {document['access_level']} | "
            f"Active: {document['active']} | "
            f"Characters: {len(document['content'])}"
        )
