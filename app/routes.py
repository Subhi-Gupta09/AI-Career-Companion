from fastapi import APIRouter, Depends, HTTPException, Body, status, UploadFile, File
from sqlalchemy.orm import Session

import os
import tempfile
import json
import uuid 
from pathlib import Path

from pypdf import PdfReader
from docx import Document

from app.auth import hash_password, verify_password, create_access_token
from app.database import get_db
from app.models import (
    Student,
    Resume,
    ResumeCustomization,
    ChatSession,
    ChatMessage,
    InternshipApplication
)
from app.interview_prep import (
    recommend_roles,
    generate_interview_questions,
    generate_answer_guidance,
    generate_preparation_roadmap,
    interview_chat,
    document_question_answer
)
from app.dependencies import get_current_user
from app.hybrid_parser import parse_resume_hybrid as parse_resume
from app.regex_parser import parse_resume as parse_resume_regex
from app.matching import search_internships
from app.llm_parser import (
    explain_matches,
    generate_cover_letter,
    analyze_skill_gap
)
from app.product_rag import initialize_rag, retrieve_context, generate_answer

from app.schemas import (
    UserRegister,
    UserResponse,
    UserLogin,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    ChangePasswordRequest,
    ProfileResponse,
    ProfileUpdate,
    ChatRequest
)

router = APIRouter()

# RAG system cache
rag_index = None
rag_chunks = None

# Resume parsing cache
parsed_resume_cache = {}
document_context_cache = {}


