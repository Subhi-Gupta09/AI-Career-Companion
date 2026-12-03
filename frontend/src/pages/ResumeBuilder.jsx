import React, { useEffect, useMemo, useState } from "react";
import "./ResumeBuilder.css";

const RESUME_KEY = "careerai_resume_documents";
const CV_KEY = "careerai_cv_documents";

const resumeSections = [
  {
    id: "personal",
    title: "Personal Information",
    fields: [
      ["fullName", "Full Name"],
      ["email", "Email Address", "email"],
      ["phone", "Phone Number"],
      ["location", "Location"],
      ["jobTitle", "Professional Title"],
      ["linkedin", "LinkedIn URL"],
      ["github", "GitHub URL"],
      ["portfolio", "Portfolio URL"]
    ]
  },
  {
    id: "summary",
    title: "Professional Summary",
    fields: [["summary", "Professional Summary", "textarea"]]
  },
  {
    id: "education",
    title: "Education",
    repeat: true,
    fields: [
      ["degree", "Degree / Course"],
      ["institution", "College / University"],
      ["year", "Graduation Year"],
      ["score", "CGPA / Percentage"]
    ]
  },
  {
    id: "experience",
    title: "Work Experience",
    repeat: true,
    fields: [
      ["role", "Job Title"],
      ["company", "Company"],
      ["duration", "Duration"],
      ["description", "Responsibilities / Achievements", "textarea"]
    ]
  },
  {
    id: "projects",
    title: "Projects",
    repeat: true,
    fields: [
      ["name", "Project Name"],
      ["technologies", "Technologies Used"],
      ["description", "Project Description", "textarea"],
      ["link", "Project Link"]
    ]
  },
  {
    id: "skills",
    title: "Skills",
    fields: [["skills", "Technical & Professional Skills", "textarea"]]
  },
  {
    id: "certifications",
    title: "Certifications",
    repeat: true,
    fields: [
      ["name", "Certificate Name"],
      ["issuer", "Issuing Organization"],
      ["year", "Year"]
    ]
  },
  {
    id: "additional",
    title: "Additional Details",
    fields: [
      ["achievements", "Achievements & Awards", "textarea"],
      ["languages", "Languages", "text"]
    ]
  }
];

const cvSections = [
  {
    id: "personal",
    title: "Personal Information",
    fields: [
      ["fullName", "Full Name"],
      ["email", "Email Address", "email"],
      ["phone", "Phone Number"],
      ["location", "Location"],
      ["linkedin", "LinkedIn URL"],
      ["website", "Personal Website"],
      ["jobTitle", "Professional Title"]
    ]
  },
  {
    id: "profile",
    title: "Professional Profile",
    fields: [
      ["profile", "Career / Professional Profile", "textarea"],
      ["objective", "Career Objective", "textarea"]
    ]
  },
  {
    id: "education",
    title: "Education History",
    repeat: true,
    fields: [
      ["degree", "Degree / Qualification"],
      ["institution", "Institution"],
      ["year", "Year / Duration"],
      ["score", "Grade / CGPA"],
      ["details", "Details / Coursework", "textarea"]
    ]
  },
  {
    id: "experience",
    title: "Employment History",
    repeat: true,
    fields: [
      ["role", "Position / Role"],
      ["company", "Organization"],
      ["duration", "Duration"],
      ["description", "Responsibilities & Achievements", "textarea"]
    ]
  },
  {
    id: "research",
    title: "Research Experience",
    repeat: true,
    fields: [
      ["title", "Research Title"],
      ["institution", "Institution / Lab"],
      ["duration", "Duration"],
      ["description", "Research Details", "textarea"]
    ]
  },
  {
    id: "publications",
    title: "Publications",
    repeat: true,
    fields: [
      ["title", "Publication Title"],
      ["publisher", "Journal / Publisher"],
      ["year", "Year"],
      ["link", "Publication Link"],
      ["description", "Abstract / Details", "textarea"]
    ]
  },
  {
    id: "projects",
    title: "Projects",
    repeat: true,
    fields: [
      ["name", "Project Name"],
      ["technologies", "Tools / Technologies"],
      ["description", "Project Details", "textarea"],
      ["link", "Project Link"]
    ]
  },
  {
    id: "skills",
    title: "Skills & Expertise",
    fields: [["skills", "Skills & Areas of Expertise", "textarea"]]
  },
  {
    id: "certifications",
    title: "Certifications",
    repeat: true,
    fields: [
      ["name", "Certification"],
      ["issuer", "Issuing Organization"],
      ["year", "Year"]
    ]
  },
  {
    id: "awards",
    title: "Awards & Achievements",
    repeat: true,
    fields: [
      ["title", "Award / Achievement"],
      ["organization", "Organization"],
      ["year", "Year"],
      ["details", "Details", "textarea"]
    ]
  },
  {
    id: "languages",
    title: "Languages",
    fields: [["languages", "Languages & Proficiency", "textarea"]]
  },
  {
    id: "references",
    title: "References",
    repeat: true,
    fields: [
      ["name", "Reference Name"],
      ["position", "Position"],
      ["organization", "Organization"],
      ["email", "Email / Contact"]
    ]
  },
  {
    id: "additional",
    title: "Additional Information",
    fields: [
      ["memberships", "Professional Memberships", "textarea"],
      ["interests", "Interests & Other Information", "textarea"]
    ]
  }
];

