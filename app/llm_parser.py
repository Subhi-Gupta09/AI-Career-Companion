import os
import json
import time
from datetime import date
from dotenv import load_dotenv
from google import genai

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

client = genai.Client(api_key=api_key) if api_key else None

MODEL_NAME = "gemini-3.5-flash-lite"


def parse_resume(resume_text):

    if not client:
        raise ValueError("GEMINI_API_KEY is missing.")

    prompt = f"""
You are an expert ATS resume parser.

Analyze the resume carefully and extract information
ONLY when it is actually present in the resume.

Return valid JSON only. Do not include markdown.

Use this exact JSON structure:

{{
    "Name": null,
    "Email": null,
    "Phone": null,
    "Skills": [],
    "Programming_Languages": [],
    "Developer_Tools": [],
    "Frameworks": [],
    "Soft_Skills": [],
    "Education": [],
    "Experience": [],
    "Projects": [],
    "Certifications": [],
    "Achievements": [],
    "Summary": ""
}}

EXTRACTION RULES:

1. Extract actual candidate contact information.
2. Extract technical skills.
3. Extract programming languages separately.
4. Extract developer tools.
5. Extract frameworks and libraries.
6. Extract soft skills only if mentioned.
7. Extract education details.
8. Extract work experience and internships.
9. Extract projects and technologies.
10. Extract certifications.
11. Extract achievements.
12. Extract existing professional summary.

IMPORTANT:
- Never invent information.
- Use empty arrays when unavailable.
- Use null for unavailable contact information.
- Return valid JSON only.

RESUME:
{resume_text}
"""

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt,
        config={"response_mime_type": "application/json"}
    )

    return json.loads(response.text)


def explain_matches(candidate_data, matching_internships):

    if not client:
        raise ValueError("GEMINI_API_KEY is missing.")

    prompt = f"""
You are an internship matching assistant.

Candidate Resume Data:
{json.dumps(candidate_data, indent=2)}

Retrieved Internships:
{json.dumps(matching_internships, indent=2)}

Analyze each retrieved internship.

Return valid JSON only:

{{
    "matches": [
        {{
            "internship_title": "Title",
            "company": "Company",
            "why_matched": "Reason for matching",
            "matching_skills": ["Python", "SQL"],
            "missing_skills": ["FastAPI"]
        }}
    ]
}}

Important:
- Use only provided candidate and internship data.
- Do not invent candidate skills or experience.
- Do not invent internship requirements.
"""

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt,
        config={"response_mime_type": "application/json"}
    )

    return json.loads(response.text)


# -------------------------------------------------
# HELPER FUNCTIONS FOR OFFLINE COVER LETTER
# -------------------------------------------------

def get_field(data, *keys):

    if not isinstance(data, dict):
        return None

    for key in keys:
        value = data.get(key)

        if value is not None and value != "":
            return value

    return None


def format_items(value):

    if not value:
        return []

    if isinstance(value, str):
        return [value]

    if isinstance(value, dict):
        return [
            f"{key}: {val}"
            for key, val in value.items()
            if val
        ]

    if isinstance(value, list):
        result = []

        for item in value:
            if isinstance(item, str):
                result.append(item)

            elif isinstance(item, dict):
                text = ", ".join(
                    f"{key}: {val}"
                    for key, val in item.items()
                    if val
                )
                if text:
                    result.append(text)

            elif item:
                result.append(str(item))

        return result

    return [str(value)]


