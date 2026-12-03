from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Float,
    Boolean,
    DateTime,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import declarative_base, relationship


Base = declarative_base()


# 1. Student
class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    phone = Column(String(20))
    college = Column(String(150))
    degree = Column(String(100))
    branch = Column(String(100))
    graduation_year = Column(Integer)
    cgpa = Column(Float)

    resumes = relationship(
        "Resume",
        back_populates="student",
        cascade="all, delete-orphan"
    )

    applications = relationship(
        "Application",
        back_populates="student",
        cascade="all, delete-orphan"
    )

    match_results = relationship(
        "MatchResult",
        back_populates="student",
        cascade="all, delete-orphan"
    )

    skill_gap_analyses = relationship(
        "SkillGapAnalysis",
        back_populates="student",
        cascade="all, delete-orphan"
    )

    interview_sessions = relationship(
        "InterviewSession",
        back_populates="student",
        cascade="all, delete-orphan"
    )


# 2. Resume
class Resume(Base):
    __tablename__ = "resumes"

    id = Column(Integer, primary_key=True, index=True)

    student_id = Column(
        Integer,
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False
    )

    file_name = Column(String(255), nullable=False)
    file_path = Column(String(500))
    extracted_text = Column(Text)
    experience = Column(Text)
    projects = Column(Text)
    certifications = Column(Text)
    uploaded_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("Student", back_populates="resumes")

    resume_skills = relationship(
        "ResumeSkill",
        back_populates="resume",
        cascade="all, delete-orphan"
    )

    match_results = relationship(
        "MatchResult",
        back_populates="resume"
    )


# 3. Skill
class Skill(Base):
    __tablename__ = "skills"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)

    resume_skills = relationship(
        "ResumeSkill",
        back_populates="skill",
        cascade="all, delete-orphan"
    )

    job_skills = relationship(
        "JobSkill",
        back_populates="skill",
        cascade="all, delete-orphan"
    )


# 4. ResumeSkill
class ResumeSkill(Base):
    __tablename__ = "resume_skills"

    id = Column(Integer, primary_key=True, index=True)

    resume_id = Column(
        Integer,
        ForeignKey("resumes.id", ondelete="CASCADE"),
        nullable=False
    )

    skill_id = Column(
        Integer,
        ForeignKey("skills.id", ondelete="CASCADE"),
        nullable=False
    )

    proficiency_level = Column(String(50))

    __table_args__ = (
        UniqueConstraint(
            "resume_id",
            "skill_id",
            name="uq_resume_skill"
        ),
    )

    resume = relationship("Resume", back_populates="resume_skills")
    skill = relationship("Skill", back_populates="resume_skills")


# 5. Job / Internship
class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    company_name = Column(String(150), nullable=False)
    location = Column(String(150))
    description = Column(Text)
    application_url = Column(String(500))
    internship_type = Column(String(100))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    job_skills = relationship(
        "JobSkill",
        back_populates="job",
        cascade="all, delete-orphan"
    )

    applications = relationship(
        "Application",
        back_populates="job"
    )

    match_results = relationship(
        "MatchResult",
        back_populates="job"
    )

    skill_gap_analyses = relationship(
        "SkillGapAnalysis",
        back_populates="job"
    )

    interview_sessions = relationship(
        "InterviewSession",
        back_populates="job"
    )


# 6. JobSkill
class JobSkill(Base):
    __tablename__ = "job_skills"

    id = Column(Integer, primary_key=True, index=True)

    job_id = Column(
        Integer,
        ForeignKey("jobs.id", ondelete="CASCADE"),
        nullable=False
    )

    skill_id = Column(
        Integer,
        ForeignKey("skills.id", ondelete="CASCADE"),
        nullable=False
    )

    is_required = Column(Boolean, default=True)

    __table_args__ = (
        UniqueConstraint(
            "job_id",
            "skill_id",
            name="uq_job_skill"
        ),
    )

    job = relationship("Job", back_populates="job_skills")
    skill = relationship("Skill", back_populates="job_skills")


