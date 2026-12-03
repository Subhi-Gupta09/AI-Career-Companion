
import React, { useEffect, useRef, useState } from "react";
import "./ResumeParser.css";

const API_URL = "http://127.0.0.1:8000";

function ResumeParser() {
  const fileInputRef = useRef(null);

  const [resume, setResume] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [activeTab, setActiveTab] = useState("profile");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [matchingResults, setMatchingResults] = useState([]);

  // ATS states
  const [atsData, setAtsData] = useState(null);
  const [atsLoading, setAtsLoading] = useState(false);
  const [atsError, setAtsError] = useState("");

  const token = localStorage.getItem("accessToken");

  const toList = (value) => {
    if (!value) return [];
    if (Array.isArray(value)) return value;

    if (typeof value === "string") {
      return value
        .split(/[,;\n]/)
        .map((item) => item.trim())
        .filter(Boolean);
    }

    return [value];
  };

  const displayValue = (value) => {
    if (value === null || value === undefined) return "";

    if (typeof value === "object") {
      return JSON.stringify(value);
    }

    return String(value);
  };

  const parsedData = resume?.parsedData || {};

  const skills = toList(parsedData.technical_skills);
  const education = toList(parsedData.education);
  const experience = toList(parsedData.work_experience);
  const projects = toList(parsedData.projects);
  const certifications = toList(parsedData.certifications);

  const hasParsedData = Object.keys(parsedData).length > 0;

  const candidateName = parsedData.name || "Candidate";
  const candidateEmail = parsedData.email || "Email not extracted";
  const candidatePhone = parsedData.phone || "Phone not extracted";

  const tabs = [
    { id: "profile", label: "Structured Profile & Skills" },
    { id: "audit", label: "ATS Audit & Optimization" },
    { id: "raw", label: "Raw Extracted Text" },
    { id: "json", label: "JSON Schema View" },
  ];

  const developerTools = toList(parsedData.developer_tools);
  const frameworks = toList(parsedData.frameworks);
  const softSkills = toList(parsedData.soft_skills);

  const skillGroups = [
    {
      title: "Technical Skills & Languages",
      subtitle: "Programming languages and technical knowledge",
      icon: "⌘",
      items: [
        ...skills,
        ...toList(parsedData.programming_languages).filter(
          (item) => !skills.includes(item)
        ),
      ],
    },
    {
      title: "Developer Tools & Frameworks",
      subtitle: "Frameworks, platforms and development tools",
      icon: "⚙",
      items: [...developerTools, ...frameworks],
    },
    {
      title: "Soft & Professional Competencies",
      subtitle: "Communication, teamwork and professional skills",
      icon: "✦",
      items: softSkills,
    },
  ];

  // Fetch saved resumes
  const fetchResumes = async () => {
    if (!token) {
      setNotice("Please login again to access your resumes.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_URL}/resumes`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Unable to load resumes (${response.status})`);
      }

      const data = await response.json();

      const savedResumes = (data.resumes || []).map((item) => ({
        id: item.resume_id,
        name: item.file_name,
        file: null,
        parsedData: item.parsed_data || {},
        rawText: item.extracted_text || "",
        uploadedAt: item.uploaded_at,
        matchingInternships: [],
        isSaved: true,
      }));

      setResumes(savedResumes);

      if (savedResumes.length > 0) {
        setResume(savedResumes[0]);
        setMatchingResults([]);
      } else {
        setResume(null);
      }
    } catch (error) {
      console.error("Resume loading error:", error);
      setNotice(error.message || "Could not load saved resumes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResumes();
  }, []);

  // Fetch ATS analysis for selected resume
  useEffect(() => {
    if (!resume?.id || !token) {
      setAtsData(null);
      setAtsError("");
      setAtsLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchATSAnalysis = async () => {
      setAtsLoading(true);
      setAtsError("");
      setAtsData(null);

      try {
        const response = await fetch(
          `${API_URL}/resume/ats/${resume.id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.detail || "Unable to analyze this resume."
          );
        }

        setAtsData(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("ATS analysis error:", error);
          setAtsError(
            error.message || "Unable to load ATS analysis."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setAtsLoading(false);
        }
      }
    };

    fetchATSAnalysis();

    return () => controller.abort();
  }, [resume?.id, token]);

  // Select a saved resume
  const handleSelectResume = (selected) => {
    setResume(selected);
    setMatchingResults(selected.matchingInternships || []);
    setActiveTab("profile");
    setNotice(`Selected resume: ${selected.name}`);
  };

  // Upload resume
  const handleUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (
      !allowedTypes.includes(file.type) &&
      !file.name.match(/\.(pdf|doc|docx)$/i)
    ) {
      setNotice("Please upload a PDF, DOC, or DOCX resume.");
      event.target.value = "";
      return;
    }

    if (!token) {
      setNotice("Please login again before uploading.");
      event.target.value = "";
      return;
    }

    setUploading(true);
    setNotice("Uploading and processing your resume...");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_URL}/resume/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Resume upload failed.");
      }

      const uploadedResume = {
        id: data.resume_id,
        name: data.file_name || file.name,
        file,
        parsedData: data.parsed_data || {},
        rawText: data.extracted_text || "",
        uploadedAt: new Date().toISOString(),
        matchingInternships: data.matching_internships || [],
        isSaved: true,
      };

      setResumes((previous) => [
        uploadedResume,
        ...previous.filter((item) => item.id !== uploadedResume.id),
      ]);

      setResume(uploadedResume);
      setMatchingResults(data.matching_internships || []);
      setActiveTab("profile");

      setNotice("Resume uploaded, parsed and saved successfully!");
    } catch (error) {
      console.error("Resume upload error:", error);
      setNotice(error.message || "Resume upload failed.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  // Re-parse status
  const handleReparse = () => {
    if (!resume) {
      setNotice("Please select a resume first.");
      return;
    }

    setNotice(
      "Dedicated AI Re-Parse API is not connected yet. Your saved extracted data is available."
    );
  };

  // Save and verify status
  const handleSave = () => {
    if (!resume) {
      setNotice("Please select a resume first.");
      return;
    }

    setNotice("This resume is already saved in your database.");
  };

  // Internship matching results
  const handleJobMatches = () => {
    if (!resume) {
      setNotice("Please select a resume first.");
      return;
    }

    if (matchingResults.length > 0) {
      setNotice(`${matchingResults.length} matching results are available.`);
    } else {
      setNotice(
        "Matching results are not stored for this older resume. Upload it again to generate fresh results."
      );
    }
  };

  return (
    <div className="rp-page">
      {/* HEADER */}
      <div className="rp-header">
        <div>
          <div className="rp-eyebrow">AI CAREER COMPANION / RESUME INTELLIGENCE</div>
          <h1>Resume Parser</h1>
          <p>Transform your resume into structured insights with AI-powered analysis.</p>
        </div>

        <div className="rp-status">
          <span className="rp-status-dot"></span>
          Resume Intelligence Active
        </div>
      </div>

      {/* TOOLBAR */}
      <div className="rp-toolbar">
        <div className="rp-toolbar-left">
          <button
            className="rp-btn rp-primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? "Processing..." : "＋ Upload Resume"}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx"
            hidden
            onChange={handleUpload}
          />

          <button className="rp-btn rp-secondary" onClick={handleReparse}>
            ✦ AI Re-Parse
          </button>

          <button className="rp-btn rp-secondary" onClick={handleSave}>
            ✓ Save & Verify
          </button>
        </div>

        <button className="rp-btn rp-match" onClick={handleJobMatches}>
          ◈ Job Matches
        </button>
      </div>

      {/* NOTIFICATION */}
      {notice && (
        <div className="rp-toast">
          <span>✦</span>
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      {loading ? (
        <div className="rp-empty-box">
          <div className="rp-empty-icon">⌛</div>
          <h3>Loading your resumes...</h3>
          <p>Please wait while we retrieve your saved resume information.</p>
        </div>
      ) : (
        <>
          {/* SAVED RESUMES */}
          <section className="rp-skills-section">
            <div className="rp-section-heading">
              <div>
                <div className="rp-card-label">YOUR DOCUMENTS</div>
                <h2>My Saved Resumes</h2>
                <p>Select a resume to view its extracted information.</p>
              </div>

              <div className="rp-total-skills">
                <strong>{resumes.length}</strong>
                <span>SAVED FILES</span>
              </div>
            </div>

            {resumes.length > 0 ? (
              <div className="rp-toolbar-left">
                {resumes.map((item) => (
                  <button
                    key={item.id}
                    className={`rp-btn ${
                      resume?.id === item.id
                        ? "rp-primary"
                        : "rp-secondary"
                    }`}
                    onClick={() => handleSelectResume(item)}
                  >
                    📄 {item.name}
                  </button>
                ))}
              </div>
            ) : (
              <div className="rp-empty-box">
                <div className="rp-empty-icon">📂</div>
                <h3>No saved resumes found</h3>
                <p>Upload your first resume to get started.</p>
              </div>
            )}
          </section>

          {resume && (
            <>
              {/* CANDIDATE CARD */}
              <section className="rp-candidate-card">
                <div className="rp-candidate-info">
                  <div className="rp-avatar">
                    {candidateName.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <div className="rp-card-label">CANDIDATE PROFILE</div>
                    <h2>{candidateName}</h2>
                    <p>{candidateEmail}</p>
                    <p>{candidatePhone}</p>

                    <div className="rp-file-info">
                      <span>📄 {resume.name}</span>
                      <span className="rp-file-size">
                        {resume.uploadedAt
                          ? `Uploaded: ${new Date(
                              resume.uploadedAt
                            ).toLocaleDateString()}`
                          : ""}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rp-score-area">
                  <div
                    className="rp-score-circle"
                    style={{
                      background: hasParsedData
                        ? "conic-gradient(#b8a5ff 0deg 270deg, rgba(255,255,255,0.18) 270deg)"
                        : "conic-gradient(rgba(255,255,255,0.2) 0deg 360deg)",
                    }}
                  >
                    <div>
                      <strong>{hasParsedData ? "✓" : "—"}</strong>
                      <span>{hasParsedData ? "PARSED" : "PENDING"}</span>
                    </div>
                  </div>

                  <div className="rp-score-caption">
                    <strong>
                      {hasParsedData ? "Parsing Completed" : "No Parsed Data"}
                    </strong>
                    <span>
                      {hasParsedData
                        ? "Resume information is available for review."
                        : "Upload or process a resume to extract information."}
                    </span>
                  </div>
                </div>
              </section>

              {/* STATISTICS */}
              <section className="rp-stats-grid">
                <div className="rp-stat-card">
                  <span className="rp-stat-icon purple">⌘</span>
                  <div>
                    <strong>{skills.length}</strong>
                    <span>Technical Skills</span>
                  </div>
                </div>

                <div className="rp-stat-card">
                  <span className="rp-stat-icon blue">🎓</span>
                  <div>
                    <strong>{education.length}</strong>
                    <span>Education Records</span>
                  </div>
                </div>

                <div className="rp-stat-card">
                  <span className="rp-stat-icon pink">💼</span>
                  <div>
                    <strong>{experience.length}</strong>
                    <span>Experience Records</span>
                  </div>
                </div>

                <div className="rp-stat-card">
                  <span className="rp-stat-icon orange">🚀</span>
                  <div>
                    <strong>{projects.length}</strong>
                    <span>Projects Identified</span>
                  </div>
                </div>
              </section>

              {/* RECOMMENDATION */}
              <section className="rp-recommendation">
                <div className="rp-recommend-icon">✦</div>
                <div>
                  <h3>AI Resume Insights</h3>
                  <p>
                    {hasParsedData
                      ? "Your resume information has been extracted. Review your skills, education, projects and experience below."
                      : "No structured information is available yet. Upload a supported resume to begin parsing."}
                  </p>
                </div>
                <span className="rp-recommend-tag">
                  {hasParsedData ? "PROFILE READY" : "AWAITING DATA"}
                </span>
              </section>

              {/* ANALYSIS SECTION */}
              <section className="rp-analysis-section">
                <div className="rp-tabs">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      className={`rp-tab ${
                        activeTab === tab.id ? "active" : ""
                      }`}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="rp-tab-content">
                  {/* PROFILE TAB */}
                  {activeTab === "profile" && (
                    <>
                      <div className="rp-section-heading">
                        <div>
                          <h2>Structured Candidate Profile</h2>
                          <p>
                            Information extracted from your selected resume.
                          </p>
                        </div>
                        <span className="rp-pending-label">
                          {hasParsedData ? "EXTRACTED DATA" : "NO DATA"}
                        </span>
                      </div>

                      <div className="rp-skills-grid">
                        {skillGroups.map((group) => (
                          <div className="rp-skill-card" key={group.title}>
                            <div className="rp-skill-card-top">
                              <span className="rp-skill-icon">
                                {group.icon}
                              </span>
                              <span className="rp-skill-count">
                                {group.items.length}
                              </span>
                            </div>

                            <h3>{group.title}</h3>
                            <p>{group.subtitle}</p>

                            <div className="skill-tags">
                              {group.items.length > 0 ? (
                                group.items.map((skill, index) => (
                                  <span className="skill-tag" key={index}>
                                    {displayValue(skill)}
                                  </span>
                                ))
                              ) : (
                                <div className="rp-skill-empty">
                                  No information extracted yet.
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="rp-section-heading" style={{ marginTop: 28 }}>
                        <div>
                          <h2>Candidate Information</h2>
                          <p>Education, experience, projects and certifications.</p>
                        </div>
                      </div>

                      <div className="rp-skills-grid">
                        {[
                          {
                            title: "Education",
                            icon: "🎓",
                            items: education,
                          },
                          {
                            title: "Work Experience",
                            icon: "💼",
                            items: experience,
                          },
                          {
                            title: "Projects",
                            icon: "🚀",
                            items: projects,
                          },
                          {
                            title: "Certifications",
                            icon: "🏅",
                            items: certifications,
                          },
                        ].map((section) => (
                          <div className="rp-skill-card" key={section.title}>
                            <div className="rp-skill-card-top">
                              <span className="rp-skill-icon">
                                {section.icon}
                              </span>
                              <span className="rp-skill-count">
                                {section.items.length}
                              </span>
                            </div>

                            <h3>{section.title}</h3>

                            {section.items.length > 0 ? (
                              section.items.map((item, index) => (
                                <div className="rp-skill-empty" key={index}>
                                  {displayValue(item)}
                                </div>
                              ))
                            ) : (
                              <div className="rp-skill-empty">
                                No information extracted yet.
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {/* ATS AUDIT TAB */}
                  {activeTab === "audit" && (
                    <>
                      <div className="rp-section-heading">
                        <div>
                          <h2>ATS Audit & Optimization</h2>
                          <p>
                            Resume quality analysis and improvement
                            recommendations.
                          </p>
                        </div>
                        <span className="rp-pending-label">
                          {atsLoading
                            ? "ANALYZING..."
                            : atsData
                            ? "ANALYSIS COMPLETE"
                            : "ATS ANALYSIS"}
                        </span>
                      </div>

                      {atsLoading && (
                        <div className="rp-empty-box">
                          <div className="rp-empty-icon">⌛</div>
                          <h3>Analyzing your resume...</h3>
                          <p>
                            Please wait while we calculate your ATS score.
                          </p>
                        </div>
                      )}

                      {!atsLoading && atsError && (
                        <div className="rp-empty-box">
                          <div className="rp-empty-icon">⚠️</div>
                          <h3>ATS Analysis Failed</h3>
                          <p>{atsError}</p>
                          <button
                            className="rp-btn rp-primary"
                            onClick={() => {
                              setResume({ ...resume });
                            }}
                          >
                            Try Again
                          </button>
                        </div>
                      )}

                      {!atsLoading && !atsError && atsData && (
                        <>
                          <div className="rp-candidate-card">
                            <div className="rp-candidate-info">
                              <div className="rp-avatar">✓</div>
                              <div>
                                <div className="rp-card-label">
                                  RESUME ATS SCORE
                                </div>
                                <h2>{atsData.rating}</h2>
                                <p>
                                  {atsData.file_name || resume.name}
                                </p>
                              </div>
                            </div>

                            <div className="rp-score-area">
                              <div
                                className="rp-score-circle"
                                style={{
                                  background: `conic-gradient(#b8a5ff 0deg ${
                                    (atsData.ats_score || 0) * 3.6
                                  }deg, rgba(255,255,255,0.18) ${
                                    (atsData.ats_score || 0) * 3.6
                                  }deg 360deg)`,
                                }}
                              >
                                <div>
                                  <strong>{atsData.ats_score}%</strong>
                                  <span>ATS SCORE</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="rp-stats-grid">
                            <div className="rp-stat-card">
                              <span className="rp-stat-icon purple">✓</span>
                              <div>
                                <strong>
                                  {atsData.completed_sections?.length || 0}
                                </strong>
                                <span>Completed Sections</span>
                              </div>
                            </div>

                            <div className="rp-stat-card">
                              <span className="rp-stat-icon pink">!</span>
                              <div>
                                <strong>
                                  {atsData.missing_sections?.length || 0}
                                </strong>
                                <span>Missing Sections</span>
                              </div>
                            </div>
                          </div>

                          <div className="rp-section-heading" style={{ marginTop: 28 }}>
                            <div>
                              <h2>Section Analysis</h2>
                              <p>
                                Review which resume sections are present or
                                missing.
                              </p>
                            </div>
                          </div>

                          <div className="rp-skills-grid">
                            {(atsData.section_analysis || []).map(
                              (section, index) => (
                                <div className="rp-skill-card" key={index}>
                                  <div className="rp-skill-card-top">
                                    <span className="rp-skill-icon">
                                      {section.found ? "✓" : "!"}
                                    </span>
                                    <span className="rp-skill-count">
                                      {section.weight}%
                                    </span>
                                  </div>

                                  <h3>{section.name}</h3>
                                  <p>
                                    {section.found
                                      ? "Section found in your resume."
                                      : "This section needs improvement."}
                                  </p>

                                  <div className="rp-skill-empty">
                                    {section.found
                                      ? "Completed"
                                      : "Missing"}
                                  </div>
                                </div>
                              )
                            )}
                          </div>

                          <div className="rp-section-heading" style={{ marginTop: 28 }}>
                            <div>
                              <h2>Improvement Suggestions</h2>
                              <p>
                                Recommendations to improve your resume quality.
                              </p>
                            </div>
                          </div>

                          <div className="rp-skills-grid">
                            {atsData.suggestions?.length > 0 ? (
                              atsData.suggestions.map((suggestion, index) => (
                                <div className="rp-skill-card" key={index}>
                                  <div className="rp-skill-icon">✦</div>
                                  <p>{suggestion}</p>
                                </div>
                              ))
                            ) : (
                              <div className="rp-skill-card">
                                <h3>Great work!</h3>
                                <p>
                                  No improvement suggestions are available.
                                </p>
                              </div>
                            )}
                          </div>

                          <div className="rp-recommendation">
                            <div className="rp-recommend-icon">ℹ</div>
                            <div>
                              <h3>Important Note</h3>
                              <p>
                                {atsData.note ||
                                  "This is a general resume-quality score, not a guarantee of passing any employer's ATS."}
                              </p>
                            </div>
                          </div>
                        </>
                      )}

                      {!atsLoading && !atsError && !atsData && (
                        <div className="rp-empty-box">
                          <div className="rp-empty-icon">🔍</div>
                          <h3>ATS Analysis</h3>
                          <p>
                            Select a resume to view its ATS analysis.
                          </p>
                        </div>
                      )}
                    </>
                  )}

                  {/* RAW TEXT TAB */}
                  {activeTab === "raw" && (
                    <>
                      <div className="rp-section-heading">
                        <div>
                          <h2>Raw Extracted Text</h2>
                          <p>
                            Original text extracted from the selected resume.
                          </p>
                        </div>
                      </div>

                      <div className="rp-raw-panel">
                        <pre>
                          {resume.rawText ||
                            "No extracted text is available for this resume."}
                        </pre>
                      </div>
                    </>
                  )}

                  {/* JSON TAB */}
                  {activeTab === "json" && (
                    <>
                      <div className="rp-section-heading">
                        <div>
                          <h2>JSON Schema View</h2>
                          <p>
                            Structured output returned by the resume parser.
                          </p>
                        </div>
                      </div>

                      <div className="rp-raw-panel">
                        <pre>
                          {JSON.stringify(parsedData, null, 2)}
                        </pre>
                      </div>
                    </>
                  )}
                </div>
              </section>

              {/* MATCHING RESULTS */}
              {matchingResults.length > 0 && (
                <section className="rp-skills-section">
                  <div className="rp-section-heading">
                    <div>
                      <div className="rp-card-label">CAREER OPPORTUNITIES</div>
                      <h2>Matching Internship Results</h2>
                      <p>
                        Opportunities returned during resume processing.
                      </p>
                    </div>
                    <div className="rp-total-skills">
                      <strong>{matchingResults.length}</strong>
                      <span>MATCHES</span>
                    </div>
                  </div>

                  <div className="rp-skills-grid">
                    {matchingResults.map((item, index) => (
                      <div
                        className="rp-skill-card"
                        key={item.id || item.internship_id || index}
                      >
                        <div className="rp-skill-icon">💼</div>
                        <h3>
                          {item.title ||
                            item.role ||
                            "Internship Opportunity"}
                        </h3>
                        <p>{item.company || "Company not specified"}</p>

                        {item.location && (
                          <div className="rp-skill-empty">
                            📍 {item.location}
                          </div>
                        )}

                        {item.match_score !== undefined && (
                          <div className="rp-skill-count">
                            {item.match_score}% Match
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </>
      )}

      {/* FOOTER */}
      <div className="rp-bottom-note">
        <span>✦</span>
        <p>
          AI Career Companion · Resume Intelligence · Build your career with
          confidence.
        </p>
      </div>
    </div>
  );
}

export default ResumeParser;