def generate_fallback_cover_letter(candidate_data, internship_data):

    name = get_field(
        candidate_data, "Name", "name", "full_name"
    ) or "Candidate"

    email = get_field(
        candidate_data, "Email", "email"
    )

    title = get_field(
        internship_data, "title", "internship_title"
    ) or "Internship Position"

    company = get_field(
        internship_data, "company", "company_name"
    ) or "the organization"

    skills = format_items(
        get_field(
            candidate_data,
            "Skills",
            "technical_skills",
            "skills"
        )
    )

    projects = format_items(
        get_field(candidate_data, "Projects", "projects")
    )

    education = format_items(
        get_field(candidate_data, "Education", "education")
    )

    experience = format_items(
        get_field(candidate_data, "Experience", "experience",
                  "work_experience")
    )

    today = date.today().strftime("%d %B %Y")

    letter = f"""Date: {today}

To,
Hiring Manager
{company}

Subject: Application for {title}

Dear Hiring Manager,

I am writing to express my interest in the {title} position at {company}.

I am enthusiastic about this opportunity and would like to apply my knowledge and capabilities in a professional working environment.

"""

    if education:
        letter += "ACADEMIC BACKGROUND:\n"
        for item in education[:3]:
            letter += f"- {item}\n"
        letter += "\n"

    if skills:
        letter += "RELEVANT SKILLS:\n"
        letter += (
            "My resume highlights the following relevant skills: "
            + ", ".join(skills[:12]) + ".\n\n"
        )

    if projects:
        letter += "PROJECT EXPERIENCE:\n"
        for item in projects[:3]:
            letter += f"- {item}\n"
        letter += "\n"

    if experience:
        letter += "RELEVANT EXPERIENCE:\n"
        for item in experience[:3]:
            letter += f"- {item}\n"
        letter += "\n"

    letter += f"""I would appreciate the opportunity to discuss how my background and skills align with the requirements of the {title} internship.

Thank you for your time and consideration. I look forward to hearing from you.

Sincerely,
{name}
"""

    if email:
        letter += f"\nEmail: {email}"

    return letter


# -------------------------------------------------
# FINAL COVER LETTER GENERATOR
# GEMINI RETRY + AUTOMATIC OFFLINE FALLBACK
# -------------------------------------------------

def generate_cover_letter(candidate_data, internship_data):

    prompt = f"""
You are a professional cover letter writer.

Candidate Resume Data:
{json.dumps(candidate_data, indent=2)}

Selected Internship Details:
{json.dumps(internship_data, indent=2)}

Write a personalized professional cover letter.

Instructions:
- Use actual candidate skills and qualifications.
- Mention relevant projects and education.
- Include internship title and company name.
- Do not invent skills, achievements or experience.
- Use natural professional language.
- Include date, company name and subject.
- Include greeting, introduction, relevant skills,
  projects and a strong closing.
- Return only the cover letter text.
"""

    # No API key: directly use offline fallback
    if not client:
        return generate_fallback_cover_letter(
            candidate_data, internship_data
        )

    # Maximum 3 attempts
    for attempt in range(3):

        try:
            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=prompt
            )

            if response and response.text and response.text.strip():
                return response.text.strip()

            raise ValueError("Gemini returned an empty response.")

        except Exception as error:

            error_message = str(error).lower()

            print(
                f"Cover letter Gemini attempt {attempt + 1} failed: "
                f"{error}"
            )

            retryable = any(
                code in error_message
                for code in [
                    "503", "429", "500", "502", "504",
                    "unavailable", "high demand",
                    "resource exhausted", "timeout"
                ]
            )

            if retryable and attempt < 2:
                time.sleep(2 * (attempt + 1))
                continue

            break

    # Gemini failed: generate letter without external API
    print("Using offline cover letter fallback.")

    return generate_fallback_cover_letter(
        candidate_data, internship_data
    )
