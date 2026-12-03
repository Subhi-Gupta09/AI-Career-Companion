RAG-Based Internship Matching System

1. Project Overview

This project is a RAG-based Internship Matching System that helps candidates find relevant internships based on their resume information.

The system extracts candidate details from an uploaded resume, converts the information into embeddings, searches for similar internships using FAISS, and uses Gemini AI to explain the matching results.

2. Project Workflow

1. Candidate uploads a PDF or DOCX resume.
2. Resume text is extracted.
3. Hybrid Resume Parser extracts candidate information.
4. Candidate data is converted into text.
5. Sentence Transformer generates candidate embeddings.
6. Internship embeddings are searched in the FAISS Vector Database.
7. Top 5 relevant internships are retrieved with similarity scores.
8. Gemini AI generates explanations for the matching results.
9. Matching results are returned through the FastAPI API.

3. Technologies Used

- Python
- FastAPI
- PostgreSQL
- SQLAlchemy
- Sentence Transformers
- FAISS
- Gemini AI
- PyPDF
- python-docx

4. Main Project Files

- "internship_data.json" – Stores internship information.
- "vector_store.py" – Generates internship embeddings and creates the FAISS database.
- "matching.py" – Searches for relevant internships using candidate resume data.
- "llm_parser.py" – Uses Gemini AI for match explanations.
- "hybrid_parser.py" – Extracts candidate information from resumes.
- "routes.py" – Handles resume upload and internship matching API.
- "internship.index" – Stores the FAISS vector index.
- "internship_metadata.json" – Stores internship metadata.

5. Vector Database

The project uses the FAISS vector database with the Sentence Transformer model:

"sentence-transformers/all-MiniLM-L6-v2"

The system generates embeddings for internship descriptions and candidate resume data. FAISS uses similarity search to retrieve the most relevant internships.

6. Internship Dataset

The project currently contains 10 sample internship records covering different domains, including:

- Python Backend Development
- Data Analysis
- Machine Learning
- Generative AI
- Frontend Development
- Business Analysis
- Data Science
- Java Development

The dataset is used for demonstration and testing.

7. Testing

The matching system was tested using 8 different candidate profiles.

The profiles cover different skill sets and domains, such as Backend Development, Data Analysis, Machine Learning, Generative AI, Frontend Development, Full Stack Development, Data Science, and SQL Analysis.

The system returns the top 5 matching internships with similarity scores for each candidate.

8. How to Run

Install the required packages:

pip install sentence-transformers faiss-cpu

Create the FAISS Vector Database:

python -m app.vector_store

Run candidate matching tests:

python -m app.test_matching

Start the FastAPI server:

uvicorn main:app --reload

Open Swagger UI:

"http://127.0.0.1:8000/docs"

9. Expected Output

The system returns:

- Candidate resume information
- Top 5 matching internships
- Internship similarity scores
- Matching skills
- Missing skills
- AI-generated explanations

10. Conclusion

The project demonstrates how Retrieval-Augmented Generation (RAG), vector embeddings, and AI-based explanations can be used to build an intelligent internship matching system.

It helps candidates discover internships relevant to their skills, education, and experience.

---

AI Career Companion Product Assistant – RAG Chatbot

1. Project Overview

This module is a RAG-based Product Assistant chatbot designed to answer questions about the AI Career Companion platform.

It retrieves relevant information from product knowledge documents and uses Gemini AI to generate contextual answers.

2. Knowledge Base

The chatbot supports three document formats:

- TXT
- DOCX
- PDF

The system extracts text from all documents and combines it into a single knowledge base.

3. RAG Workflow

1. Load TXT, DOCX and PDF documents.
2. Extract text from the documents.
3. Split the extracted text into chunks.
4. Generate embeddings using Gemini.
5. Store embeddings in a FAISS vector index.
6. Retrieve relevant context for user questions.
7. Generate answers using Gemini LLM.
8. Maintain conversation history for follow-up questions.
9. Store conversations in PostgreSQL.

4. Technologies Used

- Python
- FastAPI
- Gemini LLM
- Gemini Embeddings
- FAISS
- PostgreSQL
- SQLAlchemy
- PyPDF
- python-docx

5. Conversation Memory

The chatbot maintains conversation history within each session to answer follow-up questions using previous messages.

6. Database Management

PostgreSQL stores:

- User information
- Chat sessions
- User messages
- Assistant responses

Each chat session is associated with a specific user.

7. Multi-User Support

The system supports multiple users and separate chat sessions. Users cannot access another user's chat session.

8. Testing

The system was tested for:

- Product-related question answering
- Follow-up questions using conversation memory
- PDF, DOCX and TXT document loading
- PostgreSQL message storage
- Multiple users and separate sessions
- User session isolation

9. Conclusion

The Product Assistant demonstrates how Retrieval-Augmented Generation, vector search, Gemini AI and PostgreSQL can be combined to build a contextual AI chatbot with conversation memory and multi-user support.