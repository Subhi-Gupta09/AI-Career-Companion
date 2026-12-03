import json
import re

from app.llm_parser import client


# -------------------------------------------------
# 1. GEMINI PRIMARY -> SECONDARY -> LOCAL FALLBACK
# -------------------------------------------------

PRIMARY_MODEL = "gemini-3.5-flash-lite"
SECONDARY_MODEL = "gemini-2.5-flash"


def call_gemini(prompt):
    """Try primary Gemini, then secondary Gemini."""

    if client is None:
        print("Gemini client unavailable. Using local fallback.")
        return None

    models = [PRIMARY_MODEL, SECONDARY_MODEL]

    for model in models:
        try:
            print(f"Trying Gemini model: {model}")

            response = client.models.generate_content(
                model=model,
                contents=prompt
            )

            result = getattr(response, "text", None)

            if result and result.strip():
                print(f"Gemini response received from {model}")
                return result.strip()

            print(f"Empty response from {model}")

        except Exception as error:
            print(f"{model} failed: {error}")

    print("Both Gemini models failed. Using local fallback.")
    return None



# -------------------------------------------------
# 2. COMMON HELPER FUNCTIONS
# -------------------------------------------------

def format_resume_context(resume_data):
    if not resume_data:
        return "No resume information available."

    if isinstance(resume_data, str):
        return resume_data

    return json.dumps(
        resume_data,
        indent=2,
        ensure_ascii=False,
        default=str
    )


def get_resume_skills(resume_data):
    """Extract skills from common resume parser formats."""

    if not isinstance(resume_data, dict):
        return []

    skills = (
        resume_data.get("technical_skills")
        or resume_data.get("skills")
        or []
    )

    if isinstance(skills, str):
        skills = re.split(r"[,;\n]", skills)

    if not isinstance(skills, list):
        return []

    return list(dict.fromkeys(
        str(skill).strip()
        for skill in skills
        if str(skill).strip()
    ))


def parse_json_response(result):
    """Handle JSON responses with optional Markdown code fences."""

    if not result:
        return None

    cleaned = result.strip()

    cleaned = re.sub(
        r"^```(?:json)?\s*",
        "",
        cleaned,
        flags=re.IGNORECASE
    )

    cleaned = re.sub(r"\s*```$", "", cleaned)

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Try extracting a JSON object.
    start = cleaned.find("{")
    end = cleaned.rfind("}")

    if start != -1 and end > start:
        try:
            return json.loads(cleaned[start:end + 1])
        except json.JSONDecodeError:
            pass

    return None


def local_role_recommendations(resume_data):
    """Generate basic role recommendations without AI."""

    skills = get_resume_skills(resume_data)
    skill_text = " ".join(skills).lower()

    role_database = [
        {
            "role": "Data Analyst",
            "keywords": ["sql", "excel", "power bi", "tableau", "python"],
            "missing": ["SQL", "Excel", "Power BI", "Statistics"],
            "reason": "Suitable for candidates interested in data analysis."
        },
        {
            "role": "Python Developer",
            "keywords": ["python", "fastapi", "django", "flask"],
            "missing": ["Python", "FastAPI", "SQL", "REST APIs"],
            "reason": "Suitable for candidates interested in Python development."
        },
        {
            "role": "Frontend Developer",
            "keywords": ["html", "css", "javascript", "react"],
            "missing": ["HTML", "CSS", "JavaScript", "React"],
            "reason": "Suitable for candidates interested in frontend development."
        },
        {
            "role": "Backend Developer",
            "keywords": ["python", "java", "node", "sql", "api"],
            "missing": ["Programming", "SQL", "REST APIs", "Backend frameworks"],
            "reason": "Suitable for candidates interested in backend development."
        },
        {
            "role": "Machine Learning Intern",
            "keywords": ["python", "machine learning", "pandas", "numpy"],
            "missing": ["Python", "Statistics", "Pandas", "Machine Learning"],
            "reason": "Suitable for candidates interested in AI and machine learning."
        }
    ]

    recommendations = []

    for item in role_database:
        matched = [
            skill for skill in skills
            if any(
                keyword in skill.lower()
                for keyword in item["keywords"]
            )
        ]

        percentage = min(
            95,
            30 + len(matched) * 15
        )

        missing = [
            skill for skill in item["missing"]
            if skill.lower() not in skill_text
        ]

        recommendations.append({
            "role": item["role"],
            "match_percentage": percentage,
            "matching_skills": matched,
            "missing_skills": missing,
            "reason": item["reason"]
        })

    recommendations.sort(
        key=lambda item: item["match_percentage"],
        reverse=True
    )

    return {
        "roles": recommendations,
        "strongest_skills": skills[:10],
        "overall_summary": (
            "These are basic rule-based recommendations generated "
            "from the available resume skills. AI analysis was unavailable."
        ),
        "analysis_mode": "local_fallback"
    }


