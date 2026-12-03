from app.matching import search_internships

test_candidates = [
    {
        "name": "Backend Developer",
        "technical_skills": ["Python", "FastAPI", "SQL", "PostgreSQL"],
        "education": "BCA",
        "projects": ["Backend API Project"],
        "work_experience": "Fresher"
    },
    {
        "name": "Data Analyst",
        "technical_skills": ["SQL", "Excel", "Python", "Power BI"],
        "education": "BCA",
        "projects": ["Sales Data Analysis"],
        "work_experience": "Fresher"
    },
    {
        "name": "Machine Learning",
        "technical_skills": ["Python", "Machine Learning", "NLP", "Scikit-learn"],
        "education": "BTech Computer Science",
        "projects": ["ML Prediction Project"],
        "work_experience": "Fresher"
    },
    {
        "name": "Generative AI",
        "technical_skills": ["Python", "LLM", "RAG", "LangChain", "FAISS"],
        "education": "BCA",
        "projects": ["RAG Chatbot"],
        "work_experience": "Fresher"
    },
    {
        "name": "Frontend Developer",
        "technical_skills": ["HTML", "CSS", "JavaScript", "React"],
        "education": "BCA",
        "projects": ["React Website"],
        "work_experience": "Fresher"
    },
    {
        "name": "Full Stack Developer",
        "technical_skills": ["Python", "FastAPI", "HTML", "CSS", "JavaScript", "SQL"],
        "education": "BTech",
        "projects": ["Full Stack Web Application"],
        "work_experience": "Fresher"
    },
    {
        "name": "Data Science",
        "technical_skills": ["Python", "Pandas", "NumPy", "Machine Learning", "SQL"],
        "education": "BSc",
        "projects": ["Data Science Project"],
        "work_experience": "Fresher"
    },
    {
        "name": "SQL Analyst",
        "technical_skills": ["SQL", "Excel", "Database", "Python"],
        "education": "BCA",
        "projects": ["Database Management"],
        "work_experience": "Fresher"
    }
]

for candidate in test_candidates:
    print("\nCandidate:", candidate["name"])

    results = search_internships(candidate, top_k=5)

    for result in results:
        print(
            result["title"],
            "| Score:",
            result["similarity_score"]
        )