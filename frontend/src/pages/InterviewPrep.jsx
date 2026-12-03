
import React, { useState, useEffect, useRef, useCallback } from "react";
import "./InterviewPrep.css";

const API_BASE = "http://localhost:8000";

// Format bold and italic text inside AI answers
const renderInlineFormatting = (text) => {
  const parts = String(text).split(
    /(\*\*\*.*?\*\*\*|\*\*.*?\*\*|__.*?__|\*[^*]+?\*|_[^_]+?_)/g
  );

  return parts.map((part, index) => {
    if (part.startsWith("***") && part.endsWith("***")) {
      return <strong key={index}>{part.slice(3, -3)}</strong>;
    }

    if (
      (part.startsWith("**") && part.endsWith("**")) ||
      (part.startsWith("__") && part.endsWith("__"))
    ) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }

    if (
      (part.startsWith("*") && part.endsWith("*")) ||
      (part.startsWith("_") && part.endsWith("_"))
    ) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }

    return part;
  });
};

// Convert Markdown headings and lists into clean readable points
const renderFormattedMessage = (content) => {
  const lines = String(content || "")
    .replace(/\r/g, "")
    .split("\n");

  const elements = [];
  let bulletItems = [];
  let numberedItems = [];

  const flushLists = () => {
    if (bulletItems.length > 0) {
      elements.push(
        <ul className="ip-answer-list" key={`ul-${elements.length}`}>
          {bulletItems.map((item, index) => (
            <li key={index}>{renderInlineFormatting(item)}</li>
          ))}
        </ul>
      );
      bulletItems = [];
    }

    if (numberedItems.length > 0) {
      elements.push(
        <ol className="ip-answer-list" key={`ol-${elements.length}`}>
          {numberedItems.map((item, index) => (
            <li key={index}>{renderInlineFormatting(item)}</li>
          ))}
        </ol>
      );
      numberedItems = [];
    }
  };

  lines.forEach((originalLine, index) => {
    const line = originalLine.trim();

    if (!line) {
      flushLists();
      return;
    }

    // Ignore Markdown horizontal separators
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(line)) {
      flushLists();
      return;
    }

    // Format headings
    if (/^#{1,6}\s+/.test(line)) {
      flushLists();

      const heading = line.replace(/^#{1,6}\s+/, "");

      elements.push(
        <h4 className="ip-answer-heading" key={`heading-${index}`}>
          {renderInlineFormatting(heading)}
        </h4>
      );
      return;
    }

    // Format bullet points
    if (/^[-*•]\s+/.test(line)) {
      if (numberedItems.length) flushLists();

      bulletItems.push(line.replace(/^[-*•]\s+/, ""));
      return;
    }

    // Format numbered points
    if (/^\d+[.)]\s+/.test(line)) {
      if (bulletItems.length) flushLists();

      numberedItems.push(line.replace(/^\d+[.)]\s+/, ""));
      return;
    }

    flushLists();

    elements.push(
      <p className="ip-answer-paragraph" key={`paragraph-${index}`}>
        {renderInlineFormatting(line)}
      </p>
    );
  });

  flushLists();

  return elements;
};

