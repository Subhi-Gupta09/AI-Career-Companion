import os
import faiss
import numpy as np

from app.llm_parser import client
from app.knowledge_base.docx_loader import load_docx
from app.knowledge_base.pdf_loader import load_pdf

# Knowledge base path
KNOWLEDGE_BASE_PATH = os.path.join(
    os.path.dirname(__file__),
    "knowledge_base",
    "product_knowledge.txt"
)
DOCX_PATH = os.path.join(
    os.path.dirname(__file__),
    "knowledge_base",
    "AI_Career_Companion_Product_Knowledge_Document(1).docx"
)
PDF_PATH = os.path.join(
    os.path.dirname(__file__),
    "knowledge_base",
    "product_knowledge.pdf"
)


# Load knowledge base
def load_knowledge_base():
    with open(KNOWLEDGE_BASE_PATH, "r", encoding="utf-8") as file:
        txt_text = file.read()

    docx_text = load_docx(DOCX_PATH)
    pdf_text = load_pdf(PDF_PATH)

    text = txt_text + "\n" + docx_text + "\n" + pdf_text

    return text


# Split knowledge into chunks
def split_into_chunks(text, chunk_size=500):

    words = text.split()
    chunks = []

    for i in range(0, len(words), chunk_size):
        chunk = " ".join(words[i:i + chunk_size])
        chunks.append(chunk)

    return chunks


# Create embeddings using Gemini API
def create_embeddings(chunks):

    response = client.models.embed_content(
        model="gemini-embedding-001",
        contents=chunks
    )

    embeddings = [
        item.values for item in response.embeddings
    ]

    return np.array(embeddings, dtype="float32")


# Create FAISS vector index
def create_faiss_index(embeddings):

    faiss.normalize_L2(embeddings)

    dimension = embeddings.shape[1]

    index = faiss.IndexFlatIP(dimension)

    index.add(embeddings)

    return index


# Retrieve relevant context
def retrieve_context(question, index, chunks, top_k=3):

    response = client.models.embed_content(
        model="gemini-embedding-001",
        contents=question
    )

    question_embedding = np.array(
        [response.embeddings[0].values],
        dtype="float32"
    )

    faiss.normalize_L2(question_embedding)

    scores, indices = index.search(
        question_embedding,
        min(top_k, len(chunks))
    )

    results = []

    for idx in indices[0]:
        if idx != -1:
            results.append(chunks[idx])

    return "\n".join(results)


# Generate answer using Gemini
def generate_answer(question, context, chat_history=""):

    prompt = f"""
    You are an AI assistant for Internship Application Agent.

    Answer only questions related to this product.

    Use only the provided knowledge to answer.
    Do not make up information.
    Do not answer unrelated questions.

    Previous Conversation:
    {chat_history}

    Retrieved Knowledge:
    {context}

    User Question:
    {question}

    If the answer is not available in the knowledge,
    say:
    "I don't have this information in the product knowledge base."

    Give a clear and simple answer.
    """

    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt
    )

    return response.text.strip()


# Initialize RAG system
def initialize_rag():

    knowledge = load_knowledge_base()

    chunks = split_into_chunks(knowledge)

    if not chunks:
        raise ValueError("Knowledge base is empty.")

    embeddings = create_embeddings(chunks)

    index = create_faiss_index(embeddings)

    return index, chunks


# Run chatbot
if __name__ == "__main__":

    index, chunks = initialize_rag()

    chat_history = ""
    last_question = ""

    print("\nInternship Product Assistant Started!")
    print("Type 'exit' to stop the chatbot.\n")

    while True:

        question = input("You: ").strip()

        if question.lower() in ["exit", "quit"]:
            print("Chatbot closed.")
            break

        if not question:
            continue

        retrieval_query = f"{last_question} {question}"

        context = retrieve_context(
            retrieval_query,
            index,
            chunks
        )

        answer = generate_answer(
            question,
            context,
            chat_history
        )

        print("\nChatbot:", answer, "\n")

        chat_history += (
            f"\nUser: {question}\n"
            f"Assistant: {answer}\n"
        )

        last_question = question