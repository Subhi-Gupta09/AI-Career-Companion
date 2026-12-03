import React, { useEffect, useState } from "react";
import DashboardLayout from "../layouts/DashboardLayout";
import StatCard from "../components/StatCard";
import "./Dashboard.css";

const API_URL = "http://127.0.0.1:8000";

const features = [
  {
    icon: "♙",
    title: "Profile & Resumes",
    description: "Manage your academic profile, personal details and resume versions.",
    tag: "YOUR PROFILE",
    color: "purple",
    page: "profile",
  },
  {
    icon: "▤",
    title: "Resume Parser",
    description: "Extract skills, education, projects and experience from your resume.",
    tag: "AI POWERED",
    color: "blue",
    page: "resume-parser",
  },
  {
    icon: "✧",
    title: "Internship Opportunities",
    description: "Explore internship opportunities that match your career interests.",
    tag: "EXPLORE",
    color: "pink",
    page: "internships",
  },
  {
    icon: "◎",
    title: "Job-Resume Matching",
    description: "Discover how well your resume matches internship requirements.",
    tag: "SMART MATCHING",
    color: "cyan",
    page: "job-matching",
  },
  {
    icon: "◈",
    title: "Skill Gap Analysis",
    description: "Identify missing skills and discover what you need to improve.",
    tag: "GROW YOUR SKILLS",
    color: "orange",
    page: "skill-gap-analysis",
  },
  {
    icon: "◇",
    title: "Interview Preparation",
    description: "Prepare for interviews with questions and guided practice.",
    tag: "GET PREPARED",
    color: "violet",
    page: "interview-prep",
  },
  {
    icon: "✦",
    title: "Project Companion",
    description: "Ask questions and get assistance about your AI Career Companion project.",
    tag: "AI ASSISTANT",
    color: "indigo",
    page: "project-companion",
  },
];

const getSkills = (data) => {
  if (!data) return [];

  const fields = [
    "technical_skills",
    "programming_languages",
    "developer_tools",
    "frameworks",
    "soft_skills",
    "skills",
  ];

  const allSkills = fields.flatMap((field) => {
    const value = data[field];

    if (Array.isArray(value)) return value;

    if (typeof value === "string") {
      return value.split(/[,;\n]/);
    }

    return [];
  });

  const uniqueSkills = new Map();

  allSkills.forEach((skill) => {
    if (typeof skill === "string" && skill.trim()) {
      uniqueSkills.set(skill.trim().toLowerCase(), skill.trim());
    }
  });

  return [...uniqueSkills.values()];
};

const getRequiredSkills = (internship) => {
  const fields = ["required_skills", "preferred_skills", "skills"];

  return fields.flatMap((field) => {
    const value = internship?.[field];

    if (Array.isArray(value)) return value;

    if (typeof value === "string") {
      return value.split(/[,;\n]/);
    }

    return [];
  }).filter((skill) => typeof skill === "string" && skill.trim());
};

