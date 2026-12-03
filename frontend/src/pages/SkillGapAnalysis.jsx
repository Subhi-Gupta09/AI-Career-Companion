import React, { useEffect, useState } from "react";
import "./SkillGapAnalysis.css";

const API_URL = "http://127.0.0.1:8000";

function SkillGapAnalysis() {
  const [resumes, setResumes] = useState([]);
  const [resumeId, setResumeId] = useState("");

  const [internships, setInternships] = useState([]);
  const [internshipId, setInternshipId] = useState("");

  const [analysis, setAnalysis] = useState(null);

  const [loadingResumes, setLoadingResumes] = useState(true);
  const [loadingInternships, setLoadingInternships] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  const [error, setError] = useState("");

  // Authentication headers
  const getHeaders = () => {
    const token = localStorage.getItem("accessToken");

    return {
      Authorization: token ? `Bearer ${token}` : "",
    };
  };

  // Fetch saved resumes
  useEffect(() => {
    const fetchResumes = async () => {
      try {
        const token = localStorage.getItem("accessToken");

        if (!token) {
          throw new Error(
            "Please login again to access your saved resumes."
          );
        }

        const response = await fetch(`${API_URL}/resumes`, {
          headers: getHeaders(),
        });

        if (!response.ok) {
          throw new Error(
            response.status === 401
              ? "Session expired. Please login again."
              : `Could not load saved resumes (${response.status}).`
          );
        }

        const data = await response.json();

        const resumeList = (data.resumes || []).map((item) => ({
          id: item.resume_id,
          file_name: item.file_name,
          parsed_data: item.parsed_data || {},
          extracted_text: item.extracted_text || "",
          uploaded_at: item.uploaded_at,
        }));

        setResumes(resumeList);

        if (resumeList.length > 0) {
          setResumeId(String(resumeList[0].id));
        } else {
          setResumeId("");
        }
      } catch (err) {
        console.error("Skill Gap Resume Loading Error:", err);
        setError(err.message || "Could not load your saved resumes.");
      } finally {
        setLoadingResumes(false);
      }
    };

    fetchResumes();
  }, []);

  // Fetch internships from Internship Opportunities API
  useEffect(() => {
    const fetchInternships = async () => {
      try {
        const response = await fetch(`${API_URL}/internships`);

        if (!response.ok) {
          throw new Error(
            `Could not load internships (${response.status}).`
          );
        }

        const data = await response.json();

        if (!Array.isArray(data.internships)) {
          throw new Error(
            "Invalid internship data received from the server."
          );
        }

        setInternships(data.internships);
      } catch (err) {
        console.error("Skill Gap Internship Loading Error:", err);
        setError(
          err.message || "Could not load available internships."
        );
      } finally {
        setLoadingInternships(false);
      }
    };

    fetchInternships();
  }, []);

  // Run Skill Gap Analysis
  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError("");
    setAnalysis(null);

    if (!resumeId || !internshipId) {
      setError("Please select both a resume and an internship.");
      return;
    }

    try {
      setAnalyzing(true);

      const response = await fetch(
        `${API_URL}/skill-gap-analysis/${resumeId}/${internshipId}`,
        {
          method: "POST",
          headers: getHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || data.message || "Skill gap analysis failed."
        );
      }

      setAnalysis(data.analysis || data);
    } catch (err) {
      console.error("Skill Gap Analysis Error:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  // Convert API response values into displayable lists
  const asList = (value) => {
    if (!Array.isArray(value)) return [];

    return value.map((item) => {
      if (typeof item === "string") return item;

      return (
        item?.skill ||
        item?.name ||
        item?.title ||
        JSON.stringify(item)
      );
    });
  };

  const matched = asList(analysis?.matched_skills);
  const partial = asList(analysis?.partially_matched_skills);
  const missing = asList(analysis?.missing_skills);
  const candidate = asList(analysis?.candidate_skills);
  const required = asList(analysis?.required_skills);
  const preferred = asList(analysis?.preferred_skills);

  const recommendations = Array.isArray(analysis?.recommendations)
    ? analysis.recommendations
    : [];

  const readiness = analysis?.readiness_summary;

  const readinessText =
    typeof readiness === "string"
      ? readiness
      : readiness?.summary ||
        readiness?.message ||
        analysis?.overall_analysis ||
        "";

  const totalSkills = matched.length + partial.length + missing.length;

  const matchPercentage = totalSkills
    ? Math.round((matched.length / totalSkills) * 100)
    : 0;

  const renderSkillList = (skills, emptyMessage) => (
    skills.length ? (
      <div className="sga-skill-tags">
        {skills.map((skill, index) => (
          <span className="sga-skill-tag" key={`${skill}-${index}`}>
            {skill}
          </span>
        ))}
      </div>
    ) : (
      <p className="sga-empty-text">{emptyMessage}</p>
    )
  );

  return (
    <main className="sga-page">

      {/* HEADER */}
      <header className="sga-header">
        <div>
          <span className="sga-eyebrow">AI CAREER COMPANION</span>
          <h1>Skill Gap Analysis</h1>
          <p>
            Discover how your skills match an internship and identify what
            you need to improve.
          </p>
        </div>

        <div className="sga-header-icon">✦</div>
      </header>

      {/* SELECTION CARD */}
      <section className="sga-selection-card">
        <div className="sga-section-heading">
          <div>
            <span className="sga-step">STEP 01</span>
            <h2>Choose Your Resume & Internship</h2>
            <p>
              Select your saved resume and the internship you want to apply for.
            </p>
          </div>
        </div>

        <form onSubmit={handleAnalyze} className="sga-form">

          {/* RESUME SELECT */}
          <div className="sga-field">
            <label htmlFor="sga-resume">
              Your Resume
            </label>

            <select
              id="sga-resume"
              value={resumeId}
              onChange={(e) => setResumeId(e.target.value)}
              disabled={loadingResumes || resumes.length === 0}
            >
              <option value="">
                {loadingResumes
                  ? "Loading resumes..."
                  : "Select a resume"}
              </option>

              {resumes.map((resume) => (
                <option key={resume.id} value={resume.id}>
                  {resume.file_name || `Resume #${resume.id}`}
                </option>
              ))}
            </select>

            {!loadingResumes && resumes.length === 0 && (
              <small>
                Upload a resume first to start your analysis.
              </small>
            )}
          </div>

          {/* INTERNSHIP SELECT */}
          <div className="sga-field">
            <label htmlFor="sga-internship">
              Select Internship
            </label>

            <select
              id="sga-internship"
              value={internshipId}
              onChange={(e) => setInternshipId(e.target.value)}
              disabled={
                loadingInternships || internships.length === 0
              }
            >
              <option value="">
                {loadingInternships
                  ? "Loading internships..."
                  : internships.length === 0
                    ? "No internships available"
                    : "Choose an internship"}
              </option>

              {internships.map((internship) => (
                <option
                  key={internship.id}
                  value={internship.id}
                >
                  {internship.title} — {internship.company}
                </option>
              ))}
            </select>
          </div>

          {/* ANALYZE BUTTON */}
          <button
            type="submit"
            className="sga-analyze-btn"
            disabled={
              analyzing ||
              loadingResumes ||
              loadingInternships ||
              resumes.length === 0 ||
              internships.length === 0
            }
          >
            {analyzing ? (
              <>
                <span className="sga-spinner" />
                Analyzing your skills...
              </>
            ) : (
              <>
                ✦ Analyze Skill Gap <span>→</span>
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="sga-error">
            ⚠ {error}
          </div>
        )}
      </section>

      {/* ANALYSIS LOADING */}
      {analyzing && (
        <section className="sga-loading-card">
          <div className="sga-loading-icon">✦</div>
          <h3>Analyzing your career readiness</h3>
          <p>
            Comparing your resume with internship requirements...
          </p>
        </section>
      )}

      {/* ANALYSIS RESULTS */}
      {analysis && !analyzing && (
        <section className="sga-results">

          <div className="sga-result-heading">
            <div>
              <span className="sga-step">YOUR ANALYSIS REPORT</span>

              <h2>
                {analysis.internship_title ||
                  "Internship Skill Analysis"}
              </h2>

              <p>
                {analysis.company ||
                  "Internship comparison report"}
              </p>
            </div>

            <span className="sga-status">
              {analysis.analysis_mode === "local_fallback"
                ? "Local Analysis"
                : "AI Analysis"}
            </span>
          </div>

          {/* OVERVIEW CARDS */}
          <div className="sga-overview-grid">
            <article className="sga-overview-card sga-purple-card">
              <span className="sga-overview-icon">✦</span>
              <p>Matched Skills</p>
              <strong>{matched.length}</strong>
              <small>Skills you already have</small>
            </article>

            <article className="sga-overview-card sga-pink-card">
              <span className="sga-overview-icon">↗</span>
              <p>Partially Matched</p>
              <strong>{partial.length}</strong>
              <small>Skills to strengthen</small>
            </article>

            <article className="sga-overview-card sga-blue-card">
              <span className="sga-overview-icon">◎</span>
              <p>Missing Skills</p>
              <strong>{missing.length}</strong>
              <small>Skills to learn</small>
            </article>

            <article className="sga-overview-card sga-green-card">
              <span className="sga-overview-icon">✓</span>
              <p>Skill Match</p>
              <strong>{matchPercentage}%</strong>
              <small>Based on classified skills</small>
            </article>
          </div>

          {/* SKILL COMPARISON */}
          <section className="sga-report-card">
            <div className="sga-card-title">
              <span>01</span>
              <div>
                <h3>Skill Comparison</h3>
                <p>
                  Your skills compared with internship requirements
                </p>
              </div>
            </div>

            <div className="sga-skill-columns">
              <article className="sga-skill-box matched-box">
                <div className="sga-skill-box-heading">
                  <span>✓</span>
                  <h4>Matched Skills</h4>
                  <b>{matched.length}</b>
                </div>
                {renderSkillList(matched, "No matched skills returned.")}
              </article>

              <article className="sga-skill-box partial-box">
                <div className="sga-skill-box-heading">
                  <span>↗</span>
                  <h4>Partially Matched</h4>
                  <b>{partial.length}</b>
                </div>
                {renderSkillList(
                  partial,
                  "No partially matched skills returned."
                )}
              </article>

              <article className="sga-skill-box missing-box">
                <div className="sga-skill-box-heading">
                  <span>＋</span>
                  <h4>Missing Skills</h4>
                  <b>{missing.length}</b>
                </div>
                {renderSkillList(missing, "No missing skills returned.")}
              </article>
            </div>
          </section>

          {/* RESUME AND INTERNSHIP SKILLS */}
          <section className="sga-report-card">
            <div className="sga-card-title">
              <span>02</span>
              <div>
                <h3>Resume & Internship Skills</h3>
                <p>Extracted skills from both inputs</p>
              </div>
            </div>

            <div className="sga-skill-columns">
              <article className="sga-skill-box">
                <h4>Candidate Skills</h4>
                {renderSkillList(
                  candidate,
                  "No candidate skills returned."
                )}
              </article>

              <article className="sga-skill-box">
                <h4>Required Skills</h4>
                {renderSkillList(
                  required,
                  "No required skills returned."
                )}
              </article>

              <article className="sga-skill-box">
                <h4>Preferred Skills</h4>
                {renderSkillList(
                  preferred,
                  "No preferred skills returned."
                )}
              </article>
            </div>
          </section>

          {/* OVERALL ANALYSIS */}
          <section className="sga-report-card">
            <div className="sga-card-title">
              <span>03</span>
              <div>
                <h3>Overall Analysis</h3>
                <p>
                  AI-generated assessment of your current skill profile
                </p>
              </div>
            </div>

            <p className="sga-analysis-text">
              {analysis.overall_analysis ||
                "The backend did not return an overall analysis."}
            </p>

            {readinessText && (
              <div className="sga-readiness">
                <strong>Career Readiness Summary</strong>
                <p>{readinessText}</p>
              </div>
            )}
          </section>

          {/* RECOMMENDATIONS */}
          <section className="sga-report-card">
            <div className="sga-card-title">
              <span>04</span>
              <div>
                <h3>Personalized Recommendations</h3>
                <p>
                  Suggested actions to close your skill gaps
                </p>
              </div>
            </div>

            {recommendations.length > 0 ? (
              <div className="sga-recommendations">
                {recommendations.map((item, index) => (
                  <article
                    className="sga-recommendation"
                    key={index}
                  >
                    <div className="sga-rec-number">
                      {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="sga-rec-content">
                      <h4>
                        {item.skill || "Skill recommendation"}
                      </h4>

                      <p>
                        {item.action || "No action details provided."}
                      </p>
                    </div>

                    {item.priority && (
                      <span
                        className={`sga-priority ${String(
                          item.priority
                        ).toLowerCase()}`}
                      >
                        {item.priority}
                      </span>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="sga-empty-text">
                No recommendations returned by the backend.
              </p>
            )}
          </section>

          <p className="sga-report-note">
            This report is generated using the selected resume and
            internship requirements. Use the recommendations to plan
            your learning.
          </p>
        </section>
      )}
    </main>
  );
}

export default SkillGapAnalysis;