const templates = [
  {
    id: "classic",
    name: "Classic Professional",
    description: "Traditional and formal"
  },
  {
    id: "modern",
    name: "Modern Minimal",
    description: "Clean and contemporary"
  },
  {
    id: "executive",
    name: "Elegant Executive",
    description: "Polished and sophisticated"
  }
];

const makeEmpty = (sections) => {
  return Object.fromEntries(
    sections.map(section => [
      section.id,
      section.repeat
        ? [{}]
        : Object.fromEntries(
            section.fields.map(field => [field[0], ""])
          )
    ])
  );
};

const readSaved = (key) => {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

function ResumeBuilder() {
  const [mode, setMode] = useState("home");
  const [type, setType] = useState("resume");

  const [forms, setForms] = useState({
    resume: makeEmpty(resumeSections),
    cv: makeEmpty(cvSections)
  });

  const [templatesByType, setTemplatesByType] = useState({
    resume: "modern",
    cv: "classic"
  });

  const [names, setNames] = useState({
    resume: "My Resume",
    cv: "My CV"
  });

  const [targets, setTargets] = useState({
    resume: "",
    cv: ""
  });

  const [prompts, setPrompts] = useState({
    resume: "",
    cv: ""
  });

  const [activeSection, setActiveSection] = useState(0);
  const [showSaved, setShowSaved] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);

  const [saved, setSaved] = useState({
    resume: readSaved(RESUME_KEY),
    cv: readSaved(CV_KEY)
  });

  const sections =
    type === "resume" ? resumeSections : cvSections;

  const form = forms[type];
  const template = templatesByType[type];
  const documentName = names[type];
  const targetRole = targets[type];
  const aiPrompt = prompts[type];

  useEffect(() => {
    localStorage.setItem(RESUME_KEY, JSON.stringify(saved.resume));
  }, [saved.resume]);

  useEffect(() => {
    localStorage.setItem(CV_KEY, JSON.stringify(saved.cv));
  }, [saved.cv]);

  const updateForm = (sectionId, key, value, index = null) => {
    setForms(previous => {
      const next = { ...previous[type] };

      if (index !== null) {
        next[sectionId] = next[sectionId].map((item, i) =>
          i === index ? { ...item, [key]: value } : item
        );
      } else {
        next[sectionId] = {
          ...next[sectionId],
          [key]: value
        };
      }

      return {
        ...previous,
        [type]: next
      };
    });
  };

  const addItem = (sectionId) => {
    setForms(previous => ({
      ...previous,
      [type]: {
        ...previous[type],
        [sectionId]: [
          ...previous[type][sectionId],
          {}
        ]
      }
    }));
  };

  const removeItem = (sectionId, index) => {
    setForms(previous => ({
      ...previous,
      [type]: {
        ...previous[type],
        [sectionId]: previous[type][sectionId].filter(
          (_, i) => i !== index
        )
      }
    }));
  };

  const completion = useMemo(() => {
    const personal = form.personal || {};

    const checks = [
      personal.fullName,
      personal.email,
      form.summary?.summary || form.profile?.profile,
      form.education?.some(item => item.degree || item.institution),
      form.skills?.skills,
      form.projects?.some(item => item.name)
    ];

    return Math.round(
      checks.filter(Boolean).length / checks.length * 100
    );
  }, [form]);

  const changeType = (nextType) => {
    setType(nextType);
    setActiveSection(0);
    setUploadFile(null);
    setMode("editor");
  };

  const startNew = () => {
    setForms(previous => ({
      ...previous,
      [type]: makeEmpty(sections)
    }));

    setNames(previous => ({
      ...previous,
      [type]: type === "resume" ? "My Resume" : "My CV"
    }));

    setTargets(previous => ({
      ...previous,
      [type]: ""
    }));

    setActiveSection(0);
    setMode("editor");
  };

  const saveDocument = () => {
    const doc = {
      id: Date.now(),
      name: documentName.trim() ||
        (type === "resume" ? "Untitled Resume" : "Untitled CV"),
      type,
      form: JSON.parse(JSON.stringify(form)),
      template,
      targetRole,
      updatedAt: new Date().toLocaleString()
    };

    setSaved(previous => ({
      ...previous,
      [type]: [
        doc,
        ...previous[type].filter(item => item.name !== doc.name)
      ]
    }));

    alert(`${type === "resume" ? "Resume" : "CV"} saved successfully!`);
  };
  const openDocument = (doc) => {
    setType(doc.type);

    setForms(previous => ({
      ...previous,
      [doc.type]: doc.form
    }));

    setNames(previous => ({
      ...previous,
      [doc.type]: doc.name
    }));

    setTargets(previous => ({
      ...previous,
      [doc.type]: doc.targetRole || ""
    }));

    setTemplatesByType(previous => ({
      ...previous,
      [doc.type]: doc.template || "modern"
    }));

    setActiveSection(0);
    setShowSaved(false);
    setMode("editor");
  };

  const deleteDocument = (id) => {
    if (!window.confirm("Delete this saved document?")) return;

    setSaved(previous => ({
      ...previous,
      [type]: previous[type].filter(item => item.id !== id)
    }));
  };

  const handleUpload = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!/\.(pdf|doc|docx)$/i.test(file.name)) {
      alert("Please select a PDF, DOC or DOCX file.");
      event.target.value = "";
      return;
    }

    setUploadFile(file);
  };

  const exportDocument = (format) => {
    alert(
      `${format} export needs the document-generation backend connection.`
    );
  };

  const createWithAI = () => {
    if (!aiPrompt.trim()) {
      alert("Please describe the document you want to create.");
      return;
    }

    alert("AI generation will be connected to your AI backend.");
  };

  const previewPersonal = form.personal || {};

  const getText = (section) => {
    const value = form[section.id];
    return section.repeat ? value || [] : value || {};
  };

  if (mode === "home") {
    return (
      <div className="rb-page">
        <div className="rb-header">
          <div>
            <div className="rb-breadcrumb">
              Dashboard / Career Documents
            </div>

            <p className="rb-eyebrow">
              YOUR CAREER, YOUR STORY
            </p>

            <h1>Resume & CV Studio</h1>

            <p>
              Create, customize and manage your professional documents.
            </p>
          </div>

          <button
            className="rb-secondary-btn"
            onClick={() => setShowSaved(true)}
          >
            My Documents
          </button>
        </div>

        <div className="rb-welcome-card">
          <div>
            <span className="rb-eyebrow">
              LET'S BUILD YOUR FUTURE
            </span>

            <h2>Make your next opportunity count ✨</h2>

            <p>
              Choose the document that matches your career goals.
              Each builder has its own sections, templates and saved documents.
            </p>
          </div>

          <div className="rb-welcome-icon">✦</div>
        </div>

        <div className="rb-choice-grid">
          <button
            className="rb-choice-card resume-choice"
            onClick={() => changeType("resume")}
          >
            <span className="rb-choice-icon">📄</span>

            <span className="rb-choice-tag">
              JOB APPLICATIONS
            </span>

            <strong>Resume Builder</strong>

            <span>
              Create a concise, targeted resume with skills,
              education, experience and projects.
            </span>

            <b>Build my Resume <span>→</span></b>
          </button>

          <button
            className="rb-choice-card cv-choice"
            onClick={() => changeType("cv")}
          >
            <span className="rb-choice-icon">📚</span>

            <span className="rb-choice-tag">
              ACADEMIC & PROFESSIONAL
            </span>

            <strong>CV Builder</strong>

            <span>
              Build a detailed career record with research,
              publications, awards and references.
            </span>

            <b>Build my CV <span>→</span></b>
          </button>
        </div>

        <div className="rb-home-bottom">
          <div>
            <strong>Two independent workspaces</strong>
            <p>Your resume and CV are saved separately.</p>
          </div>

          <button
            className="rb-secondary-btn"
            onClick={() => setShowSaved(true)}
          >
            View saved documents
          </button>
        </div>

        {showSaved && (
          <SavedModal
            saved={saved}
            type={type}
            setType={setType}
            onOpen={openDocument}
            onDelete={deleteDocument}
            onClose={() => setShowSaved(false)}
          />
        )}
      </div>
    );
  }

  const active = sections[activeSection];

  return (
    <div className="rb-page">
      <div className="rb-header">
        <div>
          <div className="rb-breadcrumb">
            <button onClick={() => setMode("home")}>
              Career Documents
            </button>
            {" / "}
            {type === "resume" ? "Resume Builder" : "CV Builder"}
          </div>

          <p className="rb-eyebrow">
            {type === "resume"
              ? "JOB-FOCUSED DOCUMENT"
              : "DETAILED CAREER RECORD"}
          </p>

          <h1>
            {type === "resume" ? "Resume Builder" : "CV Builder"}
          </h1>

          <p>
            {type === "resume"
              ? "Create a focused resume for your next job opportunity."
              : "Build a detailed record of your academic and professional journey."}
          </p>
        </div>

        <div className="rb-header-actions">
          <button
            className="rb-secondary-btn"
            onClick={() => setShowSaved(true)}
          >
            My Documents
          </button>

          <button className="rb-primary-btn" onClick={startNew}>
            + New {type === "resume" ? "Resume" : "CV"}
          </button>
        </div>
      </div>

      <div className="rb-progress-card">
        <div className="rb-progress-info">
          <div>
            <strong>
              {type === "resume" ? "Resume" : "CV"} completion
            </strong>

            <p>Complete your key details as you build.</p>
          </div>

          <strong>{completion}%</strong>
        </div>

        <div className="rb-progress-track">
          <div
            className="rb-progress-fill"
            style={{ width: `${completion}%` }}
          />
        </div>
      </div>

      <div className="rb-mode-tabs">
        <button
          className={mode === "editor" ? "active" : ""}
          onClick={() => setMode("editor")}
        >
          Create from Scratch
        </button>

        <button
          className={mode === "upload" ? "active" : ""}
          onClick={() => setMode("upload")}
        >
          Upload Existing
        </button>

        <button
          className={mode === "ai" ? "active" : ""}
          onClick={() => setMode("ai")}
        >
          AI Assistance
        </button>

        <button
          className="rb-back-choice"
          onClick={() => setMode("home")}
        >
          ← All Builders
        </button>
      </div>
      {mode === "upload" && (
        <section className="rb-panel">
          <div className="rb-panel-heading">
            <div>
              <span className="rb-eyebrow">UPLOAD DOCUMENT</span>
              <h2>Start with your existing {type === "resume" ? "Resume" : "CV"}</h2>
              <p>Choose a PDF, DOC or DOCX file to continue.</p>
            </div>
            <span className="rb-heading-icon">📄</span>
          </div>

          <label className="rb-upload-zone">
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={handleUpload}
              hidden
            />
            <span className="rb-upload-icon">☁️</span>
            <strong>{uploadFile ? uploadFile.name : "Click to upload your document"}</strong>
            <span>PDF, DOC or DOCX supported</span>
            {uploadFile && (
              <span className="rb-file-selected">File selected successfully</span>
            )}
          </label>

          <p className="rb-note">
            Upload selection is available. Automatic document parsing and
            importing into the builder will be connected with the backend later.
          </p>

          <div className="rb-panel-actions">
            <button className="rb-btn rb-btn-light" onClick={() => setMode("home")}>
              Back
            </button>
            <button
              className="rb-btn rb-btn-primary"
              disabled={!uploadFile}
              onClick={() => {
                alert("Document selected. Automatic parsing will be connected with the backend.");
              }}
            >
              Continue
            </button>
          </div>
        </section>
      )}

      {mode === "ai" && (
        <section className="rb-panel">
          <div className="rb-panel-heading">
            <div>
              <span className="rb-eyebrow">AI ASSISTANCE</span>
              <h2>Build with AI ✨</h2>
              <p>Tell us about your career goals and let AI help you.</p>
            </div>
            <span className="rb-heading-icon">🤖</span>
          </div>

          <label className="rb-label" htmlFor="rb-ai-prompt">
            What kind of {type === "resume" ? "resume" : "CV"} do you want?
          </label>
          <textarea
            id="rb-ai-prompt"
            className="rb-textarea rb-ai-textarea"
            value={aiPrompt}
            onChange={(e) =>
              type === "resume"
                ? setResumePrompt(e.target.value)
                : setCvPrompt(e.target.value)
            }
            placeholder="Example: I am a BCA student looking for a Python Developer internship. I know Python, SQL and React..."
          />

          <div className="rb-ai-suggestions">
            <span>Try these ideas:</span>
            <button type="button" onClick={() => setResumePrompt("Create a fresher resume for a software developer role.")}>
              Fresher Resume
            </button>
            <button type="button" onClick={() => setResumePrompt("Create a resume highlighting my technical projects and skills.")}>
              Project-focused
            </button>
            <button type="button" onClick={() => setResumePrompt("Create an academic CV highlighting my education, research and achievements.")}>
              Academic CV
            </button>
          </div>

          <p className="rb-note">
            AI content generation will be connected with the AI backend. You can
            continue with the manual editor for now.
          </p>

          <div className="rb-panel-actions">
            <button className="rb-btn rb-btn-light" onClick={() => setMode("home")}>
              Back
            </button>
            <button
              className="rb-btn rb-btn-primary"
              onClick={() => {
                startNew(type);
                alert("Your document editor is ready. AI generation will be connected with the backend.");
              }}
            >
              Continue to Editor
            </button>
          </div>
        </section>
      )}

      {mode === "editor" && (
        <>
          <section className="rb-panel rb-setup-panel">
            <div className="rb-panel-heading">
              <div>
                <span className="rb-eyebrow">DOCUMENT SETUP</span>
                <h2>Let's personalize your {type === "resume" ? "Resume" : "CV"}</h2>
                <p>Choose a name, target role and design template.</p>
              </div>
              <span className="rb-heading-icon">🎨</span>
            </div>

            <div className="rb-setup-grid">
              <div className="rb-field">
                <label className="rb-label" htmlFor="rb-document-name">
                  Document name
                </label>
                <input
                  id="rb-document-name"
                  className="rb-input"
                  value={documentName}
                  onChange={(e) =>
                    type === "resume"
                      ? setResumeName(e.target.value)
                      : setCvName(e.target.value)
                  }
                  placeholder="My Professional Resume"
                />
              </div>

              <div className="rb-field">
                <label className="rb-label" htmlFor="rb-target-role">
                  Target job / career field
                </label>
                <input
                  id="rb-target-role"
                  className="rb-input"
                  value={targetRole}
                  onChange={(e) =>
                    type === "resume"
                      ? setResumeTarget(e.target.value)
                      : setCvTarget(e.target.value)
                  }
                  placeholder="e.g. Data Analyst"
                />
              </div>
            </div>

            <div className="rb-template-heading">
              <div>
                <h3>Choose your template</h3>
                <p>Select a design that represents you.</p>
              </div>
            </div>

            <div className="rb-template-grid">
              {templates.map((template) => (
                <button
                  type="button"
                  key={template.id}
                  className={`rb-template-card ${
                    selectedTemplate === template.id ? "active" : ""
                  }`}
                  onClick={() =>
                    type === "resume"
                      ? setResumeTemplate(template.id)
                      : setCvTemplate(template.id)
                  }
                >
                  <div className={`rb-template-preview rb-template-${template.id}`}>
                    <span className="rb-mini-line rb-mini-title" />
                    <span className="rb-mini-line" />
                    <span className="rb-mini-line short" />
                    <span className="rb-mini-section" />
                    <span className="rb-mini-line" />
                    <span className="rb-mini-line short" />
                  </div>
                  <span className="rb-template-name">{template.name}</span>
                  <span className="rb-template-description">{template.description}</span>
                  {selectedTemplate === template.id && (
                    <span className="rb-template-check">✓ Selected</span>
                  )}
                </button>
              ))}
            </div>
          </section>

          <div className="rb-workspace">
            <aside className="rb-section-sidebar">
              <div className="rb-section-sidebar-heading">
                <span className="rb-eyebrow">YOUR DOCUMENT</span>
                <h3>Sections</h3>
                <p>Complete each section to build your document.</p>
              </div>

              <div className="rb-section-list">
                {sections.map((section, index) => (
                  <button
                    type="button"
                    key={section.id}
                    className={`rb-section-tab ${
                      activeSection === index ? "active" : ""
                    }`}
                    onClick={() => setActiveSection(index)}
                  >
                    <span className="rb-section-tab-icon">{section.icon}</span>
                    <span className="rb-section-tab-name">{section.title}</span>
                    <span className="rb-section-tab-arrow">
                      {activeSection === index ? "●" : "›"}
                    </span>
                  </button>
                ))}
              </div>
            </aside>

            <section className="rb-editor-panel">
              <div className="rb-editor-heading">
                <div>
                  <span className="rb-eyebrow">
                    SECTION {activeSection + 1} OF {sections.length}
                  </span>
                  <h2>{active.title}</h2>
                  <p>{active.description}</p>
                </div>
                <span className="rb-editor-icon">{active.icon}</span>
              </div>

              <div className="rb-fields-container">
                {active.fields.map((field) => (
                  <Field
                    key={field.key}
                    field={field}
                    value={form[field.key] || ""}
                    onChange={(value) => updateForm(field.key, value)}
                  />
                ))}

                {active.repeatable && (
                  <div className="rb-repeatable-list">
                    {(form[active.id] || []).map((item, index) => (
                      <div className="rb-repeatable-card" key={`${active.id}-${index}`}>
                        <div className="rb-repeatable-heading">
                          <strong>{active.itemLabel} {index + 1}</strong>
                          <button
                            type="button"
                            className="rb-remove-btn"
                            onClick={() => removeItem(active.id, index)}
                          >
                            Remove
                          </button>
                        </div>

                        <div className="rb-repeatable-fields">
                          {active.itemFields.map((field) => (
                            <Field
                              key={field.key}
                              field={field}
                              value={item[field.key] || ""}
                              onChange={(value) =>
                                updateForm(active.id, value, index, field.key)
                              }
                            />
                          ))}
                        </div>
                      </div>
                    ))}

                    <button
                      type="button"
                      className="rb-add-btn"
                      onClick={() => addItem(active.id)}
                    >
                      + Add {active.itemLabel}
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}
      {mode === "editor" && (
        <div className="rb-editor-bottom">
          <div className="rb-progress-card">
            <div className="rb-progress-info">
              <div>
                <strong>Document completion</strong>
                <span>Keep adding details to make your document stronger.</span>
              </div>
              <strong className="rb-progress-number">{completion}%</strong>
            </div>
            <div className="rb-progress-track">
              <div
                className="rb-progress-fill"
                style={{ width: `${completion}%` }}
              />
            </div>
          </div>

          <div className="rb-editor-actions">
            <button
              type="button"
              className="rb-btn rb-btn-light"
              onClick={() => setMode("home")}
            >
              Back to Home
            </button>

            <div className="rb-editor-actions-right">
              <button
                type="button"
                className="rb-btn rb-btn-light"
                onClick={() => setShowPreview(true)}
              >
                👁 Preview
              </button>

              <button
                type="button"
                className="rb-btn rb-btn-light"
                onClick={exportDocument}
              >
                ↓ Export
              </button>

              <button
                type="button"
                className="rb-btn rb-btn-primary"
                onClick={saveDocument}
              >
                Save {type === "resume" ? "Resume" : "CV"} 
              </button>
            </div>
          </div>
        </div>
      )}
      {showPreview && (
        <div className="rb-modal-overlay" onClick={() => setShowPreview(false)}>
          <div
            className="rb-preview-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rb-modal-header">
              <div>
                <span className="rb-eyebrow">DOCUMENT PREVIEW</span>
                <h2>{documentName || "My Document"}</h2>
              </div>
              <button
                type="button"
                className="rb-modal-close"
                onClick={() => setShowPreview(false)}
              >
                ×
              </button>
            </div>

            <div className={`rb-preview-paper rb-preview-${selectedTemplate}`}>
              <div className="rb-preview-top">
                <h1>{previewPersonal.fullName || "Your Name"}</h1>
                <h3>{previewPersonal.jobTitle || targetRole || "Professional Title"}</h3>
                <p>
                  {[
                    previewPersonal.email,
                    previewPersonal.phone,
                    previewPersonal.location,
                  ].filter(Boolean).join(" | ")}
                </p>
                <p>
                  {[
                    previewPersonal.linkedin,
                    previewPersonal.github,
                    previewPersonal.portfolio,
                  ].filter(Boolean).join(" | ")}
                </p>
              </div>

              {sections.map((section) => {
                const values = section.repeatable
                  ? form[section.id] || []
                  : null;

                const hasContent = section.repeatable
                  ? values.some((item) =>
                      Object.values(item).some((value) => String(value || "").trim())
                    )
                  : section.fields.some((field) =>
                      String(form[field.key] || "").trim()
                    );

                if (!hasContent) return null;

                return (
                  <section className="rb-preview-section" key={section.id}>
                    <h3>{section.title}</h3>

                    {section.repeatable ? (
                      values.map((item, index) => (
                        <div className="rb-preview-entry" key={index}>
                          {section.itemFields.map((field) =>
                            item[field.key] ? (
                              <p key={field.key}>
                                <strong>{field.label}: </strong>
                                {item[field.key]}
                              </p>
                            ) : null
                          )}
                        </div>
                      ))
                    ) : (
                      section.fields.map((field) =>
                        form[field.key] ? (
                          <p key={field.key}>
                            {field.label && (
                              <strong>{field.label}: </strong>
                            )}
                            {form[field.key]}
                          </p>
                        ) : null
                      )
                    )}
                  </section>
                );
              })}
            </div>

            <div className="rb-modal-footer">
              <button
                type="button"
                className="rb-btn rb-btn-light"
                onClick={() => setShowPreview(false)}
              >
                Close Preview
              </button>
              <button
                type="button"
                className="rb-btn rb-btn-primary"
                onClick={saveDocument}
              >
                Save Document
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ field, value, onChange }) {
  const fieldId = `rb-field-${field.key}`;

  return (
    <div className={`rb-field ${field.fullWidth ? "rb-field-full" : ""}`}>
      <label className="rb-label" htmlFor={fieldId}>
        {field.label}
        {field.required && <span className="rb-required"> *</span>}
      </label>

      {field.type === "textarea" ? (
        <textarea
          id={fieldId}
          className="rb-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
          rows={field.rows || 4}
        />
      ) : field.type === "select" ? (
        <select
          id={fieldId}
          className="rb-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Select {field.label}</option>
          {(field.options || []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={fieldId}
          className="rb-input"
          type={field.type || "text"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
        />
      )}
    </div>
  );
}

function SavedModal({ saved, type, setType, onOpen, onDelete, onClose }) {
  const documents = saved.filter((document) => document.type === type);

  return (
    <div className="rb-modal-overlay" onClick={onClose}>
      <div className="rb-saved-modal" onClick={(e) => e.stopPropagation()}>
        <div className="rb-modal-header">
          <div>
            <span className="rb-eyebrow">YOUR COLLECTION</span>
            <h2>Saved Documents</h2>
            <p>Your resumes and CVs are stored separately.</p>
          </div>
          <button
            type="button"
            className="rb-modal-close"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="rb-saved-tabs">
          <button
            type="button"
            className={type === "resume" ? "active" : ""}
            onClick={() => setType("resume")}
          >
            📄 Resumes
          </button>
          <button
            type="button"
            className={type === "cv" ? "active" : ""}
            onClick={() => setType("cv")}
          >
            📚 CVs
          </button>
        </div>

        <div className="rb-saved-list">
          {documents.length === 0 ? (
            <div className="rb-empty-state">
              <span>📂</span>
              <h3>No saved {type === "resume" ? "resumes" : "CVs"} yet</h3>
              <p>Your saved documents will appear here.</p>
            </div>
          ) : (
            documents.map((document) => (
              <div className="rb-saved-item" key={document.id}>
                <div className="rb-saved-item-icon">
                  {type === "resume" ? "📄" : "📚"}
                </div>

                <div className="rb-saved-item-info">
                  <strong>{document.name || "Untitled Document"}</strong>
                  <span>{document.targetRole || "No target role added"}</span>
                  <small>
                    {document.updatedAt
                      ? new Date(document.updatedAt).toLocaleDateString()
                      : "Saved document"}
                  </small>
                </div>

                <div className="rb-saved-item-actions">
                  <button
                    type="button"
                    className="rb-open-btn"
                    onClick={() => onOpen(document)}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    className="rb-delete-btn"
                    onClick={() => {
                      if (window.confirm("Delete this saved document?")) {
                        onDelete(document.id);
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default ResumeBuilder;
