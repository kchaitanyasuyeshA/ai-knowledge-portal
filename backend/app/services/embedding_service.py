
from functools import lru_cache

from sentence_transformers import SentenceTransformer

from app.core.config import settings


@lru_cache(maxsize=1)
def get_embedding_model() -> SentenceTransformer:
    """
    Load the embedding model once and reuse it.
    The first run downloads the model locally.
    """
    print(f"Loading embedding model: {settings.EMBEDDING_MODEL}")

    model = SentenceTransformer(settings.EMBEDDING_MODEL)

    actual_dimension = model.get_embedding_dimension()

    if actual_dimension != settings.EMBEDDING_DIMENSION:
        raise ValueError(
            f"Embedding dimension mismatch. "
            f"Expected {settings.EMBEDDING_DIMENSION}, "
            f"got {actual_dimension}."
        )

    print(f"Embedding model loaded. Dimension: {actual_dimension}")

    return model


def generate_embedding(text: str) -> list[float]:
    """
    Generate one normalized embedding vector.
    """
    if not text or not text.strip():
        raise ValueError("Cannot generate an embedding for empty text.")

    model = get_embedding_model()

    embedding = model.encode(
        text,
        normalize_embeddings=True,
        convert_to_numpy=True,
    )

    return embedding.tolist()


def generate_embeddings(texts: list[str]) -> list[list[float]]:
    """
    Generate embeddings for multiple text chunks.
    """
    if not texts:
        return []

    if any(not text.strip() for text in texts):
        raise ValueError("Input contains an empty text.")

    model = get_embedding_model()

    embeddings = model.encode(
        texts,
        batch_size=16,
        normalize_embeddings=True,
        convert_to_numpy=True,
        show_progress_bar=True,
    )

    return embeddings.tolist()