# -------------------------------------------------
# 3. RECOMMEND INTERVIEW ROLES
# -------------------------------------------------

def recommend_roles(resume_data):

    resume = format_resume_context(resume_data)

    prompt = f"""
You are an expert career guidance assistant.

Analyze this candidate's resume:

{resume}

Recommend 5 suitable job or internship roles.

For each role include:
- role
- match_percentage
- matching_skills
- missing_skills
- reason

Also provide:
- strongest_skills
- overall_summary

Return valid JSON only.
"""

    result = call_gemini(prompt)
    data = parse_json_response(result)

    if isinstance(data, dict) and isinstance(data.get("roles"), list):
        return data

    return local_role_recommendations(resume_data)


# -------------------------------------------------
# 4. GENERATE INTERVIEW QUESTIONS
# -------------------------------------------------

def generate_interview_questions(
    resume_data,
    role,
    question_type="Technical",
    count=10
):

    count = max(1, min(int(count), 20))
    question_type = (
        question_type
        if question_type in ["Technical", "HR"]
        else "Technical"
    )

    resume = format_resume_context(resume_data)

    prompt = f"""
You are an experienced interview coach.

Candidate resume:
{resume}

Selected role: {role}
Question type: {question_type}
Number of questions: {count}

Generate personalized interview questions.

For every question include:
- question
- topic
- difficulty
- answer_guidance

Return valid JSON only in this format:

{{
  "role": "{role}",
  "question_type": "{question_type}",
  "questions": [
    {{
      "question": "Question text",
      "topic": "Topic",
      "difficulty": "Beginner",
      "answer_guidance": "Guidance"
    }}
  ]
}}
"""

    result = call_gemini(prompt)
    data = parse_json_response(result)

    if isinstance(data, dict) and isinstance(data.get("questions"), list):
        data["role"] = role
        data["question_type"] = question_type
        return data

    # Local question fallback
    if question_type == "Technical":
        templates = [
            ("Explain the main skills required for this role.", "Core Skills"),
            ("Explain one project mentioned in your resume.", "Projects"),
            ("What challenges did you face while working on a project?", "Projects"),
            ("How do you debug an error in your code?", "Problem Solving"),
            ("Explain the concepts you have learned related to this role.", "Technical Concepts"),
            ("How would you approach a new technical task?", "Problem Solving"),
            ("Which tools and technologies have you used?", "Tools"),
            ("Explain one technical concept in simple language.", "Fundamentals"),
            ("What would you improve in your previous project?", "Projects"),
            ("How do you keep learning new technologies?", "Learning")
        ]
    else:
        templates = [
            ("Tell me about yourself.", "Introduction"),
            ("Why are you interested in this role?", "Motivation"),
            ("What are your strengths?", "Strengths"),
            ("What is one area you want to improve?", "Weaknesses"),
            ("Describe a challenge you faced and how you handled it.", "Problem Solving"),
            ("How do you manage deadlines?", "Time Management"),
            ("How do you work in a team?", "Teamwork"),
            ("Why should we select you?", "Self Assessment"),
            ("Where do you see yourself in the next few years?", "Career Goals"),
            ("Do you have any questions for the interviewer?", "Communication")
        ]

    questions = []

    for index in range(count):
        question, topic = templates[index % len(templates)]

        questions.append({
            "question": question,
            "topic": topic,
            "difficulty": "Beginner",
            "answer_guidance": (
                "Answer clearly and use examples from your own "
                "education, skills or projects."
            )
        })

    return {
        "role": role,
        "question_type": question_type,
        "questions": questions,
        "analysis_mode": "local_fallback"
    }


