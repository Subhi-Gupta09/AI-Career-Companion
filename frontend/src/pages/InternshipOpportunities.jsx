
import React, { useEffect, useMemo, useState } from "react";
import "./InternshipOpportunities.css";

const API_URL = "http://127.0.0.1:8000";

const formatMoney = (amount) => {
  const value = Number(amount || 0);
  return value === 0
    ? "Unpaid"
    : `₹${value.toLocaleString("en-IN")}/month`;
};

const normalizeMode = (mode = "") => {
  const value = mode.toLowerCase().replace(/[\s-]/g, "");

  if (value === "wfh" || value === "workfromhome") return "wfh";
  if (value === "onsite" || value === "inoffice") return "onsite";
  if (value === "hybrid") return "hybrid";

  return value;
};

const getErrorMessage = (data, fallback) => {
  if (typeof data?.detail === "string") return data.detail;
  if (typeof data?.message === "string") return data.message;
  return fallback;
};

const InternshipOpportunities = () => {
  const [internships, setInternships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("All");
  const [workMode, setWorkMode] = useState("All");

  const [selectedInternship, setSelectedInternship] = useState(null);

  // Resume selection and upload
  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [resumeLoading, setResumeLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Applications for selected resume
  const [applications, setApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(false);

  const [notification, setNotification] = useState("");

  const [coverLetterInternship, setCoverLetterInternship] = useState(null);
  const [coverLetter, setCoverLetter] = useState("");
  const [coverLetterLoading, setCoverLetterLoading] = useState(false);
  const [coverLetterError, setCoverLetterError] = useState("");

  const token = localStorage.getItem("accessToken");

  // Fetch internships
  useEffect(() => {
    const fetchInternships = async () => {
      try {
        setLoading(true);
        setApiError("");

        const response = await fetch(`${API_URL}/internships`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            getErrorMessage(data, "Unable to fetch internships")
          );
        }

        if (!Array.isArray(data.internships)) {
          throw new Error("Invalid internship data received from backend");
        }

        setInternships(data.internships);
      } catch (error) {
        setApiError(error.message || "Unable to connect to backend");
      } finally {
        setLoading(false);
      }
    };

    fetchInternships();
  }, []);

  // Fetch logged-in user's saved resumes
  useEffect(() => {
    const fetchResumes = async () => {
      try {
        setResumeLoading(true);

        if (!token) {
          throw new Error("Please login again to access your resumes.");
        }

        const response = await fetch(`${API_URL}/resumes`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            getErrorMessage(data, "Unable to load saved resumes")
          );
        }

        const savedResumes = (data.resumes || []).map((item) => ({
          id: item.resume_id,
          name: item.file_name,
          uploadedAt: item.uploaded_at,
        }));

        setResumes(savedResumes);

        if (savedResumes.length > 0) {
          setSelectedResumeId(String(savedResumes[0].id));
        } else {
          setSelectedResumeId("");
        }
      } catch (error) {
        setNotification(error.message || "Unable to load resumes.");
      } finally {
        setResumeLoading(false);
      }
    };

    fetchResumes();
  }, [token]);

  // Fetch applications whenever selected resume changes
  useEffect(() => {
    if (!selectedResumeId || !token) {
      setApplications([]);
      return;
    }

    const controller = new AbortController();

    const fetchApplications = async () => {
      try {
        setApplicationsLoading(true);

        const response = await fetch(
          `${API_URL}/internship-applications/${selectedResumeId}`,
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
            getErrorMessage(data, "Unable to load applications")
          );
        }

        setApplications(data.applications || []);
      } catch (error) {
        if (error.name !== "AbortError") {
          setApplications([]);
          setNotification(
            error.message || "Unable to load application history."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setApplicationsLoading(false);
        }
      }
    };

    fetchApplications();

    return () => controller.abort();
  }, [selectedResumeId, token]);

  // Notification timeout
  useEffect(() => {
    if (!notification) return;

    const timer = setTimeout(() => setNotification(""), 4000);
    return () => clearTimeout(timer);
  }, [notification]);

  // Upload a new resume directly from this page
  const handleResumeUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.name.match(/\.(pdf|docx)$/i)) {
      setNotification("Please upload a PDF or DOCX resume.");
      event.target.value = "";
      return;
    }

    if (!token) {
      setNotification("Please login again before uploading.");
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);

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
        throw new Error(
          getErrorMessage(data, "Resume upload failed")
        );
      }

      const uploadedResume = {
        id: data.resume_id,
        name: data.file_name || file.name,
        uploadedAt: new Date().toISOString(),
      };

      setResumes((previous) => [
        uploadedResume,
        ...previous.filter(
          (resume) => String(resume.id) !== String(uploadedResume.id)
        ),
      ]);

      setSelectedResumeId(String(uploadedResume.id));
      setApplications([]);

      setNotification("Resume uploaded and saved successfully!");
    } catch (error) {
      setNotification(error.message || "Resume upload failed.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const locations = useMemo(() => {
    return [
      ...new Set(
        internships.map((item) => item.location).filter(Boolean)
      ),
    ].sort();
  }, [internships]);

  const filteredInternships = useMemo(() => {
    return internships.filter((item) => {
      const searchText = search.toLowerCase().trim();

      const requiredSkills = item.required_skills || [];
      const preferredSkills = item.preferred_skills || [];

      const matchesSearch =
        !searchText ||
        (item.title || "").toLowerCase().includes(searchText) ||
        (item.company || "").toLowerCase().includes(searchText) ||
        requiredSkills.some((skill) =>
          skill.toLowerCase().includes(searchText)
        ) ||
        preferredSkills.some((skill) =>
          skill.toLowerCase().includes(searchText)
        );

      const matchesLocation =
        location === "All" || item.location === location;

      const matchesMode =
        workMode === "All" ||
        normalizeMode(item.work_mode) === normalizeMode(workMode);

      return matchesSearch && matchesLocation && matchesMode;
    });
  }, [internships, search, location, workMode]);

  const remoteCount = internships.filter((item) => {
    const mode = normalizeMode(item.work_mode);

    return (
      mode === "wfh" ||
      mode === "remote" ||
      (item.location || "").toLowerCase() === "remote"
    );
  }).length;

  const appliedIds = applications.map((application) =>
    String(application.internship_id)
  );

  // Apply using the currently selected resume
  const handleApply = async (internship) => {
    if (!selectedResumeId) {
      setNotification("Please upload or select a resume first.");
      return;
    }

    if (appliedIds.includes(String(internship.id))) {
      return;
    }

    if (!token) {
      setNotification("Please login again to apply.");
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/internship-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            resume_id: Number(selectedResumeId),
            internship_id: Number(internship.id),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Application submission failed")
        );
      }

      setApplications((previous) => [
        {
          application_id: data.application_id,
          internship_id: data.internship_id,
          internship_title: data.internship_title,
          company_name: data.company_name,
          status: data.status,
          applied_at: new Date().toISOString(),
        },
        ...previous,
      ]);

      setNotification(
        `Application submitted for ${internship.title}!`
      );
    } catch (error) {
      setNotification(
        error.message || "Unable to submit application."
      );
    }
  };

  // Generate cover letter using existing backend API
  const openCoverLetter = async (internship) => {
    setCoverLetterInternship(internship);
    setCoverLetter("");
    setCoverLetterError("");
    setCoverLetterLoading(true);

    try {
      if (!token) {
        throw new Error(
          "Please login again to generate your cover letter."
        );
      }

      const response = await fetch(
        `${API_URL}/generate-cover-letter/${internship.id}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Cover letter generation failed")
        );
      }

      if (!data.cover_letter) {
        throw new Error("No cover letter received from backend.");
      }

      setCoverLetter(data.cover_letter);
    } catch (error) {
      setCoverLetterError(
        error.message || "Unable to generate cover letter."
      );
    } finally {
      setCoverLetterLoading(false);
    }
  };

  const selectedResume = resumes.find(
    (resume) => String(resume.id) === String(selectedResumeId)
  );

  return (
    <div className="internship-page">
      {notification && (
        <div className="internship-toast">
          <span>✓</span>
          <p>{notification}</p>
          <button onClick={() => setNotification("")}>×</button>
        </div>
      )}

      <section className="internship-hero">
        <div>
          <span className="internship-eyebrow">
            YOUR NEXT CAREER MOVE
          </span>

          <h1>
            Discover Your Next <span>Opportunity</span>
          </h1>

          <p>
            Explore exciting internships, build real-world skills and take
            the next step in your career journey.
          </p>
        </div>

        <div className="internship-hero-icon">✦</div>
      </section>

      <div className="internship-summary">
        <div>
          <span className="internship-summary-icon">✧</span>
          <div>
            <strong>{internships.length}</strong>
            <small>Total Opportunities</small>
          </div>
        </div>

        <div>
          <span className="internship-summary-icon">⌖</span>
          <div>
            <strong>{remoteCount}</strong>
            <small>Remote Opportunities</small>
          </div>
        </div>

        <div>
          <span className="internship-summary-icon">✓</span>
          <div>
            <strong>{applications.length}</strong>
            <small>Applications Sent</small>
          </div>
        </div>
      </div>

      {/* Resume selection and upload */}
      <section className="internship-list-section">
        <div className="internship-section-heading">
          <div>
            <h2>Choose Your Resume</h2>
            <p>
              Select the resume you want to use for internship applications.
            </p>
          </div>
        </div>

        <div className="internship-filters">
          <select
            value={selectedResumeId}
            onChange={(event) => setSelectedResumeId(event.target.value)}
            disabled={resumeLoading || resumes.length === 0}
          >
            <option value="">
              {resumeLoading
                ? "Loading resumes..."
                : resumes.length === 0
                ? "No saved resumes"
                : "Select a resume"}
            </option>

            {resumes.map((resume) => (
              <option key={resume.id} value={String(resume.id)}>
                {resume.name}
              </option>
            ))}
          </select>

          <label className="internship-cover-button">
            {uploading ? "Uploading..." : "+ Upload New Resume"}
            <input
              type="file"
              accept=".pdf,.docx"
              onChange={handleResumeUpload}
              disabled={uploading}
              style={{ display: "none" }}
            />
          </label>
        </div>

        {selectedResume && (
          <p className="internship-company">
            Selected resume: <strong>{selectedResume.name}</strong>
          </p>
        )}

        {!resumeLoading && resumes.length === 0 && (
          <div className="internship-empty">
            <h3>No resume uploaded yet</h3>
            <p>
              Upload your resume to start applying for internships.
            </p>
          </div>
        )}

        {/* Application history for selected resume */}
        {selectedResumeId && (
          <div className="internship-application-history">
            <div className="internship-section-heading">
              <div>
                <h2>Application History</h2>
                <p>
                  Applications submitted using the selected resume.
                </p>
              </div>

              <span className="internship-count">
                {applicationsLoading
                  ? "Loading..."
                  : `${applications.length} applications`}
              </span>
            </div>

            {!applicationsLoading && applications.length === 0 && (
              <p>
                No applications submitted using this resume yet.
              </p>
            )}

            {!applicationsLoading &&
              applications.map((application) => (
                <div
                  className="internship-application-item"
                  key={application.application_id}
                >
                  <div>
                    <strong>{application.internship_title}</strong>
                    <p>{application.company_name}</p>
                  </div>

                  <span>{application.status}</span>
                </div>
              ))}
          </div>
        )}
      </section>

      <section className="internship-list-section">
        <div className="internship-section-heading">
          <div>
            <h2>Explore Internships</h2>
            <p>
              Find an opportunity that matches your interests and skills.
            </p>
          </div>

          <span className="internship-count">
            {filteredInternships.length} opportunities
          </span>
        </div>

        <div className="internship-filters">
          <input
            type="text"
            placeholder="Search role, company or skills..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            value={location}
            onChange={(event) => setLocation(event.target.value)}
          >
            <option value="All">All Locations</option>
            {locations.map((place) => (
              <option value={place} key={place}>
                {place}
              </option>
            ))}
          </select>

          <select
            value={workMode}
            onChange={(event) => setWorkMode(event.target.value)}
          >
            <option value="All">All Work Modes</option>
            <option value="WFH">Work From Home</option>
            <option value="Hybrid">Hybrid</option>
            <option value="On-site">On-site</option>
          </select>
        </div>

        {loading && (
          <div className="internship-empty">
            <h3>Loading internships...</h3>
            <p>Fetching opportunities from our server.</p>
          </div>
        )}

        {!loading && apiError && (
          <div className="internship-empty">
            <h3>Unable to load internships</h3>
            <p>{apiError}</p>
            <button
              className="internship-apply-button"
              onClick={() => window.location.reload()}
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !apiError && (
          <>
            <div className="internship-card-grid">
              {filteredInternships.map((item) => {
                const isApplied = appliedIds.includes(String(item.id));

                return (
                  <article className="internship-card" key={item.id}>
                    <div className="internship-card-top">
                      <div className="company-avatar" aria-hidden="true">
                        {item.icon || "💼"}
                      </div>

                      <span className="internship-type">Internship</span>
                    </div>

                    <h3>{item.title}</h3>
                    <p className="internship-company">{item.company}</p>

                    <p className="internship-description">
                      {item.description}
                    </p>

                    <div className="internship-stipend">
                      <span>Monthly stipend</span>
                      <strong>{formatMoney(item.stipend)}</strong>
                    </div>

                    <div className="internship-meta">
                      <span>⌖ {item.location}</span>
                      <span>◷ {item.duration}</span>
                      <span>▣ {item.work_mode}</span>
                    </div>

                    <div className="internship-skills">
                      {(item.required_skills || []).map((skill) => (
                        <span key={skill}>{skill}</span>
                      ))}
                    </div>

                    <div className="internship-card-actions">
                      <button
                        className={`internship-apply-button ${
                          isApplied ? "is-applied" : ""
                        }`}
                        onClick={() => handleApply(item)}
                        disabled={isApplied || !selectedResumeId}
                      >
                        {isApplied
                          ? "✓ Applied"
                          : "Apply Now"}
                      </button>

                      <button
                        className="internship-cover-button"
                        onClick={() => openCoverLetter(item)}
                      >
                        Tailor Cover Letter
                      </button>
                    </div>

                    <button
                      className="internship-details-button"
                      onClick={() => setSelectedInternship(item)}
                    >
                      View Details <span>→</span>
                    </button>
                  </article>
                );
              })}
            </div>

            {filteredInternships.length === 0 && (
              <div className="internship-empty">
                <span>⌕</span>
                <h3>No internships found</h3>
                <p>Try changing your search or filters.</p>
              </div>
            )}
          </>
        )}
      </section>

      {/* Internship details modal */}
      {selectedInternship && (
        <div
          className="internship-modal-backdrop"
          onClick={() => setSelectedInternship(null)}
        >
          <div
            className="internship-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="internship-modal-close"
              onClick={() => setSelectedInternship(null)}
            >
              ×
            </button>

            <span className="internship-eyebrow">
              INTERNSHIP DETAILS
            </span>

            <h2>{selectedInternship.title}</h2>

            <p className="internship-company">
              {selectedInternship.company}
            </p>

            <p>{selectedInternship.description}</p>

            <div className="internship-stipend">
              <span>Monthly stipend</span>
              <strong>{formatMoney(selectedInternship.stipend)}</strong>
            </div>

            <h4>Required Skills</h4>
            <div className="internship-skills">
              {(selectedInternship.required_skills || []).map((skill) => (
                <span key={skill}>{skill}</span>
              ))}
            </div>

            <h4>Preferred Skills</h4>
            <div className="internship-skills">
              {(selectedInternship.preferred_skills || []).map((skill) => (
                <span key={skill}>{skill}</span>
              ))}
            </div>

            {selectedInternship.responsibilities?.length > 0 && (
              <>
                <h4>Responsibilities</h4>
                <ul>
                  {selectedInternship.responsibilities.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </>
            )}

            {selectedInternship.requirements?.length > 0 && (
              <>
                <h4>Requirements</h4>
                <ul>
                  {selectedInternship.requirements.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </>
            )}

            <div className="internship-detail-info">
              <p>
                <strong>Education:</strong> {selectedInternship.education}
              </p>
              <p>
                <strong>Experience:</strong> {selectedInternship.experience}
              </p>
              <p>
                <strong>Location:</strong> {selectedInternship.location}
              </p>
              <p>
                <strong>Work Mode:</strong> {selectedInternship.work_mode}
              </p>
              <p>
                <strong>Duration:</strong> {selectedInternship.duration}
              </p>
            </div>

            <button
              className={`internship-apply-button ${
                appliedIds.includes(String(selectedInternship.id))
                  ? "is-applied"
                  : ""
              }`}
              onClick={() => handleApply(selectedInternship)}
              disabled={
                appliedIds.includes(String(selectedInternship.id)) ||
                !selectedResumeId
              }
            >
              {appliedIds.includes(String(selectedInternship.id))
                ? "✓ Applied"
                : "Apply Now"}
            </button>
          </div>
        </div>
      )}

      {/* Cover letter modal */}
      {coverLetterInternship && (
        <div
          className="internship-modal-backdrop"
          onClick={() => {
            if (!coverLetterLoading) {
              setCoverLetterInternship(null);
            }
          }}
        >
          <div
            className="internship-modal internship-cover-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="internship-modal-close"
              onClick={() => setCoverLetterInternship(null)}
            >
              ×
            </button>

            <span className="internship-eyebrow">
              PERSONALIZED APPLICATION
            </span>

            <h2>Tailor Your Cover Letter</h2>

            <p className="internship-company">
              {coverLetterInternship.title} · {coverLetterInternship.company}
            </p>

            <p>
              Your cover letter is generated using your latest uploaded
              resume and the selected internship.
            </p>

            {coverLetterLoading && (
              <div className="internship-empty">
                <h3>Generating your cover letter...</h3>
                <p>
                  Our AI is personalizing your application. Please wait.
                </p>
              </div>
            )}

            {coverLetterError && (
              <div className="internship-empty">
                <h3>Could not generate cover letter</h3>
                <p>{coverLetterError}</p>

                <button
                  className="internship-cover-button"
                  onClick={() => openCoverLetter(coverLetterInternship)}
                >
                  Try Again
                </button>
              </div>
            )}

            {!coverLetterLoading && !coverLetterError && coverLetter && (
              <>
                <textarea
                  className="internship-cover-textarea"
                  value={coverLetter}
                  onChange={(event) => setCoverLetter(event.target.value)}
                  rows={13}
                />

                <div className="internship-cover-actions">
                  <button
                    className="internship-cover-button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(coverLetter);
                        setNotification(
                          "Cover letter copied to clipboard!"
                        );
                      } catch {
                        setNotification("Unable to copy cover letter.");
                      }
                    }}
                  >
                    Copy Cover Letter
                  </button>

                  <button
                    className="internship-apply-button"
                    onClick={() => setCoverLetterInternship(null)}
                  >
                    Done
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default InternshipOpportunities;
