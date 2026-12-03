import json
from pathlib import Path

import faiss
import numpy as np
from sentence_transformers import SentenceTransformer


BASE_DIR = Path(__file__).resolve().parent

DATASET_PATH = BASE_DIR / "internship_data.json"
INDEX_PATH = BASE_DIR / "internship.index"
METADATA_PATH = BASE_DIR / "internship_metadata.json"

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"


def format_internship(internship):
    return f"""
    Title: {internship.get('title', '')}
    Company: {internship.get('company', '')}
    Description: {internship.get('description', '')}
    Required Skills: {', '.join(internship.get('required_skills', []))}
    Preferred Skills: {', '.join(internship.get('preferred_skills', []))}
    Education: {internship.get('education', '')}
    Experience: {internship.get('experience', '')}
    Location: {internship.get('location', '')}
    Work Mode: {internship.get('work_mode', '')}
    Duration: {internship.get('duration', '')}
    """


def build_vector_database():
    with open(DATASET_PATH, "r", encoding="utf-8") as file:
        internships = json.load(file)

    if not internships:
        raise ValueError("Internship dataset is empty.")

    model = SentenceTransformer(MODEL_NAME)

    internship_texts = [
        format_internship(item) for item in internships
    ]

    embeddings = model.encode(
        internship_texts,
        convert_to_numpy=True,
        normalize_embeddings=True
    )

    embeddings = np.asarray(embeddings, dtype=np.float32)

    index = faiss.IndexFlatIP(embeddings.shape[1])
    index.add(embeddings)

    faiss.write_index(index, str(INDEX_PATH))

    with open(METADATA_PATH, "w", encoding="utf-8") as file:
        json.dump(internships, file, indent=4)

    print("FAISS Vector Database created successfully!")
    print("Total internships:", index.ntotal)


if __name__ == "__main__":
    build_vector_database()