# -------------------------------------------------
# 5. ANSWER GUIDANCE
# -------------------------------------------------

def generate_answer_guidance(resume_data, role, question):

    resume = format_resume_context(resume_data)

    prompt = f"""
You are an interview preparation coach.

Candidate resume:
{resume}

Interview role: {role}
Interview question: {question}

Provide:
1. What the interviewer expects.
2. Important points to include.
3. A personalized sample answer based on the resume.
4. Tips to improve the answer.

Do not invent experience or skills.
Use simple, beginner-friendly language.
"""

    result = call_gemini(prompt)

    if result:
        return result

    skills = get_resume_skills(resume_data)

    return f"""
AI answer generation is unavailable right now.
Here is a simple structure to prepare your answer.

Interview role: {role}

Question: {question}

How to prepare:
1. Understand what the interviewer is asking.
2. Start with a direct answer.
3. Explain the concept using simple language.
4. Connect it with your education or project experience.
5. Give a practical example if possible.

Skills found in your resume: {", ".join(skills) if skills else "No extracted skills available"}

Important: Use only your actual knowledge and experience.
"""


# -------------------------------------------------
# 6. PREPARATION ROADMAP
# -------------------------------------------------

def generate_preparation_roadmap(resume_data, role):

    resume = format_resume_context(resume_data)

    prompt = f"""
You are a career preparation mentor.

Candidate resume:
{resume}

Target role: {role}

Create a practical 5-step interview preparation roadmap.

For each step include:
- title
- description
- topics_to_learn
- practice_task

Focus on existing skills and skill gaps.
Return valid JSON only.
"""

    result = call_gemini(prompt)
    data = parse_json_response(result)

    if isinstance(data, dict) and isinstance(data.get("roadmap"), list):
        data["role"] = role
        return data

    skills = get_resume_skills(resume_data)

    roadmap = [
        {
            "title": "Understand the Role",
            "description": f"Understand the responsibilities of a {role}.",
            "topics_to_learn": ["Role responsibilities", "Required skills"],
            "practice_task": "Read 3 job descriptions for this role."
        },
        {
            "title": "Revise Technical Fundamentals",
            "description": "Revise the basic concepts related to your target role.",
            "topics_to_learn": skills[:8] or ["Programming fundamentals"],
            "practice_task": "Prepare short explanations of your technical skills."
        },
        {
            "title": "Prepare Your Projects",
            "description": "Learn to explain your projects clearly.",
            "topics_to_learn": ["Project objective", "Technology used", "Challenges"],
            "practice_task": "Explain one project in 2 minutes."
        },
        {
            "title": "Practice Interview Questions",
            "description": "Practice technical and HR interview questions.",
            "topics_to_learn": ["Technical questions", "HR questions"],
            "practice_task": "Practice answering 10 questions aloud."
        },
        {
            "title": "Mock Interview and Revision",
            "description": "Improve confidence and communication.",
            "topics_to_learn": ["Communication", "Problem solving", "Revision"],
            "practice_task": "Complete one mock interview and review your answers."
        }
    ]

    return {
        "role": role,
        "roadmap": roadmap,
        "analysis_mode": "local_fallback"
    }


