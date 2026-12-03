import re
import json
from pathlib import Path
from pypdf import PdfReader
from docx import Document


# --------------------------------------------------
# SKILL DATABASE
# --------------------------------------------------

SKILL_CATEGORIES = {
    "programming_languages": [
        "Python", "Java", "C", "C++", "C#", "JavaScript",
        "TypeScript", "PHP", "R", "Ruby", "Go", "Kotlin",
        "Swift", "Dart", "SQL"
    ],

    "technical_skills": [
        "Data Analysis", "Machine Learning", "Deep Learning",
        "Artificial Intelligence", "Data Science", "NLP",
        "Data Visualization", "Statistics", "Data Structures",
        "Algorithms", "DBMS", "OOP", "Computer Networks",
        "Operating Systems", "REST API", "API Development",
        "Database Management", "Cloud Computing", "Cybersecurity",
        "Web Development", "Frontend Development", "Backend Development",
        "Problem Solving"
    ],

    "developer_tools": [
        "Git", "GitHub", "GitLab", "VS Code", "Visual Studio",
        "Postman", "Jupyter Notebook", "Google Colab",
        "Docker", "Kubernetes", "Linux", "Figma",
        "Power BI", "Tableau", "Excel", "Microsoft Excel",
        "MySQL Workbench", "pgAdmin", "Jira"
    ],

    "frameworks": [
        "FastAPI", "Django", "Flask", "React", "Angular",
        "Vue.js", "Node.js", "Express.js", "Next.js",
        "Bootstrap", "Tailwind CSS", "Pandas", "NumPy",
        "Matplotlib", "Seaborn", "Scikit-learn",
        "TensorFlow", "PyTorch", "Keras", "Spring Boot",
        "ASP.NET"
    ],

    "soft_skills": [
        "Communication", "Leadership", "Teamwork",
        "Problem Solving", "Critical Thinking",
        "Time Management", "Adaptability",
        "Decision Making", "Creativity",
        "Collaboration", "Analytical Thinking",
        "Presentation Skills", "Project Management",
        "Interpersonal Skills", "Attention to Detail",
        "Self Motivation", "Work Ethic"
    ]
}


# --------------------------------------------------
# BASIC EXTRACTION
# --------------------------------------------------

def extract_email(text):
    match = re.search(
        r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}',
        text
    )
    return match.group(0) if match else None


def extract_phone(text):
    match = re.search(
        r'(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)',
        text
    )
    return match.group(0) if match else None


def extract_name(text):
    lines = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    for line in lines[:8]:
        clean = re.sub(
            r'^(name|candidate name)\s*:\s*',
            '',
            line,
            flags=re.IGNORECASE
        )

        if (
            len(clean.split()) <= 5
            and re.fullmatch(r"[A-Za-z][A-Za-z .'-]+", clean)
            and not re.search(
                r"resume|curriculum|email|phone|mobile|linkedin|github",
                clean,
                re.IGNORECASE
            )
        ):
            return clean.strip()

    return None


# --------------------------------------------------
# SKILL EXTRACTION
# --------------------------------------------------

def find_skills(text, skill_list):
    found = []

    for skill in skill_list:
        pattern = r'(?<![A-Za-z0-9])' + re.escape(skill) + r'(?![A-Za-z0-9])'

        if re.search(pattern, text, re.IGNORECASE):
            found.append(skill)

    return found


def extract_skills(text):
    return find_skills(
        text,
        SKILL_CATEGORIES["technical_skills"]
        + SKILL_CATEGORIES["programming_languages"]
        + SKILL_CATEGORIES["frameworks"]
    )


def extract_programming_languages(text):
    return find_skills(
        text,
        SKILL_CATEGORIES["programming_languages"]
    )


def extract_developer_tools(text):
    return find_skills(
        text,
        SKILL_CATEGORIES["developer_tools"]
    )


def extract_frameworks(text):
    return find_skills(
        text,
        SKILL_CATEGORIES["frameworks"]
    )


def extract_soft_skills(text):
    return find_skills(
        text,
        SKILL_CATEGORIES["soft_skills"]
    )


# --------------------------------------------------
# RESUME SECTION EXTRACTION
# --------------------------------------------------