# 7. Application
class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)

    student_id = Column(
        Integer,
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False
    )

    resume_id = Column(
        Integer,
        ForeignKey("resumes.id", ondelete="CASCADE"),
        nullable=False
    )

    job_id = Column(
        Integer,
        ForeignKey("jobs.id", ondelete="CASCADE"),
        nullable=False
    )

    status = Column(String(50), default="Applied")
    applied_at = Column(DateTime, default=datetime.utcnow)
    notes = Column(Text)

    student = relationship("Student", back_populates="applications")
    job = relationship("Job", back_populates="applications")
    resume = relationship("Resume")

    # 7A. Internship Application
class InternshipApplication(Base):
    __tablename__ = "internship_applications"

    id = Column(Integer, primary_key=True, index=True)

    student_id = Column(
        Integer,
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False
    )

    resume_id = Column(
        Integer,
        ForeignKey("resumes.id", ondelete="CASCADE"),
        nullable=False
    )

    internship_id = Column(Integer, nullable=False)
    internship_title = Column(String(200), nullable=False)
    company_name = Column(String(150))

    status = Column(String(50), default="Applied")
    applied_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint(
            "student_id",
            "resume_id",
            "internship_id",
            name="uq_student_resume_internship"
        ),
    )


# 8. MatchResult
class MatchResult(Base):
    __tablename__ = "match_results"

    id = Column(Integer, primary_key=True, index=True)

    student_id = Column(
        Integer,
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False
    )

    resume_id = Column(
        Integer,
        ForeignKey("resumes.id", ondelete="CASCADE"),
        nullable=False
    )

    job_id = Column(
        Integer,
        ForeignKey("jobs.id", ondelete="CASCADE"),
        nullable=False
    )

    compatibility_score = Column(Float)
    created_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("Student", back_populates="match_results")
    resume = relationship("Resume", back_populates="match_results")
    job = relationship("Job", back_populates="match_results")


# 9. SkillGapAnalysis
class SkillGapAnalysis(Base):
    __tablename__ = "skill_gap_analyses"

    id = Column(Integer, primary_key=True, index=True)

    student_id = Column(
        Integer,
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False
    )

    job_id = Column(
        Integer,
        ForeignKey("jobs.id", ondelete="CASCADE"),
        nullable=False
    )

    missing_skills = Column(Text)
    recommendations = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("Student", back_populates="skill_gap_analyses")
    job = relationship("Job", back_populates="skill_gap_analyses")


# 10. ResumeCustomization
class ResumeCustomization(Base):
    __tablename__ = "resume_customizations"

    id = Column(Integer, primary_key=True, index=True)

    student_id = Column(
        Integer,
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False
    )

    resume_id = Column(
        Integer,
        ForeignKey("resumes.id", ondelete="CASCADE"),
        nullable=False
    )

    job_id = Column(
        Integer,
        ForeignKey("jobs.id", ondelete="CASCADE"),
        nullable=True
    )

    customized_resume = Column(Text)
    cover_letter = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)


# 11. InterviewSession
class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(Integer, primary_key=True, index=True)

    student_id = Column(
        Integer,
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False
    )

    job_id = Column(
        Integer,
        ForeignKey("jobs.id", ondelete="SET NULL"),
        nullable=True
    )

    interview_type = Column(String(100))
    score = Column(Float)
    feedback = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    student = relationship(
        "Student",
        back_populates="interview_sessions"
    )

    job = relationship("Job", back_populates="interview_sessions")

    questions = relationship(
        "InterviewQuestion",
        back_populates="session",
        cascade="all, delete-orphan"
    )


# 12. InterviewQuestion
class InterviewQuestion(Base):
    __tablename__ = "interview_questions"

    id = Column(Integer, primary_key=True, index=True)

    session_id = Column(
        Integer,
        ForeignKey("interview_sessions.id", ondelete="CASCADE"),
        nullable=False
    )

    question = Column(Text, nullable=False)
    answer = Column(Text)
    evaluation = Column(Text)

    session = relationship("InterviewSession", back_populates="questions")


# 13. ChatSession
class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id = Column(Integer, primary_key=True, index=True)

    student_id = Column(
        Integer,
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False
    )

    title = Column(String(200))
    created_at = Column(DateTime, default=datetime.utcnow)

    messages = relationship(
        "ChatMessage",
        back_populates="session",
        cascade="all, delete-orphan"
    )


# 14. ChatMessage
class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)

    session_id = Column(
        Integer,
        ForeignKey("chat_sessions.id", ondelete="CASCADE"),
        nullable=False
    )

    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("ChatSession", back_populates="messages")
   