def analyze_skill_gap(candidate_data, internship_data):

    import re

    def clean_skill(skill):
        return re.sub(
            r"[^a-z0-9+#.]",
            "",
            str(skill).lower().strip()
        )

    def get_list(value):
        if isinstance(value, list):
            return [str(x).strip() for x in value if x]
        if isinstance(value, str):
            return [
                x.strip()
                for x in re.split(r"[,;\n]", value)
                if x.strip()
            ]
        return []

    def local_fallback():

        candidate_skills = []

        skill_fields = [
            "technical_skills",
            "programming_languages",
            "tools",
            "frameworks",
            "skills"
        ]

        for field in skill_fields:
            candidate_skills.extend(
                get_list(candidate_data.get(field, []))
            )

        # Remove duplicate skills
        candidate_skills = list(dict.fromkeys(candidate_skills))

        candidate_text = json.dumps(
            candidate_data,
            ensure_ascii=False
        ).lower()

        required_skills = get_list(
            internship_data.get("required_skills", [])
        )

        preferred_skills = get_list(
            internship_data.get("preferred_skills", [])
        )

        all_skills = list(dict.fromkeys(
            required_skills + preferred_skills
        ))

        matched = []
        partial = []
        missing = []

        candidate_normalized = [
            clean_skill(skill) for skill in candidate_skills
        ]

        for skill in all_skills:

            normalized = clean_skill(skill)

            if not normalized:
                continue

            if (
                normalized in candidate_normalized
                or normalized in re.sub(
                    r"[^a-z0-9+#.]",
                    "",
                    candidate_text
                )
            ):
                matched.append(skill)

            else:
                tokens = [
                    token for token in re.findall(
                        r"[a-z0-9+#.]+",
                        skill.lower()
                    )
                    if len(token) > 1
                ]

                text_tokens = set(
                    re.findall(r"[a-z0-9+#.]+", candidate_text)
                )

                overlap = sum(
                    1 for token in tokens
                    if token in text_tokens
                )

                if tokens and overlap / len(tokens) >= 0.5:
                    partial.append(skill)
                else:
                    missing.append(skill)

        recommendations = []

        for skill in missing:
            priority = (
                "High" if skill in required_skills
                else "Medium"
            )

            recommendations.append({
                "skill": skill,
                "priority": priority,
                "action": (
                    f"Learn {skill} and build a practical project "
                    "to demonstrate your knowledge."
                )
            })

        for skill in partial:
            recommendations.append({
                "skill": skill,
                "priority": "Medium",
                "action": (
                    f"Improve your knowledge of {skill} "
                    "through practice and projects."
                )
            })

        if not all_skills:
            readiness = "Internship skill requirements were not available."
        elif not missing and not partial:
            readiness = "All listed internship skills were found in the resume."
        else:
            readiness = (
                f"{len(matched)} skills matched, "
                f"{len(partial)} partially matched, and "
                f"{len(missing)} skills missing."
            )

        return {
            "internship_title": internship_data.get("title", ""),
            "company": internship_data.get("company", ""),
            "candidate_skills": candidate_skills,
            "required_skills": required_skills,
            "preferred_skills": preferred_skills,
            "matched_skills": matched,
            "partially_matched_skills": partial,
            "missing_skills": missing,
            "overall_analysis": (
                "This report was generated using the local Python "
                "fallback because the AI service was unavailable. "
                "Skill matching is based on resume text and may "
                "need manual verification."
            ),
            "recommendations": recommendations[:10],
            "readiness_summary": readiness,
            "analysis_mode": "local_fallback"
        }

    # Primary: Gemini AI
    if client:
        try:
            prompt = f"""
You are an expert AI Skill Gap Analysis Agent.

Analyze the candidate resume against the selected internship.

CANDIDATE RESUME DATA:
{json.dumps(candidate_data, indent=2)}

INTERNSHIP JOB DESCRIPTION:
{json.dumps(internship_data, indent=2)}

Classify skills into:
- matched_skills
- partially_matched_skills
- missing_skills

Do not invent candidate skills or experience.

Return valid JSON only:
{{
    "internship_title": "",
    "company": "",
    "candidate_skills": [],
    "required_skills": [],
    "preferred_skills": [],
    "matched_skills": [],
    "partially_matched_skills": [],
    "missing_skills": [],
    "overall_analysis": "",
    "recommendations": [
        {{
            "skill": "",
            "priority": "High",
            "action": ""
        }}
    ],
    "readiness_summary": ""
}}

Use only the provided information.
"""

            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=prompt,
                config={"response_mime_type": "application/json"}
            )

            result = json.loads(response.text)
            result["analysis_mode"] = "gemini"
            return result

        except Exception as error:
            print(
                f"Gemini unavailable. Using local fallback: {error}"
            )

    # Fallback: Local Python analysis
    return local_fallback()