const Dashboard = ({ onNavigate, currentUser, onLogout }) => {
  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState("");

  const [dashboardStats, setDashboardStats] = useState({
    highestMatch: null,
    totalMatches: 0,
    skills: 0,
    missingSkills: 0,
    loading: true,
    error: "",
  });

  const [interviewRoles, setInterviewRoles] = useState([]);
  const [interviewLoading, setInterviewLoading] = useState(false);

  const token = localStorage.getItem("accessToken");

  // STEP 1: Load all resumes
  useEffect(() => {
    let cancelled = false;

    const fetchResumes = async () => {
      if (!token) {
        setDashboardStats((prev) => ({
          ...prev,
          loading: false,
          error: "Please login to view your career insights.",
        }));
        return;
      }

      try {
        const response = await fetch(`${API_URL}/resumes`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Unable to fetch resumes.");
        }

        const resumeList = Array.isArray(data.resumes)
          ? data.resumes
          : [];

        if (cancelled) return;

        setResumes(resumeList);

        if (resumeList.length > 0) {
          setSelectedResumeId(String(resumeList[0].resume_id));
        } else {
          setDashboardStats({
            highestMatch: null,
            totalMatches: 0,
            skills: 0,
            missingSkills: 0,
            loading: false,
            error: "No resume found. Please upload your resume first.",
          });
        }
      } catch (error) {
        if (!cancelled) {
          setDashboardStats((prev) => ({
            ...prev,
            loading: false,
            error: error.message,
          }));
        }
      }
    };

    fetchResumes();

    return () => {
      cancelled = true;
    };
  }, [token]);

  // STEP 2: Fetch data for the selected resume
  useEffect(() => {
    if (!selectedResumeId || !token) return;

    let cancelled = false;

    const loadSelectedResumeData = async () => {
      const selectedResume = resumes.find(
        (resume) =>
          String(resume.resume_id) === String(selectedResumeId)
      );

      if (!selectedResume) return;

      setDashboardStats({
        highestMatch: null,
        totalMatches: 0,
        skills: 0,
        missingSkills: 0,
        loading: true,
        error: "",
      });

      setInterviewRoles([]);
      setInterviewLoading(true);

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const candidateSkills = getSkills(
        selectedResume.parsed_data || {}
      );

      try {
        // Internship matching
        const matchResponse = await fetch(
          `${API_URL}/match-resume/${selectedResumeId}`,
          {
            method: "POST",
            headers,
          }
        );

        const matchData = await matchResponse.json();

        if (!matchResponse.ok) {
          throw new Error(
            matchData.detail || "Matching API failed."
          );
        }

        if (cancelled) return;

        const matches = Array.isArray(matchData.matching_internships)
          ? matchData.matching_internships
          : [];

        const scores = matches
          .map((match) => Number(match.similarity_score))
          .filter((score) => Number.isFinite(score) && score >= 0);

        const bestScore = scores.length
          ? Math.max(...scores)
          : null;

        const highestMatch =
          bestScore === null
            ? null
            : bestScore <= 1
              ? bestScore * 100
              : bestScore;

        // Collect missing skills
        const missingSkillMap = new Map();

        matches.forEach((match) => {
          let missing;

          if (Array.isArray(match.missing_skills)) {
            missing = match.missing_skills;
          } else {
            missing = getRequiredSkills(match).filter(
              (required) =>
                !candidateSkills.some(
                  (candidate) =>
                    candidate.toLowerCase() ===
                    required.trim().toLowerCase()
                )
            );
          }

          missing.forEach((skill) => {
            if (typeof skill === "string" && skill.trim()) {
              missingSkillMap.set(
                skill.trim().toLowerCase(),
                skill.trim()
              );
            }
          });
        });

        setDashboardStats({
          highestMatch,
          totalMatches: matches.length,
          skills: candidateSkills.length,
          missingSkills: missingSkillMap.size,
          loading: false,
          error: "",
        });
      } catch (error) {
        if (!cancelled) {
          console.error("Dashboard matching error:", error);

          setDashboardStats((prev) => ({
            ...prev,
            skills: candidateSkills.length,
            loading: false,
            error: error.message,
          }));
        }
      }

      // Interview preparation roles
      try {
        const interviewResponse = await fetch(
          `${API_URL}/interview-prep/roles/${selectedResumeId}`,
          { headers }
        );

        const interviewData = await interviewResponse.json();

        if (!interviewResponse.ok) {
          throw new Error(
            interviewData.detail || "Interview roles could not be loaded."
          );
        }

        if (!cancelled) {
          const roles =
            interviewData.roles ||
            interviewData.recommended_roles ||
            [];

          setInterviewRoles(Array.isArray(roles) ? roles : []);
        }
      } catch (error) {
        console.error("Interview preparation API error:", error);
      } finally {
        if (!cancelled) {
          setInterviewLoading(false);
        }
      }
    };

    loadSelectedResumeData();

    return () => {
      cancelled = true;
    };
  }, [selectedResumeId, resumes, token]);

  const handleNavigate = (page) => {
    onNavigate?.(page);
  };

  return (
    <DashboardLayout
      onNavigate={onNavigate}
      currentUser={currentUser}
      onLogout={onLogout}
    >
      <div className="dashboard-page">

        <section className="welcome-banner">
          <div className="welcome-content">
            <div className="welcome-label">
              <span className="welcome-dot"></span>
              YOUR AI-POWERED CAREER SPACE
            </div>

            <h1>
              Build your future.<br />
              <span>One smart step at a time.</span>
            </h1>

            <p>
              Your personal career companion is here to help you discover
              opportunities, strengthen your skills and prepare for success.
            </p>

            <div className="welcome-actions">
              <button
                className="primary-action"
                onClick={() => handleNavigate("internships")}
              >
                Explore Opportunities <span>↗</span>
              </button>

              <button
                className="secondary-action"
                onClick={() => handleNavigate("project-companion")}
              >
                Meet Project Companion <span>✦</span>
              </button>
            </div>
          </div>

          <div className="welcome-visual">
            <div className="visual-orbit orbit-one"></div>
            <div className="visual-orbit orbit-two"></div>
            <div className="visual-core">✦</div>

            <div className="floating-card floating-top">
              <span>✧</span>
              <div>
                <strong>Career Growth</strong>
                <small>Your journey starts here</small>
              </div>
            </div>

            <div className="floating-card floating-bottom">
              <span>◎</span>
              <div>
                <strong>AI Companion</strong>
                <small>Ready to assist you</small>
              </div>
            </div>
          </div>
        </section>

        <section className="dashboard-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">YOUR PROGRESS</span>
              <h2>Career Overview</h2>
              <p>Your career progress at a glance.</p>
            </div>

            <div>
              <label
                htmlFor="dashboard-resume-select"
                style={{
                  display: "block",
                  marginBottom: "7px",
                  fontSize: "12px",
                  fontWeight: "600",
                  color: "#7255a5",
                }}
              >
                SELECT RESUME
              </label>

              <select
                id="dashboard-resume-select"
                value={selectedResumeId}
                onChange={(event) =>
                  setSelectedResumeId(event.target.value)
                }
                disabled={resumes.length === 0}
                style={{
                  minWidth: "190px",
                  maxWidth: "230px",
                  padding: "11px 14px",
                  borderRadius: "12px",
                  border: "1px solid #d9c9f3",
                  background: "#fff",
                  color: "#59427f",
                  fontSize: "13px",
                  fontWeight: "600",
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                {resumes.length === 0 && (
                  <option value="">No resumes available</option>
                )}

                {resumes.map((resume) => (
                  <option
                    key={resume.resume_id}
                    value={String(resume.resume_id)}
                  >
                    {resume.file_name || `Resume ${resume.resume_id}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="stats-grid">
            <StatCard
              title="Highest Match"
              value={
                dashboardStats.loading
                  ? "..."
                  : dashboardStats.highestMatch !== null
                    ? `${dashboardStats.highestMatch.toFixed(1)}%`
                    : "—"
              }
              subtitle={
                dashboardStats.loading
                  ? "Analyzing selected resume..."
                  : `${dashboardStats.totalMatches} matching internships`
              }
              icon="◎"
              trend="AI MATCH"
            />

            <StatCard
              title="Skill Gap Analysis"
              value={
                dashboardStats.loading
                  ? "..."
                  : dashboardStats.missingSkills
              }
              subtitle="Potential missing skills across matches"
              icon="◈"
              trend="INSIGHTS"
            />

            <StatCard
              title="Verified Skills"
              value={
                dashboardStats.loading
                  ? "..."
                  : dashboardStats.skills
              }
              subtitle="Skills extracted from selected resume"
              icon="✧"
              trend="YOUR SKILLS"
            />

            <StatCard
              title="Interview Readiness"
              value={
                interviewLoading
                  ? "..."
                  : interviewRoles.length
              }
              subtitle={
                interviewLoading
                  ? "Loading interview roles..."
                  : interviewRoles.length > 0
                    ? "AI-recommended interview roles available"
                    : "No interview roles available yet"
              }
              icon="◇"
              trend="PREPARATION"
            />
          </div>

          {dashboardStats.error && (
            <p
              role="status"
              style={{
                marginTop: "14px",
                padding: "12px 16px",
                borderRadius: "12px",
                background: "#f5f0ff",
                color: "#6844a5",
                fontSize: "13px",
              }}
            >
              {dashboardStats.error}
            </p>
          )}
        </section>

        <section className="dashboard-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">YOUR CAREER TOOLKIT</span>
              <h2>Explore Your Workspace</h2>
              <p>
                Everything you need to move forward in your career journey.
              </p>
            </div>

            <span className="module-count">07 MODULES</span>
          </div>

          <div className="features-grid">
            {features.map((feature) => (
              <div
                className="feature-card"
                key={feature.title}
                role="button"
                tabIndex={0}
                onClick={() => handleNavigate(feature.page)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" ||
                    event.key === " "
                  ) {
                    event.preventDefault();
                    handleNavigate(feature.page);
                  }
                }}
              >
                <div className="feature-card-top">
                  <div className={`feature-icon ${feature.color}`}>
                    {feature.icon}
                  </div>
                  <span className="feature-arrow">↗</span>
                </div>

                <span className="feature-tag">{feature.tag}</span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>

                <div className="feature-footer">
                  <span>Explore module</span>
                  <span>→</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="dashboard-bottom">
          <div className="bottom-icon">✦</div>
          <div>
            <h3>Your next opportunity starts with preparation.</h3>
            <p>
              Complete your profile and upload your resume to get started.
            </p>
          </div>
          <span className="bottom-decoration">✧</span>
        </section>

        <footer className="dashboard-footer">
          <span>AI Career Companion · AI Career Companion</span>
          <span>Designed for your next big opportunity ✦</span>
        </footer>

      </div>
    </DashboardLayout>
  );
};

export default Dashboard;