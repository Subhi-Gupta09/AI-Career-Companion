import json
from pathlib import Path

import faiss
from sentence_transformers import SentenceTransformer


BASE_DIR = Path(__file__).resolve().parent

INDEX_PATH = BASE_DIR / "internship.index"
METADATA_PATH = BASE_DIR / "internship_metadata.json"

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"


model = SentenceTransformer(MODEL_NAME)


def prepare_candidate_text(candidate_data):
    """Convert extracted resume data into searchable text."""

    parts = []

    for key, value in candidate_data.items():
        if value:
            parts.append(f"{key}: {value}")

    return "\n".join(parts)


def search_internships(candidate_data, top_k=5):

    if not INDEX_PATH.exists() or not METADATA_PATH.exists():
        raise FileNotFoundError("FAISS database files not found.")

    index = faiss.read_index(str(INDEX_PATH))

    with open(METADATA_PATH, "r", encoding="utf-8") as file:
        internships = json.load(file)

    candidate_text = prepare_candidate_text(candidate_data)

    if not candidate_text.strip():
        raise ValueError("Candidate resume data is empty.")

    candidate_embedding = model.encode(
        [candidate_text],
        normalize_embeddings=True
    )

    scores, indices = index.search(
        candidate_embedding,
        min(top_k, len(internships))
    )

    results = []

    for score, idx in zip(scores[0], indices[0]):

        if idx == -1:
            continue

        internship = internships[idx].copy()

        internship["similarity_score"] = round(float(score), 4)

        results.append(internship)

    return results