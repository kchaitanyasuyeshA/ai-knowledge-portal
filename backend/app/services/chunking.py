
import re
from typing import Any


HEADING_PATTERN = re.compile(r"^(#{1,6})\s+(.+?)\s*$")
UNTRUSTED_PATTERN = re.compile(r"\buntrusted\b", re.IGNORECASE)


def split_long_text(text: str, chunk_size: int) -> list[str]:
    """Split text at word boundaries."""
    words = text.split()
    chunks = []
    current = ""

    for word in words:
        candidate = f"{current} {word}".strip()

        if current and len(candidate) > chunk_size:
            chunks.append(current)
            current = word
        else:
            current = candidate

    if current:
        chunks.append(current)

    return chunks


def get_overlap_text(text: str, overlap: int) -> str:
    """Return trailing words for context overlap."""
    if overlap <= 0:
        return ""

    words = text.split()
    selected = []
    length = 0

    for word in reversed(words):
        added = len(word) + (1 if selected else 0)

        if length + added > overlap:
            break

        selected.insert(0, word)
        length += added

    return " ".join(selected)


def _parse_markdown_sections(text: str) -> list[dict[str, Any]]:
    """Parse Markdown sections and inherit trust classifications."""

    normalized = (
    text.replace("\ufeff", "")
    .replace("\r\n", "\n")
    .replace("\r", "\n")
    .strip()
)

    if not normalized:
        return []

    heading_stack = []
    sections = []
    body_blocks = []
    paragraph = []

    def flush_paragraph():
        if paragraph:
            body_blocks.append("\n".join(paragraph))
            paragraph.clear()

    def flush_section():
        nonlocal body_blocks

        if not body_blocks:
            return

        heading_lines = [
            f"{'#' * level} {title}"
            for level, title, _ in heading_stack
        ]

        heading_path = " > ".join(
            title for _, title, _ in heading_stack
        )

        trust_level = (
            heading_stack[-1][2]
            if heading_stack
            else "trusted"
        )

        content_parts = []

        if heading_lines:
            content_parts.append("\n".join(heading_lines))

        content_parts.extend(body_blocks)

        sections.append({
            "section_heading": heading_path or None,
            "trust_level": trust_level,
            "content": "\n\n".join(content_parts),
            "body": "\n\n".join(body_blocks),
            "heading_prefix": "\n".join(heading_lines),
        })

        body_blocks = []

    for line in normalized.splitlines():
        stripped = line.strip()

        if not stripped:
            flush_paragraph()
            continue

        match = HEADING_PATTERN.match(stripped)

        if match:
            flush_paragraph()

            # Flush the previous section before changing its heading path.
            flush_section()

            level = len(match.group(1))
            title = match.group(2).strip()

            while heading_stack and heading_stack[-1][0] >= level:
                heading_stack.pop()

            parent_trust = (
                heading_stack[-1][2]
                if heading_stack
                else "trusted"
            )

            trust_level = (
                "untrusted"
                if UNTRUSTED_PATTERN.search(title)
                else parent_trust
            )

            heading_stack.append((level, title, trust_level))

        else:
            paragraph.append(stripped)

    flush_paragraph()
    flush_section()

    return sections


def _chunk_section(
    section: dict[str, Any],
    chunk_size: int,
    overlap: int,
) -> list[str]:
    """Chunk one section without crossing its trust boundary."""

    body = section["body"]
    heading_prefix = section["heading_prefix"]

    if not body:
        return []

    available_size = chunk_size

    if heading_prefix:
        available_size = max(
            1,
            chunk_size - len(heading_prefix) - 2,
        )

    body_chunks = split_long_text(body, available_size)
    final_chunks = []

    for index, body_chunk in enumerate(body_chunks):
        if index > 0 and overlap > 0:
            context = get_overlap_text(
                body_chunks[index - 1],
                overlap,
            )

            if context:
                body_chunk = context + " " + body_chunk

        content = (
            heading_prefix + "\n\n" + body_chunk
            if heading_prefix
            else body_chunk
        )

        final_chunks.append(content)

    return final_chunks


def split_text_with_metadata(
    text: str,
    chunk_size: int = 250,
    overlap: int = 40,
) -> list[dict[str, Any]]:
    """Split Markdown while preserving section and trust metadata."""

    if chunk_size <= 0:
        raise ValueError("chunk_size must be greater than zero.")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("Invalid overlap value.")

    sections = _parse_markdown_sections(text)
    result = []

    for section in sections:
        for content in _chunk_section(section, chunk_size, overlap):
            result.append({
                "content": content,
                "section_heading": section["section_heading"],
                "trust_level": section["trust_level"],
            })

    return result


def split_text(
    text: str,
    chunk_size: int = 250,
    overlap: int = 40,
) -> list[str]:
    """Backward-compatible text-only chunking function."""

    return [
        chunk["content"]
        for chunk in split_text_with_metadata(text, chunk_size, overlap)
    ]


def chunk_documents(
    documents: list[dict[str, Any]],
    chunk_size: int = 250,
    overlap: int = 40,
) -> list[dict[str, Any]]:
    """Chunk documents and retain document and section metadata."""

    all_chunks = []

    for document in documents:
        text_chunks = split_text_with_metadata(
            document["content"],
            chunk_size,
            overlap,
        )

        for index, chunk in enumerate(text_chunks):
            all_chunks.append({
                "document_id": document["document_id"],
                "title": document["title"],
                "version": document["version"],
                "access_level": document["access_level"],
                "active": document["active"],
                "file_name": document["file_name"],
                "chunk_index": index,
                "content": chunk["content"],
                "section_heading": chunk["section_heading"],
                "trust_level": chunk["trust_level"],
            })

    return all_chunks


if __name__ == "__main__":
    from app.services.document_loader import load_documents

    documents = load_documents()
    chunks = chunk_documents(documents)

    print("\nDOCUMENT CHUNKING RESULTS")
    print("=" * 60)

    for chunk in chunks:
        print(
            f"\nDocument: {chunk['document_id']}"
            f"\nChunk index: {chunk['chunk_index']}"
            f"\nSection: {chunk['section_heading']}"
            f"\nTrust: {chunk['trust_level']}"
            f"\nActive: {chunk['active']}"
            f"\nAccess: {chunk['access_level']}"
            f"\nContent:\n{chunk['content']}"
        )
        print("-" * 60)

    print(f"\nTotal documents: {len(documents)}")
    print(f"Total chunks: {len(chunks)}")