const InterviewPrep = ({ resumeId }) => {
  const chatMessagesRef = useRef(null);

  // ==================== STATES ====================

  const [activeTab, setActiveTab] = useState("Overview");
  const [selectedRole, setSelectedRole] = useState("");
  const [message, setMessage] = useState("");

  const [messages, setMessages] = useState([
    {
      from: "ai",
      text: "Hello! I'm your AI Career Coach. I can help you discover suitable roles, prepare for interviews and understand your learning gaps. What would you like to prepare for today?",
    },
  ]);

  const [file, setFile] = useState(null);
  const [documentId, setDocumentId] = useState(null);
  const [questionType, setQuestionType] = useState("Technical");

  const [rolesData, setRolesData] = useState({
    roles: [],
    strongest_skills: [],
    overall_summary: "",
  });

  const [questions, setQuestions] = useState([]);
  const [roadmap, setRoadmap] = useState([]);

  const [loading, setLoading] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (activeTab === "AI Chat" && chatMessagesRef.current) {
      chatMessagesRef.current.scrollTo({
        top: chatMessagesRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, chatLoading, activeTab]);

  const [detectedResumeId, setDetectedResumeId] = useState(null);

  const token = localStorage.getItem("accessToken");
  const activeResumeId = resumeId || detectedResumeId;

  const tabs = [
    "Overview",
    "AI Chat",
    "Role Recommendations",
    "Interview Preparation",
    "Document Q&A",
  ];

  // ==================== API HELPER ====================

  const apiCall = useCallback(async (url, options = {}) => {
    if (!token) {
      throw new Error("Please login first.");
    }

    const headers = {
      Authorization: `Bearer ${token}`,
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...options.headers,
    };

    const res = await fetch(`${API_BASE}${url}`, {
      ...options,
      headers,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(
        data.detail || data.message || "Something went wrong."
      );
    }

    return data;
  }, [token]);

  // ==================== 1. FETCH RESUME ID ====================

  useEffect(() => {
    if (resumeId) {
      setDetectedResumeId(null);
      return;
    }

    if (!token) {
      setError("Please login to access Interview Preparation.");
      return;
    }

    let cancelled = false;

    const fetchResume = async () => {
      try {
        setError("");

        const data = await apiCall("/resumes");
        const resumeList = data.resumes || [];

        if (!resumeList.length) {
          setError("Please upload your resume first.");
          return;
        }

        const availableResume = resumeList.find(
          (resume) => resume.resume_id
        );

        if (!availableResume) {
          setError("No valid resume ID found.");
          return;
        }

        if (!cancelled) {
          setDetectedResumeId(availableResume.resume_id);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Resume fetch error:", err);
          setError(err.message);
        }
      }
    };

    fetchResume();

    return () => {
      cancelled = true;
    };
  }, [resumeId, token, apiCall]);

  // ==================== 2. FETCH ROLES ====================

  const fetchRoles = useCallback(async () => {
    if (!activeResumeId) return;

    try {
      setLoading(true);
      setError("");

      const data = await apiCall(
        `/interview-prep/roles/${activeResumeId}`
      );

      setRolesData({
        roles: data.roles || [],
        strongest_skills: data.strongest_skills || [],
        overall_summary: data.overall_summary || "",
      });

      if (data.roles?.length > 0) {
        setSelectedRole((previousRole) => {
          const roleExists = data.roles.some(
            (item) => item.role === previousRole
          );

          return roleExists ? previousRole : data.roles[0].role;
        });
      } else {
        setSelectedRole("");
      }
    } catch (err) {
      console.error("Role fetch error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeResumeId, apiCall]);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  // ==================== 3. AI CHAT ====================

  const sendMessage = async (text = message) => {
    if (!text.trim() || !activeResumeId || chatLoading) return;

    const userMsg = text.trim();

    const history = messages
      .filter((item) => item.from === "user" || item.from === "ai")
      .slice(-8)
      .map((item) => ({
        role: item.from === "user" ? "user" : "assistant",
        content: item.text,
      }));

    setMessages((prev) => [
      ...prev,
      { from: "user", text: userMsg },
    ]);

    setMessage("");
    setChatLoading(true);

    try {
      const data = await apiCall(
        `/interview-prep/chat/${activeResumeId}`,
        {
          method: "POST",
          body: JSON.stringify({
            message: userMsg,
            role: selectedRole || null,
            history,
          }),
        }
      );

      setMessages((prev) => [
        ...prev,
        {
          from: "ai",
          text: data.response || "Sorry, I couldn't generate a response.",
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { from: "ai", text: `Error: ${err.message}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // ==================== 4. FETCH QUESTIONS ====================

  const fetchQuestions = useCallback(async () => {
    if (!activeResumeId || !selectedRole) return;

    try {
      setLoading(true);

      const data = await apiCall(
        `/interview-prep/questions/${activeResumeId}`,
        {
          method: "POST",
          body: JSON.stringify({
            role: selectedRole,
            question_type: questionType,
            count: 8,
          }),
        }
      );

      setQuestions(data.questions || []);
    } catch (err) {
      console.error("Question fetch error:", err);
      setQuestions([]);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeResumeId, selectedRole, questionType, apiCall]);

  useEffect(() => {
    if (activeTab === "Interview Preparation") {
      fetchQuestions();
    }
  }, [activeTab, fetchQuestions]);

  // ==================== 5. ANSWER GUIDANCE ====================

  const getAnswerGuidance = async (questionText) => {
    if (!activeResumeId || !selectedRole) return;

    setActiveTab("AI Chat");

    setMessages((prev) => [
      ...prev,
      {
        from: "user",
        text: `Help me prepare an answer for: ${questionText}`,
      },
    ]);

    setChatLoading(true);

    try {
      const data = await apiCall(
        `/interview-prep/answer/${activeResumeId}`,
        {
          method: "POST",
          body: JSON.stringify({
            role: selectedRole,
            question: questionText,
          }),
        }
      );

      setMessages((prev) => [
        ...prev,
        {
          from: "ai",
          text: data.answer_guidance || "No guidance available.",
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { from: "ai", text: `Error: ${err.message}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // ==================== 6. FETCH ROADMAP ====================

  const fetchRoadmap = useCallback(async () => {
    if (!activeResumeId || !selectedRole) return;

    try {
      const data = await apiCall(
        `/interview-prep/roadmap/${activeResumeId}`,
        {
          method: "POST",
          body: JSON.stringify({ role: selectedRole }),
        }
      );

      setRoadmap(data.roadmap || data.steps || []);
    } catch (err) {
      console.error("Roadmap error:", err);
      setRoadmap([]);
    }
  }, [activeResumeId, selectedRole, apiCall]);

  useEffect(() => {
    if (
      activeTab === "Interview Preparation" &&
      selectedRole
    ) {
      fetchRoadmap();
    }
  }, [activeTab, selectedRole, fetchRoadmap]);

  // ==================== 7. DOCUMENT UPLOAD ====================

  const handleDocumentUpload = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      setLoading(true);

      const data = await apiCall(
        "/interview-prep/document/upload",
        {
          method: "POST",
          body: formData,
        }
      );

      setDocumentId(data.document_id);
      alert("Document uploaded successfully!");
    } catch (err) {
      alert("Upload failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ==================== 8. DOCUMENT Q&A ====================

  const askDocumentQuestion = async (question) => {
    if (!documentId || !question.trim() || chatLoading) return;

    setActiveTab("AI Chat");

    setMessages((prev) => [
      ...prev,
      { from: "user", text: question },
    ]);

    setChatLoading(true);

    try {
      const data = await apiCall(
        `/interview-prep/document/${documentId}/ask`,
        {
          method: "POST",
          body: JSON.stringify({ question }),
        }
      );

      setMessages((prev) => [
        ...prev,
        {
          from: "ai",
          text: data.answer || "No answer found in the document.",
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { from: "ai", text: `Error: ${err.message}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  // ==================== SUGGESTIONS ====================

  const suggestions = [
    "Which role is suitable for my resume?",
    "Generate Python interview questions",
    "Give me HR interview questions",
    "Create my interview preparation roadmap",
  ];

  // ==================== ROLE CARD ====================

  const RoleCard = ({ role, onPrepare }) => (
    <div className="ip-role-card">
      <div className="ip-role-top">
        <div className="ip-role-icon purple">✧</div>
        <span className="ip-match-label">
          {role.match_percentage || 0}% Match
        </span>
      </div>

      <h3>{role.role}</h3>

      <div className="ip-match-track">
        <span
          style={{
            width: `${role.match_percentage || 0}%`,
          }}
        ></span>
      </div>

      <strong className="ip-small-heading">Relevant skills</strong>

      <div className="ip-skill-tags">
        {(role.matching_skills || []).map((skill) => (
          <span key={skill}>{skill}</span>
        ))}
      </div>

      <strong className="ip-small-heading">Skills to develop</strong>

      <div className="ip-skill-tags missing">
        {(role.missing_skills || []).map((skill) => (
          <span key={skill}>{skill}</span>
        ))}
      </div>

      <button onClick={onPrepare}>
        Prepare for this role →
      </button>
    </div>
  );

  // ==================== RENDER ====================

  return (
    <div className="ip-page">

      {/* HEADER */}

      <div className="ip-header">
        <div>
          <span className="ip-eyebrow">
            AI CAREER COMPANION / CAREER COACH
          </span>
          <h1>Interview Preparation</h1>
          <p>
            Your personal AI-powered interview preparation workspace.
          </p>
        </div>
        <div className="ip-header-icon">✧</div>
      </div>

      {/* TABS */}

      <div className="ip-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "ip-tab active" : "ip-tab"}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ERROR */}

      {error && (
        <div
          className="ip-info-note"
          style={{
            background: "#fff0f0",
            color: "#b33",
            marginBottom: 20,
          }}
        >
          {error}
        </div>
      )}

      {/* ==================== OVERVIEW ==================== */}

      {activeTab === "Overview" && (
        <>
          <section className="ip-hero">
            <div>
              <span className="ip-pill">
                ✦ YOUR CAREER COACH IS READY
              </span>

              <h2>
                Prepare smarter.
                <br />
                <span>Interview with confidence.</span>
              </h2>

              <p>
                Discover suitable career roles, practice personalized
                interview questions and build your preparation roadmap.
              </p>

              <button onClick={() => setActiveTab("AI Chat")}>
                Start AI Preparation <span>→</span>
              </button>
            </div>

            <div className="ip-hero-art">
              <div className="ip-art-circle">✧</div>

              <div className="ip-art-card">
                <span>AI CAREER COACH</span>
                <strong>Your next opportunity starts here.</strong>
                <small>Personalized interview guidance</small>
              </div>
            </div>
          </section>

          <div className="ip-section-heading">
            <div>
              <span className="ip-eyebrow">YOUR PROFILE</span>
              <h2>Preparation Overview</h2>
            </div>

            <span className="ip-status">
              {activeResumeId
                ? "Resume Connected ✓"
                : "Resume not connected"}
            </span>
          </div>

          {rolesData.overall_summary && (
            <div
              className="ip-info-note"
              style={{ marginBottom: 25 }}
            >
              <strong>AI Summary:</strong>{" "}
              {rolesData.overall_summary}
            </div>
          )}

          <div className="ip-section-heading">
            <div>
              <span className="ip-eyebrow">CAREER DISCOVERY</span>
              <h2>Explore Recommended Roles</h2>
            </div>

            <button
              className="ip-text-button"
              onClick={() => setActiveTab("Role Recommendations")}
            >
              View all →
            </button>
          </div>

          <div className="ip-role-grid">
            {loading ? (
              <p>Loading roles...</p>
            ) : rolesData.roles.length > 0 ? (
              rolesData.roles.slice(0, 3).map((role, idx) => (
                <RoleCard
                  key={idx}
                  role={role}
                  onPrepare={() => {
                    setSelectedRole(role.role);
                    setActiveTab("Interview Preparation");
                  }}
                />
              ))
            ) : (
              <p>
                No roles found. Please make sure resume is uploaded.
              </p>
            )}
          </div>
        </>
      )}

      {/* ==================== AI CHAT ==================== */}

      {activeTab === "AI Chat" && (
        <div className="ip-chat-layout">
          <section className="ip-chat-main">

            <div className="ip-chat-heading">
              <div className="ip-coach-icon">✧</div>

              <div>
                <h2>AI Career Coach</h2>
                <span>Personalized interview assistant</span>
              </div>

              <span className="ip-online">● Ready</span>
            </div>

            <div
              className="ip-chat-messages"
              ref={chatMessagesRef}
            >
              {messages.map((item, index) => (
                <div
                  className={`ip-message ${item.from}`}
                  key={index}
                >
                  {item.from === "ai" && (
                    <span className="ip-message-icon">✧</span>
                  )}

                  {item.from === "ai" ? (
                    <div className="ip-formatted-answer">
                      {renderFormattedMessage(item.text)}
                    </div>
                  ) : (
                    <p className="ip-answer-paragraph">
                      {item.text}
                    </p>
                  )}
                </div>
              ))}

              {chatLoading && (
                <div className="ip-message ai">
                  <span className="ip-message-icon">✧</span>

                  <div className="ip-formatted-answer">
                    <p className="ip-answer-paragraph">
                      Thinking...
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="ip-suggestions">
              {suggestions.map((item) => (
                <button
                  key={item}
                  onClick={() => sendMessage(item)}
                  disabled={chatLoading || !activeResumeId}
                >
                  {item}
                </button>
              ))}
            </div>

            <form
              className="ip-chat-input"
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
            >
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ask anything about your interview preparation..."
                disabled={chatLoading}
              />

              <button
                type="submit"
                disabled={
                  chatLoading ||
                  !message.trim() ||
                  !activeResumeId
                }
              >
                ↑
              </button>
            </form>
          </section>

          <aside className="ip-chat-sidebar">
            <h3>Preparation Assistant</h3>
            <p>Things you can ask your AI coach</p>

            {suggestions.map((item, index) => (
              <button
                key={item}
                onClick={() => sendMessage(item)}
                disabled={chatLoading || !activeResumeId}
              >
                <span>0{index + 1}</span>
                {item}
              </button>
            ))}
          </aside>
        </div>
      )}

      {/* ==================== ROLE RECOMMENDATIONS ==================== */}

      {activeTab === "Role Recommendations" && (
        <>
          <div className="ip-section-heading">
            <div>
              <span className="ip-eyebrow">CAREER MATCHING</span>
              <h2>Recommended Career Roles</h2>
              <p>
                Explore roles based on your skills and qualifications.
              </p>
            </div>
          </div>

          {rolesData.overall_summary && (
            <div
              className="ip-info-note"
              style={{ marginBottom: 20 }}
            >
              <strong>Summary:</strong>{" "}
              {rolesData.overall_summary}
            </div>
          )}

          <div className="ip-role-grid">
            {rolesData.roles.length > 0 ? (
              rolesData.roles.map((role, idx) => (
                <RoleCard
                  key={idx}
                  role={role}
                  onPrepare={() => {
                    setSelectedRole(role.role);
                    setActiveTab("Interview Preparation");
                  }}
                />
              ))
            ) : (
              <p>No recommended roles available.</p>
            )}
          </div>
        </>
      )}

      {/* ==================== INTERVIEW PREPARATION ==================== */}

      {activeTab === "Interview Preparation" && (
        <>
          <div className="ip-prep-banner">
            <span className="ip-eyebrow">
              ROLE-SPECIFIC LEARNING
            </span>

            <h2>Let's prepare for your interview.</h2>

            <p>
              Select a role and practice technical and HR questions.
            </p>

            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              {rolesData.roles.map((role, idx) => (
                <option key={idx} value={role.role}>
                  {role.role}
                </option>
              ))}
            </select>
          </div>

          <div className="ip-question-controls">
            <button
              className={
                questionType === "Technical" ? "selected" : ""
              }
              onClick={() => setQuestionType("Technical")}
            >
              💻 Technical Questions
            </button>

            <button
              className={questionType === "HR" ? "selected" : ""}
              onClick={() => setQuestionType("HR")}
            >
              ✧ HR Questions
            </button>
          </div>

          <div className="ip-question-list">
            {loading ? (
              <p>Loading questions...</p>
            ) : questions.length > 0 ? (
              questions.map((q, index) => (
                <div
                  className="ip-question-card"
                  key={index}
                >
                  <span>
                    QUESTION 0{index + 1} • {q.difficulty} • {q.topic}
                  </span>

                  <h3>{q.question}</h3>

                  <button
                    onClick={() => getAnswerGuidance(q.question)}
                  >
                    Get Answer Guidance →
                  </button>
                </div>
              ))
            ) : (
              <p>No questions generated yet.</p>
            )}
          </div>

          {/* ROADMAP */}

          <div className="ip-section-heading">
            <div>
              <span className="ip-eyebrow">
                YOUR LEARNING JOURNEY
              </span>
              <h2>Preparation Roadmap</h2>
            </div>
          </div>

          <div className="ip-roadmap">
            {roadmap.length > 0 ? (
              roadmap.map((item, index) => (
                <div
                  className="ip-roadmap-item"
                  key={index}
                >
                  <span>
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>

                    {item.topics_to_learn && (
                      <p
                        style={{
                          fontSize: 11,
                          color: "#8864b9",
                          marginTop: 6,
                        }}
                      >
                        <strong>Topics:</strong>{" "}
                        {Array.isArray(item.topics_to_learn)
                          ? item.topics_to_learn.join(", ")
                          : item.topics_to_learn}
                      </p>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p>Roadmap will appear here once generated.</p>
            )}
          </div>
        </>
      )}

      {/* ==================== DOCUMENT Q&A ==================== */}

      {activeTab === "Document Q&A" && (
        <div className="ip-document-layout">

          <section className="ip-upload-panel">
            <div className="ip-upload-icon">⇧</div>

            <h2>Upload your study material</h2>

            <p>
              Upload PDF or DOCX files to ask questions about their content.
            </p>

            <label className="ip-upload-area">
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={(e) =>
                  setFile(e.target.files[0] || null)
                }
              />

              <span>＋</span>

              <strong>Choose a PDF or DOCX file</strong>

              <small>
                Click to browse files from your device
              </small>
            </label>

            {file && (
              <div className="ip-file-preview">
                <span>▤</span>

                <div>
                  <strong>{file.name}</strong>

                  <small>
                    {(file.size / 1024).toFixed(1)} KB
                  </small>
                </div>

                <button onClick={() => setFile(null)}>
                  ✕
                </button>
              </div>
            )}

            <button
              className="ip-upload-button"
              disabled={!file || loading}
              onClick={handleDocumentUpload}
            >
              {loading
                ? "Uploading..."
                : "Upload & Extract Content →"}
            </button>

            {documentId && (
              <div
                style={{
                  marginTop: 20,
                  textAlign: "left",
                }}
              >
                <p
                  style={{
                    fontSize: 12,
                    color: "#66b58d",
                    marginBottom: 10,
                  }}
                >
                  ✓ Document ready. Ask questions below:
                </p>

                <input
                  type="text"
                  placeholder="Ask a question about the document..."
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      e.target.value.trim()
                    ) {
                      askDocumentQuestion(
                        e.target.value.trim()
                      );

                      e.target.value = "";
                    }
                  }}
                  style={{
                    width: "100%",
                    padding: "12px 14px",
                    borderRadius: 10,
                    border: "1px solid #e9e0f3",
                    fontSize: 13,
                  }}
                />
              </div>
            )}
          </section>

          <section className="ip-document-help">
            <span className="ip-eyebrow">
              DOCUMENT ASSISTANT
            </span>

            <h2>What can you do?</h2>

            {[
              [
                "Ask questions",
                "Get answers based on your uploaded material.",
              ],
              [
                "Generate interview questions",
                "Create relevant questions from document content.",
              ],
              [
                "Understand topics",
                "Get simple explanations of difficult concepts.",
              ],
              [
                "Generate answers",
                "Practice answers using your study notes.",
              ],
            ].map(([title, desc]) => (
              <div className="ip-help-item" key={title}>
                <span>✧</span>

                <div>
                  <strong>{title}</strong>
                  <p>{desc}</p>
                </div>
              </div>
            ))}
          </section>

        </div>
      )}

    </div>
  );
};

export default InterviewPrep;