# 1. Register
@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_user(
    user_data: UserRegister,
    db: Session = Depends(get_db),
):
    existing_user = (
        db.query(Student)
        .filter(Student.email == user_data.email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    new_user = Student(
        full_name=user_data.full_name,
        email=user_data.email,
        password_hash=hash_password(user_data.password),
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


# 2. Login
@router.post("/login")
def login_user(
    user_data: UserLogin,
    db: Session = Depends(get_db),
):
    user = (
        db.query(Student)
        .filter(Student.email == user_data.email)
        .first()
    )

    if user is None or not verify_password(
        user_data.password,
        user.password_hash,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    access_token = create_access_token(user.id)

    return {
        "access_token": access_token,
        "token_type": "bearer",
    }


# 3. Get Profile
@router.get("/profile", response_model=ProfileResponse)
def get_profile(
    current_user: Student = Depends(get_current_user),
):
    return current_user


# 4. Update Profile
@router.put("/profile", response_model=ProfileResponse)
def update_profile(
    profile_data: ProfileUpdate,
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.full_name = profile_data.full_name
    current_user.phone = profile_data.phone
    current_user.college = profile_data.college
    current_user.degree = profile_data.degree
    current_user.branch = profile_data.branch
    current_user.graduation_year = profile_data.graduation_year
    current_user.cgpa = profile_data.cgpa

    db.commit()
    db.refresh(current_user)

    return current_user


# 5. Upload Resume and Match Internships
@router.post("/resume/upload")
def upload_resume(
    file: UploadFile = File(...),
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename.lower().endswith((".pdf", ".docx")):
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are allowed",
        )

    content = file.file.read()
    extracted_text = ""

    try:
        if file.filename.lower().endswith(".pdf"):
            with tempfile.NamedTemporaryFile(
                delete=False, suffix=".pdf"
            ) as temp_file:
                temp_file.write(content)
                temp_path = temp_file.name

            try:
                reader = PdfReader(temp_path)
                extracted_text = "\n".join(
                    page.extract_text() or "" for page in reader.pages
                )
            finally:
                if os.path.exists(temp_path):
                    os.remove(temp_path)

        else:
            with tempfile.NamedTemporaryFile(
                delete=False, suffix=".docx"
            ) as temp_file:
                temp_file.write(content)
                temp_path = temp_file.name

            try:
                document = Document(temp_path)
                extracted_text = "\n".join(
                    paragraph.text for paragraph in document.paragraphs
                )
            finally:
                if os.path.exists(temp_path):
                    os.remove(temp_path)

        if not extracted_text.strip():
            raise HTTPException(
                status_code=400,
                detail="No readable text found in the resume",
            )

        # Hybrid Resume Parsing
        parsed_data = parse_resume(extracted_text)

        # Initial Internship Matching
        matching_results = search_internships(
            parsed_data,
            top_k=5
        )

        # Save Resume in Database
        resume = Resume(
            student_id=current_user.id,
            file_name=file.filename,
            extracted_text=extracted_text,
        )

        db.add(resume)
        db.commit()
        db.refresh(resume)

        parsed_resume_cache[resume.id] = parsed_data

        # Optional Gemini Match Explanation
        try:
            match_explanations = explain_matches(
                parsed_data,
                matching_results
            )

            if not isinstance(match_explanations, dict):
                match_explanations = {
                    "matches": [],
                    "message": "AI explanations could not be generated."
                }

        except Exception as error:
            print(f"Gemini match explanation unavailable: {error}")

            match_explanations = {
                "matches": [],
                "message": (
                    "AI explanations are temporarily unavailable. "
                    "Internship matching results are still available."
                )
            }

        return {
            "message": "Resume uploaded and parsed successfully",
            "resume_id": resume.id,
            "file_name": resume.file_name,
            "extracted_text": extracted_text,
            "parsed_data": parsed_data,
            "matching_internships": matching_results,
            "match_explanations": match_explanations,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Resume processing failed: {str(exc)}",
        )

    finally:
        file.file.close()


# 6. Get All Uploaded Resumes of Logged-in User
@router.get("/resumes")
def get_user_resumes(
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resumes = (
        db.query(Resume)
        .filter(Resume.student_id == current_user.id)
        .order_by(Resume.uploaded_at.desc())
        .all()
    )

    resume_list = []

    for resume in resumes:
        if resume.id in parsed_resume_cache:
            parsed_data = parsed_resume_cache[resume.id]

        else:
            try:
                parsed_data = parse_resume_regex(resume.extracted_text)

                if not isinstance(parsed_data, dict):
                    parsed_data = {}

            except Exception as error:
                print(f"Resume parsing unavailable: {error}")
                parsed_data = {}

            parsed_resume_cache[resume.id] = parsed_data

        resume_list.append({
            "resume_id": resume.id,
            "file_name": resume.file_name,
            "extracted_text": resume.extracted_text,
            "parsed_data": parsed_data,
            "uploaded_at": (
                resume.uploaded_at.isoformat()
                if resume.uploaded_at else None
            )
        })

    return {
        "message": "Resumes fetched successfully",
        "total": len(resume_list),
        "resumes": resume_list
    }

# ==================== RESUME ATS ANALYSIS ====================

@router.get("/resume/ats/{resume_id}")
def analyze_resume_ats(
    resume_id: int,
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume = (
        db.query(Resume)
        .filter(
            Resume.id == resume_id,
            Resume.student_id == current_user.id
        )
        .first()
    )

    if not resume:
        raise HTTPException(
            status_code=404,
            detail="Resume not found"
        )

    text = resume.extracted_text or ""
    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="Resume has no readable text"
        )

    candidate = parsed_resume_cache.get(resume.id)

    if not candidate:
        candidate = parse_resume(text)
        if not isinstance(candidate, dict):
            candidate = {}
        parsed_resume_cache[resume.id] = candidate

    content = text.lower()

    checks = [
        {
            "name": "Contact Information",
            "weight": 15,
            "found": bool(
                candidate.get("email")
                or "@" in text
            ) and bool(
                candidate.get("phone")
                or __import__("re").search(r"\b\d{10}\b", text)
            ),
            "suggestion": "Add a valid email address and phone number."
        },
        {
            "name": "Professional Summary",
            "weight": 10,
            "found": bool(
                candidate.get("summary")
                or __import__("re").search(
                    r"\b(summary|objective|profile)\b", content
                )
            ),
            "suggestion": "Add a short professional summary describing your background and career goals."
        },
        {
            "name": "Education",
            "weight": 15,
            "found": bool(candidate.get("education")) or bool(
                __import__("re").search(
                    r"\b(education|academic|university|college|degree)\b",
                    content
                )
            ),
            "suggestion": "Include your degree, college, and graduation year."
        },
        {
            "name": "Skills",
            "weight": 20,
            "found": bool(
                candidate.get("technical_skills")
                or candidate.get("programming_languages")
                or candidate.get("developer_tools")
                or candidate.get("frameworks")
            ),
            "suggestion": "Add relevant technical skills and tools you genuinely know."
        },
        {
            "name": "Projects",
            "weight": 15,
            "found": bool(candidate.get("projects")) or "project" in content,
            "suggestion": "Describe your projects, your contribution, and the technologies you actually used."
        },
        {
            "name": "Work Experience",
            "weight": 15,
            "found": bool(candidate.get("work_experience")) or bool(
                __import__("re").search(
                    r"\b(experience|internship|employment)\b", content
                )
            ),
            "suggestion": "Add internship, work, or relevant practical experience if you have it."
        },
        {
            "name": "Certifications",
            "weight": 5,
            "found": bool(candidate.get("certifications")) or "certification" in content,
            "suggestion": "Include relevant certifications you have completed."
        },
        {
            "name": "Quantifiable Achievements",
            "weight": 5,
            "found": bool(
                __import__("re").search(
                    r"\b\d+\s*(%|percent|users|projects|months|years)\b",
                    content
                )
            ),
            "suggestion": "Where accurate, include measurable results such as percentages, numbers, or project outcomes."
        },
    ]

    score = sum(
        item["weight"] for item in checks if item["found"]
    )

    missing_sections = [
        item["name"] for item in checks if not item["found"]
    ]

    suggestions = [
        item["suggestion"] for item in checks if not item["found"]
    ]

    if score >= 80:
        rating = "Excellent"
    elif score >= 60:
        rating = "Good"
    elif score >= 40:
        rating = "Needs Improvement"
    else:
        rating = "Needs Attention"

    return {
        "resume_id": resume.id,
        "file_name": resume.file_name,
        "ats_score": score,
        "rating": rating,
        "completed_sections": [
            item["name"] for item in checks if item["found"]
        ],
        "missing_sections": missing_sections,
        "section_analysis": checks,
        "suggestions": suggestions,
        "note": "This is a general resume-quality score, not a guarantee of passing any employer's ATS."
    }



# 7. Match Internships Using a Selected Saved Resume
@router.post("/match-resume/{resume_id}")
def match_saved_resume(
    resume_id: int,
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume = (
        db.query(Resume)
        .filter(
            Resume.id == resume_id,
            Resume.student_id == current_user.id
        )
        .first()
    )

    if not resume:
        raise HTTPException(
            status_code=404,
            detail="Resume not found"
        )

    try:
        candidate_data = parsed_resume_cache.get(resume.id)

        if not candidate_data:
            candidate_data = parse_resume_regex(
                resume.extracted_text
            )

            if not isinstance(candidate_data, dict):
                candidate_data = {}

            parsed_resume_cache[resume.id] = candidate_data

        if not candidate_data:
            raise ValueError(
                "Could not extract candidate data from this resume."
            )

        matching_results = search_internships(
            candidate_data,
            top_k=5
        )

        try:
            match_explanations = explain_matches(
                candidate_data,
                matching_results
            )

            if not isinstance(match_explanations, dict):
                match_explanations = {
                    "matches": [],
                    "message": "AI explanations could not be generated."
                }

        except Exception as error:
            print(f"Match explanation unavailable: {error}")

            match_explanations = {
                "matches": [],
                "message": "AI explanations are temporarily unavailable."
            }

        return {
            "message": "Internship matching completed successfully",
            "resume_id": resume.id,
            "file_name": resume.file_name,
            "parsed_data": candidate_data,
            "total_matches": len(matching_results),
            "matching_internships": matching_results,
            "match_explanations": match_explanations
        }

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Internship matching failed: {str(error)}"
        )


# ==================== 8. AI SKILL GAP ANALYSIS ====================

@router.post("/skill-gap-analysis/{resume_id}/{internship_id}")
def skill_gap_analysis(
    resume_id: int,
    internship_id: int,
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        # Get selected resume of logged-in user
        resume = (
            db.query(Resume)
            .filter(
                Resume.id == resume_id,
                Resume.student_id == current_user.id
            )
            .first()
        )

        if not resume:
            raise HTTPException(
                status_code=404,
                detail="Resume not found"
            )

        # Get parsed candidate data
        candidate_data = parsed_resume_cache.get(resume.id)

        if not candidate_data:
            candidate_data = parse_resume(resume.extracted_text)

            if not isinstance(candidate_data, dict):
                raise ValueError(
                    "Could not extract candidate data from this resume."
                )

            parsed_resume_cache[resume.id] = candidate_data

        if not candidate_data:
            raise ValueError("Candidate resume data is empty.")

        # Load internship dataset
        dataset_path = (
            Path(__file__).resolve().parent / "internship_data.json"
        )

        with open(dataset_path, "r", encoding="utf-8") as file:
            internships = json.load(file)

        # Find selected internship
        selected_internship = next(
            (
                item for item in internships
                if item.get("id") == internship_id
            ),
            None
        )

        if not selected_internship:
            raise HTTPException(
                status_code=404,
                detail="Internship not found"
            )

        # Generate AI skill gap analysis
        analysis = analyze_skill_gap(
            candidate_data,
            selected_internship
        )

        if not isinstance(analysis, dict):
            raise ValueError(
                "AI returned an invalid skill gap analysis."
            )

        return {
            "message": "Skill gap analysis generated successfully",
            "resume_id": resume.id,
            "internship_id": internship_id,
            "analysis": analysis
        }

    except HTTPException:
        raise

    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail="Internship dataset not found"
        )

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=500,
            detail="Internship dataset contains invalid JSON"
        )

    except ValueError as error:
        raise HTTPException(
            status_code=503,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Skill gap analysis failed: {str(error)}"
        )


# ==================== INTERVIEW PREPARATION APIs ====================

def get_interview_resume_data(resume_id, current_user, db):
    """Get extracted resume data belonging to the logged-in student."""

    resume = (
        db.query(Resume)
        .filter(
            Resume.id == resume_id,
            Resume.student_id == current_user.id
        )
        .first()
    )

    if not resume:
        raise HTTPException(
            status_code=404,
            detail="Resume not found"
        )

    candidate_data = parsed_resume_cache.get(resume.id)

    if not candidate_data:
        if not resume.extracted_text:
            raise HTTPException(
                status_code=400,
                detail="Resume has no extracted text"
            )

        candidate_data = parse_resume(resume.extracted_text)
        parsed_resume_cache[resume.id] = candidate_data

    return candidate_data


@router.get("/interview-prep/roles/{resume_id}")
def get_recommended_roles(
    resume_id: int,
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    candidate_data = get_interview_resume_data(
        resume_id, current_user, db
    )

    return recommend_roles(candidate_data)


@router.post("/interview-prep/questions/{resume_id}")
def get_interview_questions(
    resume_id: int,
    data: dict = Body(...),
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    candidate_data = get_interview_resume_data(
        resume_id, current_user, db
    )

    role = data.get("role")
    question_type = data.get("question_type", "Technical")
    count = data.get("count", 10)

    if not role:
        raise HTTPException(
            status_code=400,
            detail="Role is required"
        )

    if question_type not in ["Technical", "HR"]:
        raise HTTPException(
            status_code=400,
            detail="Question type must be Technical or HR"
        )

    count = max(1, min(int(count), 20))

    return generate_interview_questions(
        candidate_data, role, question_type, count
    )


@router.post("/interview-prep/answer/{resume_id}")
def get_interview_answer_guidance(
    resume_id: int,
    data: dict = Body(...),
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    candidate_data = get_interview_resume_data(
        resume_id, current_user, db
    )

    role = data.get("role")
    question = data.get("question")

    if not role or not question:
        raise HTTPException(
            status_code=400,
            detail="Role and question are required"
        )

    answer = generate_answer_guidance(
        candidate_data, role, question
    )

    return {"answer_guidance": answer}


@router.post("/interview-prep/roadmap/{resume_id}")
def get_interview_roadmap(
    resume_id: int,
    data: dict = Body(...),
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    candidate_data = get_interview_resume_data(
        resume_id, current_user, db
    )

    role = data.get("role")

    if not role:
        raise HTTPException(
            status_code=400,
            detail="Role is required"
        )

    return generate_preparation_roadmap(candidate_data, role)


@router.post("/interview-prep/chat/{resume_id}")
def interview_preparation_chat(
    resume_id: int,
    data: dict = Body(...),
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    candidate_data = get_interview_resume_data(
        resume_id, current_user, db
    )

    message = data.get("message")

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Message is required"
        )

    answer = interview_chat(
        resume_data=candidate_data,
        message=message,
        role=data.get("role"),
        history=data.get("history"),
        document_text=data.get("document_text")
    )

    return {"response": answer}


# ==================== DOCUMENT UPLOAD AND Q&A ====================

@router.post("/interview-prep/document/upload")
def upload_interview_document(
    file: UploadFile = File(...),
    current_user: Student = Depends(get_current_user)
):
    filename = file.filename.lower()

    if not (
        filename.endswith(".pdf")
        or filename.endswith(".docx")
    ):
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported"
        )

    try:
        if filename.endswith(".pdf"):
            reader = PdfReader(file.file)
            document_text = "\n".join(
                page.extract_text() or ""
                for page in reader.pages
            )
        else:
            doc = Document(file.file)
            document_text = "\n".join(
                paragraph.text
                for paragraph in doc.paragraphs
            )

        if not document_text.strip():
            raise HTTPException(
                status_code=400,
                detail="No readable text found in document"
            )

        document_id = str(uuid.uuid4())

        document_context_cache[document_id] = {
            "student_id": current_user.id,
            "filename": file.filename,
            "text": document_text
        }

        return {
            "message": "Document uploaded and processed successfully",
            "document_id": document_id,
            "filename": file.filename
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Document processing failed: {str(error)}"
        )


@router.post("/interview-prep/document/{document_id}/ask")
def ask_document_question(
    document_id: str,
    data: dict = Body(...),
    current_user: Student = Depends(get_current_user)
):
    document = document_context_cache.get(document_id)

    if (
        not document
        or document["student_id"] != current_user.id
    ):
        raise HTTPException(
            status_code=404,
            detail="Document not found"
        )

    question = data.get("question")

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Question is required"
        )

    answer = document_question_answer(
        document_text=document["text"],
        question=question
    )

    return {
        "document_id": document_id,
        "question": question,
        "answer": answer
    }

    # 9. Get Available Internships
@router.get("/internships")
def get_internships():
    file_path = Path(__file__).resolve().parent / "internship_data.json"

    try:
        with open(file_path, "r", encoding="utf-8") as file:
            internships = json.load(file)

        return {
            "message": "Internships fetched successfully",
            "total": len(internships),
            "internships": internships
        }

    except FileNotFoundError:
        raise HTTPException(
            status_code=500,
            detail="Internship dataset not found"
        )

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=500,
            detail="Invalid internship dataset"
        )

        # 9A. Apply to Internship with Selected Resume

@router.post("/internship-applications")
def apply_to_internship(
    data: dict = Body(...),
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume_id = data.get("resume_id")
    internship_id = data.get("internship_id")

    if not resume_id or not internship_id:
        raise HTTPException(
            status_code=400,
            detail="resume_id and internship_id are required"
        )

    resume = db.query(Resume).filter(
        Resume.id == resume_id,
        Resume.student_id == current_user.id
    ).first()

    if not resume:
        raise HTTPException(
            status_code=404,
            detail="Resume not found"
        )

    # Load internship data
    internship_file = Path(__file__).resolve().parent / "internship_data.json"

    with open(internship_file, "r", encoding="utf-8") as file:
        internships = json.load(file)

    internship = next(
        (
            item for item in internships
            if str(item.get("id")) == str(internship_id)
        ),
        None
    )

    if not internship:
        raise HTTPException(
            status_code=404,
            detail="Internship not found"
        )

    # Prevent duplicate applications for the same resume
    existing = db.query(InternshipApplication).filter(
        InternshipApplication.student_id == current_user.id,
        InternshipApplication.resume_id == resume_id,
        InternshipApplication.internship_id == internship_id
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Already applied to this internship using this resume"
        )

    application = InternshipApplication(
        student_id=current_user.id,
        resume_id=resume_id,
        internship_id=internship_id,
        internship_title=internship.get("title", "Unknown Internship"),
        company_name=internship.get("company", ""),
        status="Applied"
    )

    db.add(application)
    db.commit()
    db.refresh(application)

    return {
        "message": "Application submitted successfully",
        "application_id": application.id,
        "resume_id": application.resume_id,
        "internship_id": application.internship_id,
        "internship_title": application.internship_title,
        "company_name": application.company_name,
        "status": application.status
    }


# 9B. Get Applications for Selected Resume

@router.get("/internship-applications/{resume_id}")
def get_internship_applications(
    resume_id: int,
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume = db.query(Resume).filter(
        Resume.id == resume_id,
        Resume.student_id == current_user.id
    ).first()

    if not resume:
        raise HTTPException(
            status_code=404,
            detail="Resume not found"
        )

    applications = db.query(InternshipApplication).filter(
        InternshipApplication.student_id == current_user.id,
        InternshipApplication.resume_id == resume_id
    ).order_by(
        InternshipApplication.applied_at.desc()
    ).all()

    return {
        "resume_id": resume_id,
        "total": len(applications),
        "applications": [
            {
                "application_id": app.id,
                "internship_id": app.internship_id,
                "internship_title": app.internship_title,
                "company_name": app.company_name,
                "status": app.status,
                "applied_at": app.applied_at
            }
            for app in applications
        ]
    }


# 10. Generate Personalized Cover Letter
@router.post("/generate-cover-letter/{internship_id}")
def create_cover_letter(
    internship_id: int,
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume = (
        db.query(Resume)
        .filter(Resume.student_id == current_user.id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )

    if not resume:
        raise HTTPException(
            status_code=404,
            detail="Please upload your resume first"
        )

    file_path = Path(__file__).resolve().parent / "internship_data.json"

    try:
        with open(file_path, "r", encoding="utf-8") as file:
            internships = json.load(file)

    except (FileNotFoundError, json.JSONDecodeError):
        raise HTTPException(
            status_code=500,
            detail="Internship dataset could not be loaded"
        )

    selected_internship = next(
        (item for item in internships if item["id"] == internship_id),
        None
    )

    if not selected_internship:
        raise HTTPException(
            status_code=404,
            detail="Internship not found"
        )

    try:
        candidate_data = parse_resume(resume.extracted_text)

        cover_letter = generate_cover_letter(
            candidate_data,
            selected_internship
        )

        if not cover_letter:
            raise HTTPException(
                status_code=500,
                detail="Cover letter generation failed"
            )

        saved_letter = ResumeCustomization(
            student_id=current_user.id,
            resume_id=resume.id,
            customized_resume=None,
            cover_letter=cover_letter
        )

        db.add(saved_letter)
        db.commit()
        db.refresh(saved_letter)

        return {
            "message": "Cover letter generated successfully",
            "internship_title": selected_internship["title"],
            "company": selected_internship["company"],
            "cover_letter": cover_letter
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Cover letter generation failed: {str(exc)}"
        )


# 11. Forgot Password
@router.post("/forgot-password")
def forgot_password(
    request: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    user = (
        db.query(Student)
        .filter(Student.email == request.email)
        .first()
    )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    return {
        "message": (
            "Password reset request received. "
            "Reset verification is not implemented yet."
        )
    }


# 12. Reset Password
@router.post("/reset-password")
def reset_password(
    request: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    user = (
        db.query(Student)
        .filter(Student.email == request.email)
        .first()
    )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    user.password_hash = hash_password(request.new_password)
    db.commit()

    return {
        "message": "Password reset successfully"
    }


# 13. Change Password
@router.post("/change-password")
def change_password(
    request: ChangePasswordRequest,
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(
        request.old_password,
        current_user.password_hash,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Old password is incorrect",
        )

    current_user.password_hash = hash_password(
        request.new_password
    )

    db.commit()

    return {"message": "Password changed successfully"}


# 14. Logout
@router.post("/logout")
def logout_user(
    current_user: Student = Depends(get_current_user),
):
    return {
        "message": "Logout successful. Please discard your access token."
    }


# 15. Delete Account
@router.delete("/account")
def delete_account(
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.delete(current_user)
    db.commit()

    return {"message": "Account deleted successfully"}


# 16. Product Assistant Chat with Memory
@router.post("/chat")
def product_assistant_chat(
    request: ChatRequest,
    current_user: Student = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    global rag_index, rag_chunks

    try:
        # Initialize RAG only once
        if rag_index is None:
            rag_index, rag_chunks = initialize_rag()

        # Get existing chat session or create a new one
        if request.session_id is not None:
            chat_session = (
                db.query(ChatSession)
                .filter(
                    ChatSession.id == request.session_id,
                    ChatSession.student_id == current_user.id
                )
                .first()
            )

            if not chat_session:
                raise HTTPException(
                    status_code=404,
                    detail="Chat session not found"
                )

        else:
            chat_session = ChatSession(
                student_id=current_user.id,
                title=request.message[:50]
            )
            db.add(chat_session)
            db.flush()

        # Load previous conversation from database
        previous_messages = (
            db.query(ChatMessage)
            .filter(
                ChatMessage.session_id == chat_session.id
            )
            .order_by(ChatMessage.created_at.desc())
            .limit(6)
            .all()
        )

        previous_messages.reverse()

        chat_history = ""

        for msg in previous_messages:
            chat_history += f"\n{msg.role}: {msg.content}\n"

        # Save current user message
        user_message = ChatMessage(
            session_id=chat_session.id,
            role="user",
            content=request.message
        )

        db.add(user_message)

        # Retrieve relevant product knowledge
        retrieval_query = chat_history + "\n" + request.message

        context = retrieve_context(
            retrieval_query,
            rag_index,
            rag_chunks
        )

        # Generate answer
        answer = generate_answer(
            request.message,
            context,
            chat_history
        )

        # Save assistant response
        assistant_message = ChatMessage(
            session_id=chat_session.id,
            role="assistant",
            content=answer
        )

        db.add(assistant_message)
        db.commit()

        return {
            "session_id": chat_session.id,
            "question": request.message,
            "answer": answer
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Chat failed: {str(exc)}"
        )