# -------------------------------------------------
# 7. INTERVIEW CHAT
# -------------------------------------------------

def interview_chat(
    resume_data,
    message,
    role=None,
    history=None,
    document_text=None
):

    resume = format_resume_context(resume_data)

    history_text = ""

    if history:
        history_text = "\n".join(
            f"{item.get('role', 'user')}: {item.get('content', '')}"
            for item in history[-10:]
            if isinstance(item, dict)
        )

    prompt = f"""
You are an AI Interview Preparation Assistant.

CANDIDATE RESUME:
{resume}

SELECTED ROLE:
{role or "Not selected"}

UPLOADED DOCUMENT CONTENT:
{document_text or "No document uploaded"}

RECENT CONVERSATION:
{history_text}

CANDIDATE'S MESSAGE:
{message}

Instructions:
- Answer according to the candidate's resume.
- Recommend suitable roles when asked.
- Give personalized interview preparation advice.
- Explain technical concepts in simple language.
- Help with technical and HR interviews.
- Use uploaded document content when relevant.
- Never invent candidate qualifications or experience.
- Clearly mention when information is missing.
"""

    result = call_gemini(prompt)

    if result:
        return result

    skills = get_resume_skills(resume_data)
    lower_message = message.lower()

    if any(word in lower_message for word in ["skill", "skills", "resume"]):
        return (
            "I am currently using local interview assistant mode.\n\n"
            f"Your extracted skills are: {', '.join(skills) if skills else 'Not available'}.\n\n"
            "You can ask me to practice technical questions, prepare for HR "
            "interviews, or explain a concept."
        )

    if any(word in lower_message for word in ["introduce", "tell me about yourself"]):
        return (
            "For 'Tell me about yourself', prepare your answer in this order:\n"
            "1. Your name and education.\n"
            "2. Your important technical skills.\n"
            "3. One relevant project.\n"
            "4. The role you are interested in.\n\n"
            "Keep your answer clear and around 60-90 seconds."
        )

    return (
        f"I am in local interview assistant mode for {role or 'your interview'}.\n\n"
        "Try asking about your resume skills, interview questions, "
        "project explanation, HR preparation or a technical concept."
    )


# -------------------------------------------------
# 8. DOCUMENT QUESTION AND ANSWER
# -------------------------------------------------

def document_question_answer(document_text, question, resume_data=None):

    resume = format_resume_context(resume_data or {})

    prompt = f"""
You are a document-based interview preparation assistant.

DOCUMENT CONTENT:
{document_text}

CANDIDATE RESUME:
{resume}

USER QUESTION:
{question}

Answer using the uploaded document as the primary source.
If the answer is not available in the document, clearly mention that.
Keep the explanation clear and useful for interview preparation.
"""

    result = call_gemini(prompt)

    if result:
        return result

    # Basic local document search fallback
    if not document_text or not document_text.strip():
        return "The uploaded document does not contain readable text."

    sentences = re.split(
        r"(?<=[.!?])\s+|\n+",
        document_text
    )

    keywords = [
        word.lower()
        for word in re.findall(r"\b\w+\b", question)
        if len(word) > 2
    ]

    scored_sentences = []

    for sentence in sentences:
        sentence_lower = sentence.lower()

        score = sum(
            1 for keyword in keywords
            if keyword in sentence_lower
        )

        if score > 0:
            scored_sentences.append((score, sentence.strip()))

    scored_sentences.sort(
        key=lambda item: item[0],
        reverse=True
    )

    relevant = [
        sentence
        for _, sentence in scored_sentences[:5]
        if sentence
    ]

    if relevant:
        return (
            "AI document analysis is unavailable. "
            "These relevant passages were found in your document:\n\n"
            + "\n".join(f"- {item}" for item in relevant)
        )

    return (
        "I could not find a clear answer to this question "
        "in the uploaded document."
    )