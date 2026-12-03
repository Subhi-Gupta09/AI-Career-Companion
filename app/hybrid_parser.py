from .regex_parser import parse_resume as regex_parse
from .llm_parser import parse_resume as llm_parse


def merge_lists(regex_value, llm_value):
    """Combine list, string and nested extraction results."""

    combined = []

    for value in [regex_value, llm_value]:

        if isinstance(value, str):
            value = [value]

        if isinstance(value, list):
            for item in value:
                if item and item not in combined:
                    combined.append(item)

        elif isinstance(value, dict):
            combined.append(value)

    return combined


def get_value(regex_data, llm_data, regex_key, llm_key):
    return (
        regex_data.get(regex_key)
        or llm_data.get(llm_key)
    )


def parse_resume_hybrid(resume_text):

    # Step 1: Regex parsing
    regex_data = regex_parse(resume_text)

    # Step 2: Gemini parsing
    try:
        llm_data = llm_parse(resume_text)

        if not isinstance(llm_data, dict):
            llm_data = {}

    except Exception as error:
        print(f"Gemini resume parsing unavailable: {error}")
        llm_data = {}

    # Step 3: Merge all extracted information
    result = {
        "name": get_value(
            regex_data, llm_data, "name", "Name"
        ),

        "email": get_value(
            regex_data, llm_data, "email", "Email"
        ),

        "phone": get_value(
            regex_data, llm_data, "phone", "Phone"
        ),

        "technical_skills": merge_lists(
            regex_data.get("technical_skills"),
            llm_data.get("Skills")
        ),

        "programming_languages": merge_lists(
            regex_data.get("programming_languages"),
            llm_data.get("Programming_Languages")
        ),

        "developer_tools": merge_lists(
            regex_data.get("developer_tools"),
            llm_data.get("Developer_Tools")
        ),

        "frameworks": merge_lists(
            regex_data.get("frameworks"),
            llm_data.get("Frameworks")
        ),

        "soft_skills": merge_lists(
            regex_data.get("soft_skills"),
            llm_data.get("Soft_Skills")
        ),

        "education": merge_lists(
            regex_data.get("education"),
            llm_data.get("Education")
        ),

        "work_experience": merge_lists(
            regex_data.get("work_experience"),
            llm_data.get("Experience")
        ),

        "experience": merge_lists(
            regex_data.get("experience"),
            llm_data.get("Experience")
        ),

        "projects": merge_lists(
            regex_data.get("projects"),
            llm_data.get("Projects")
        ),

        "certifications": merge_lists(
            regex_data.get("certifications"),
            llm_data.get("Certifications")
        ),

        "achievements": merge_lists(
            regex_data.get("achievements"),
            llm_data.get("Achievements")
        ),

        "summary": (
            regex_data.get("summary")
            or llm_data.get("Summary")
            or ""
        )
    }

    return result