SECTION_HEADINGS = {
    "education": [
        "education", "academic background", "educational qualifications",
        "academic qualifications"
    ],
    "work_experience": [
        "experience", "work experience", "professional experience",
        "employment history", "internship experience", "internships"
    ],
    "projects": [
        "projects", "academic projects", "personal projects",
        "key projects", "project experience"
    ],
    "certifications": [
        "certifications", "certificates", "licenses",
        "courses and certifications", "certification"
    ],
    "achievements": [
        "achievements", "awards", "honors", "honours",
        "accomplishments", "awards and achievements"
    ],
    "summary": [
        "summary", "professional summary", "profile summary",
        "career objective", "objective", "about me",
        "professional profile"
    ]
}


def normalize_heading(line):
    return re.sub(
        r'[^a-z0-9 ]',
        '',
        line.lower()
    ).strip()


def extract_section(text, section_name):
    lines = text.splitlines()
    collected = []
    inside_section = False

    all_headings = {
        heading
        for headings in SECTION_HEADINGS.values()
        for heading in headings
    }

    target_headings = SECTION_HEADINGS[section_name]

    for line in lines:
        clean = line.strip()

        if not clean:
            continue

        # Check for heading and optional content after colon
        heading_part = clean.split(":", 1)[0]
        normalized = normalize_heading(heading_part)

        if normalized in all_headings:
            inside_section = normalized in target_headings

            if inside_section and ":" in clean:
                remaining = clean.split(":", 1)[1].strip()
                if remaining:
                    collected.append(remaining)

            continue

        # Also recognize common skill headings as section boundaries
        if normalized in [
            "skills", "technical skills", "key skills",
            "technical expertise", "tools", "technologies",
            "personal details", "contact", "references"
        ]:
            inside_section = False
            continue

        if inside_section:
            collected.append(clean)

    return collected


def extract_education(text):
    section_data = extract_section(text, "education")

    if section_data:
        return section_data

    # Fallback when the resume has no Education heading
    keywords = [
        "B.Tech", "B.E.", "BCA", "MCA", "B.Sc", "M.Sc",
        "MBA", "Bachelor", "Master", "University",
        "College", "Diploma", "Ph.D"
    ]

    return [
        line.strip()
        for line in text.splitlines()
        if any(
            keyword.lower() in line.lower()
            for keyword in keywords
        )
    ]


def extract_projects(text):
    return extract_section(text, "projects")


def extract_work_experience(text):
    return extract_section(text, "work_experience")


def extract_certifications(text):
    return extract_section(text, "certifications")


def extract_achievements(text):
    return extract_section(text, "achievements")


def extract_summary(text):
    summary_lines = extract_section(text, "summary")

    if summary_lines:
        return " ".join(summary_lines)

    return ""


# --------------------------------------------------
# MAIN RESUME PARSER
# --------------------------------------------------

def parse_resume(text):
    if not isinstance(text, str):
        text = str(text or "")

    text = text.replace("\r", "\n")

    programming_languages = extract_programming_languages(text)
    developer_tools = extract_developer_tools(text)
    frameworks = extract_frameworks(text)
    technical_skills = extract_skills(text)

    return {
        "name": extract_name(text),
        "email": extract_email(text),
        "phone": extract_phone(text),

        "technical_skills": technical_skills,
        "programming_languages": programming_languages,
        "developer_tools": developer_tools,
        "frameworks": frameworks,
        "soft_skills": extract_soft_skills(text),

        "education": extract_education(text),
        "work_experience": extract_work_experience(text),
        "experience": extract_work_experience(text),
        "projects": extract_projects(text),
        "certifications": extract_certifications(text),
        "achievements": extract_achievements(text),
        "summary": extract_summary(text)
    }


# --------------------------------------------------
# PDF / DOCX TEXT EXTRACTION
# --------------------------------------------------

def read_resume(file_path):
    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError("Resume is not available.")

    if path.suffix.lower() == ".pdf":
        reader = PdfReader(str(path))
        text = "\n".join(
            page.extract_text() or ""
            for page in reader.pages
        )

    elif path.suffix.lower() == ".docx":
        document = Document(str(path))
        text = "\n".join(
            paragraph.text
            for paragraph in document.paragraphs
        )

    else:
        raise ValueError(
            "Only PDF and DOCX files are supported."
        )

    if not text.strip():
        raise ValueError(
            "No readable text found in the resume."
        )

    return text


# --------------------------------------------------
# TEST
# --------------------------------------------------

if __name__ == "__main__":
    try:
        file_path = "resume 5.pdf"
        resume_text = read_resume(file_path)
        result = parse_resume(resume_text)

        print(
            json.dumps(
                result,
                indent=4,
                ensure_ascii=False
            )
        )

    except (FileNotFoundError, ValueError) as error:
        print(f"Error: {error}")

    except Exception as error:
        print(f"Something went wrong: {error}")