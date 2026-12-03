flowchart TD
    A[User] --> B[FastAPI Backend]
    B --> C[User Authentication]
    C --> D[Product Assistant Chat API]

    D --> E[RAG Pipeline]

    F[TXT Knowledge Document] --> G[Document Loaders]
    H[DOCX Knowledge Document] --> G
    I[PDF Knowledge Document] --> G

    G --> J[Text Extraction]
    J --> K[Text Chunking]
    K --> L[Gemini Embeddings]
    L --> M[FAISS Vector Database]

    E --> N[User Query]
    N --> O[Query Embedding]
    O --> P[Similarity Search]
    M --> P

    P --> Q[Relevant Context]
    Q --> R[Gemini LLM]
    R --> S[AI Response]
    S --> B

    D --> T[PostgreSQL Database]
    T --> U[Users]
    T --> V[Chat Sessions]
    T --> W[Chat Messages]