import React, { useEffect, useRef, useState } from "react";
import "./Profile.css";

const API_URL = "http://127.0.0.1:8000";

// Safely format strings, arrays and nested objects
const formatValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return "Not available";
  }

  if (Array.isArray(value)) {
    return value.map(formatValue).join(", ");
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, val]) => `${key}: ${formatValue(val)}`)
      .join(" • ");
  }

  return String(value);
};

// Reusable extraction section
const DetailSection = ({ title, value, icon }) => {
  const hasValue =
    value !== null &&
    value !== undefined &&
    value !== "" &&
    !(Array.isArray(value) && value.length === 0) &&
    !(typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value).length === 0);

  return (
    <div className="extracted-detail-section">
      <div className="detail-heading">
        <span>{icon}</span>
        <h4>{title}</h4>
      </div>

      {!hasValue ? (
        <p>No information found in this section.</p>
      ) : Array.isArray(value) ? (
        <ul>
          {value.map((item, index) => (
            <li key={index}>{formatValue(item)}</li>
          ))}
        </ul>
      ) : typeof value === "object" ? (
        <ul>
          {Object.entries(value).map(([key, val]) => (
            <li key={key}>
              <strong>{key}:</strong> {formatValue(val)}
            </li>
          ))}
        </ul>
      ) : (
        <p>{String(value)}</p>
      )}
    </div>
  );
};

const Profile = ({ currentUser, onProfileUpdate }) => {
  const [profile, setProfile] = useState({
    fullName: currentUser?.full_name || currentUser?.fullName || "",
    email: currentUser?.email || "",
    phone: currentUser?.phone || "",
    bio: currentUser?.bio || "",
    college: currentUser?.college || "",
    degree: currentUser?.degree || "",
    linkedin: currentUser?.linkedin || "",
    github: currentUser?.github || "",
    portfolio: currentUser?.portfolio || "",
  });

  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loadingResumes, setLoadingResumes] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const resumesRef = useRef([]);

  useEffect(() => {
    resumesRef.current = resumes;
  }, [resumes]);

  useEffect(() => {
    setProfile({
      fullName: currentUser?.full_name || currentUser?.fullName || "",
      email: currentUser?.email || "",
      phone: currentUser?.phone || "",
      bio: currentUser?.bio || "",
      college: currentUser?.college || "",
      degree: currentUser?.degree || "",
      linkedin: currentUser?.linkedin || "",
      github: currentUser?.github || "",
      portfolio: currentUser?.portfolio || "",
    });
  }, [currentUser]);

  // Load saved resumes from database
  useEffect(() => {
    const fetchSavedResumes = async () => {
      const token = localStorage.getItem("accessToken");

      if (!token) {
        setLoadingResumes(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/resumes`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.detail || "Could not load your saved resumes."
          );
        }

        const savedResumes = (result.resumes || []).map((resume) => {
          const fileName = resume.file_name || "Resume";
          const extension = fileName.split(".").pop().toLowerCase();

          return {
            id: resume.resume_id,
            file: null,
            name: fileName,
            size: "Saved",
            type: extension,
            previewUrl: null,
            uploadedAt: resume.uploaded_at
              ? new Date(resume.uploaded_at).toLocaleString()
              : "Previously uploaded",
            status: "Extracted",
            extractedData: resume.parsed_data || {},
            rawText: resume.extracted_text || "",
            matchingInternships: [],
            matchExplanations: [],
          };
        });

        setResumes(savedResumes);
      } catch (error) {
        console.error("Resume loading error:", error);
      } finally {
        setLoadingResumes(false);
      }
    };

    fetchSavedResumes();
  }, []);

  // Clean up temporary preview URLs
  useEffect(() => {
    return () => {
      resumesRef.current.forEach((resume) => {
        if (resume.previewUrl) {
          URL.revokeObjectURL(resume.previewUrl);
        }
      });
    };
  }, []);

  const getToken = () => localStorage.getItem("accessToken");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setProfile((prev) => ({ ...prev, [name]: value }));
  };

  // Save profile
  const handleSaveProfile = async () => {
    const token = getToken();

    if (!token) {
      alert("Please login again. Your session token was not found.");
      return;
    }

    setSavingProfile(true);

    try {
      const response = await fetch(`${API_URL}/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: profile.fullName,
          phone: profile.phone,
          college: profile.college,
          degree: profile.degree,
          bio: profile.bio,
          github: profile.github,
          linkedin: profile.linkedin,
          portfolio: profile.portfolio,

        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Could not update profile.");
      }

      const updatedUser = {
        ...currentUser,
        ...result,
        ...profile,
        full_name: result.full_name || profile.fullName,
      };

      onProfileUpdate?.(updatedUser);
      alert("Profile updated successfully!");
    } catch (error) {
      alert(error.message || "Profile update failed.");
    } finally {
      setSavingProfile(false);
    }
  };

  const completedFields = [
    profile.fullName,
    profile.email,
    profile.phone,
    profile.bio,
    profile.college,
    profile.degree,
    profile.linkedin,
    profile.github,
    profile.portfolio,
  ].filter((value) => String(value || "").trim()).length;

  const completion = Math.round((completedFields / 9) * 100);

  const initials = profile.fullName
    ? profile.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase())
        .join("")
    : "U";

  // Prepare uploaded resume data
  const createResume = (file, result) => ({
    id: result.resume_id,
    file,
    name: result.file_name || file.name,
    size: (file.size / 1024).toFixed(1) + " KB",
    type: file.name.split(".").pop().toLowerCase(),
    previewUrl: URL.createObjectURL(file),
    uploadedAt: new Date().toLocaleString(),
    status: "Extracted",
    extractedData: result.parsed_data || {},
    rawText: result.extracted_text || "",
    matchingInternships: result.matching_internships || [],
    matchExplanations: result.match_explanations || [],
  });

  const uploadOneResume = async (file) => {
    const token = getToken();

    if (!token) {
      throw new Error(
        "Please login again. Your session token was not found."
      );
    }

    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${API_URL}/resume/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.detail || `Upload failed for ${file.name}`
      );
    }

    return createResume(file, result);
  };

  // Upload multiple resumes
  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter((file) =>
      /\.(pdf|docx)$/i.test(file.name)
    );

    if (validFiles.length !== files.length) {
      alert("Only PDF and DOCX files are supported by the backend.");
    }

    if (validFiles.length === 0) {
      e.target.value = "";
      return;
    }

    setUploading(true);

    const successfulUploads = [];
    const failedUploads = [];

    for (const file of validFiles) {
      try {
        const uploadedResume = await uploadOneResume(file);
        successfulUploads.push(uploadedResume);
      } catch (error) {
        failedUploads.push(`${file.name}: ${error.message}`);
      }
    }

    if (successfulUploads.length > 0) {
      setResumes((prev) => [...successfulUploads, ...prev]);
      setSelectedResumeId(successfulUploads[0].id);
    }

    setUploading(false);
    e.target.value = "";

    if (successfulUploads.length > 0 && failedUploads.length === 0) {
      alert(
        `${successfulUploads.length} resume(s) uploaded and parsed successfully!`
      );
    } else if (successfulUploads.length > 0) {
      alert(
        `${successfulUploads.length} resume(s) uploaded successfully.\n\nFailed:\n${failedUploads.join("\n")}`
      );
    } else {
      alert(`Resume upload failed:\n${failedUploads.join("\n")}`);
    }
  };

  const handleExtract = (resume) => {
    setSelectedResumeId((prev) =>
      prev === resume.id ? null : resume.id
    );
  };

  const handleDownload = (resume) => {
    if (!resume.previewUrl) {
      alert(
        "The original file is not available for download after refreshing the page. Persistent file storage will be added separately."
      );
      return;
    }

    const link = document.createElement("a");
    link.href = resume.previewUrl;
    link.download = resume.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleReplace = (id, e) => {
    e.target.value = "";
    alert(
      "Permanent resume replacement is not available yet. Please upload the new resume as another version."
    );
  };

  return (
    <div className="profile-page">
      <div className="profile-header">
        <div className="profile-header-content">
          <span className="profile-eyebrow">YOUR CAREER IDENTITY</span>
          <h1>Profile & Resumes</h1>
          <p>
            Your professional identity, resume versions and career information
            in one place.
          </p>
        </div>
        <div className="profile-header-icon">✦</div>
      </div>

      <div className="profile-overview-card">
        <div className="profile-overview-main">
          <div className="profile-avatar">{initials}</div>

          <div className="profile-overview-info">
            <span className="profile-overview-label">ACCOUNT OWNER</span>
            <h2>{profile.fullName || "Your Name"}</h2>
            <p>{profile.email || "Add your registered email"}</p>
            <span className="profile-member-badge">
              ✦ Career Companion Member
            </span>
          </div>
        </div>

        <div className="profile-completion">
          <div className="completion-heading">
            <span>Profile Completion</span>
            <strong>{completion}%</strong>
          </div>

          <div className="completion-track">
            <div
              className="completion-fill"
              style={{ width: `${completion}%` }}
            />
          </div>

          <p>
            {completion === 100
              ? "Your profile is complete!"
              : "Complete your details to improve your profile."}
          </p>
        </div>
      </div>

      <div className="profile-stats-grid">
        <div className="profile-stat-card">
          <span className="stat-icon purple">♙</span>
          <div>
            <strong>{completion}%</strong>
            <span>Profile Complete</span>
          </div>
        </div>

        <div className="profile-stat-card">
          <span className="stat-icon blue">▤</span>
          <div>
            <strong>{resumes.length}</strong>
            <span>Uploaded Resumes</span>
          </div>
        </div>

        <div className="profile-stat-card">
          <span className="stat-icon violet">✦</span>
          <div>
            <strong>
              {
                resumes.filter(
                  (resume) =>
                    resume.extractedData &&
                    Object.keys(resume.extractedData).length > 0
                ).length
              }
            </strong>
            <span>Extracted Resumes</span>
          </div>
        </div>
      </div>

      {/* PERSONAL INFORMATION */}
      <div className="profile-card">
        <div className="profile-section-title">
          <div className="profile-section-icon">♙</div>
          <div>
            <h2>Personal Information</h2>
            <p>Manage your registered account and professional details.</p>
          </div>
        </div>

        <div className="profile-grid">
          <div className="profile-field">
            <label>Full Name</label>
            <input
              name="fullName"
              value={profile.fullName}
              onChange={handleChange}
              placeholder="Your full name"
            />
          </div>

          <div className="profile-field">
            <label>Registered Email</label>
            <input value={profile.email} readOnly />
          </div>

          <div className="profile-field">
            <label>Phone Number</label>
            <input
              name="phone"
              value={profile.phone}
              onChange={handleChange}
              placeholder="Phone number"
            />
          </div>

          <div className="profile-field">
            <label>College / University</label>
            <input
              name="college"
              value={profile.college}
              onChange={handleChange}
              placeholder="College name"
            />
          </div>

          <div className="profile-field">
            <label>Degree</label>
            <input
              name="degree"
              value={profile.degree}
              onChange={handleChange}
              placeholder="e.g. BCA"
            />
          </div>

          <div className="profile-field full-width">
            <label>Bio / About Me</label>
            <textarea
              name="bio"
              value={profile.bio}
              onChange={handleChange}
              placeholder="Write a short professional introduction..."
            />
          </div>

          <div className="profile-field">
            <label>GitHub URL</label>
            <input
              name="github"
              value={profile.github}
              onChange={handleChange}
              placeholder="https://github.com/username"
            />
          </div>

          <div className="profile-field">
            <label>LinkedIn URL</label>
            <input
              name="linkedin"
              value={profile.linkedin}
              onChange={handleChange}
              placeholder="https://linkedin.com/in/username"
            />
          </div>

          <div className="profile-field full-width">
            <label>Portfolio URL</label>
            <input
              name="portfolio"
              value={profile.portfolio}
              onChange={handleChange}
              placeholder="Your portfolio website"
            />
          </div>
        </div>

        <div className="profile-actions">
          <button
            className="profile-save-btn"
            onClick={handleSaveProfile}
            disabled={savingProfile}
          >
            {savingProfile ? "Saving..." : "Save Changes →"}
          </button>
        </div>
      </div>

      {/* RESUME UPLOAD */}
      <div className="profile-card">
        <div className="profile-section-title">
          <div className="profile-section-icon">↑</div>
          <div>
            <h2>Upload Your Resume</h2>
            <p>
              Upload PDF or DOCX files. Each resume is parsed and analyzed
              through the backend.
            </p>
          </div>
        </div>

        <label className="resume-upload">
          <span className="upload-icon">↑</span>
          <strong>
            {uploading
              ? "Uploading and analyzing your resume..."
              : "Drag your resume here or Browse Files"}
          </strong>
          <span>Supported formats: PDF and DOCX</span>
          <span className="upload-multiple-note">
            Multiple resume uploads supported
          </span>
          <input
            type="file"
            accept=".pdf,.docx"
            multiple
            disabled={uploading}
            onChange={handleUpload}
          />
        </label>

        {uploading && (
          <p className="extract-message">
            Please wait. Resume parsing and internship matching are running.
          </p>
        )}
      </div>

      {/* RESUME LIBRARY */}
      <div className="profile-card">
        <div className="profile-section-title">
          <div className="profile-section-icon">▤</div>
          <div>
            <h2>My Resume Library</h2>
            <p>
              Manage your uploaded resumes and their individual extracted data.
            </p>
          </div>
        </div>

        <div className="resume-library-heading">
          <span>RESUME VERSIONS</span>
          <strong>{resumes.length} FILE(S)</strong>
        </div>

        {loadingResumes ? (
          <div className="resume-empty">
            <h3>Loading your saved resumes...</h3>
            <p>Please wait while we fetch your resume library.</p>
          </div>
        ) : resumes.length === 0 ? (
          <div className="resume-empty">
            <div className="empty-resume-icon">▤</div>
            <h3>Your resume library is empty</h3>
            <p>
              Upload your first resume to start building your career profile.
            </p>
          </div>
        ) : (
          <div className="resume-list">
            {resumes.map((resume, index) => {
              const data = resume.extractedData || {};

              const rawText =
                resume.rawText ||
                data.rawText ||
                data.extracted_text ||
                data.resume_text ||
                "";

              const technicalSkills =
                data.technical_skills || data.skills;

              const isSelected = selectedResumeId === resume.id;

              return (
                <div className="resume-result-card" key={resume.id}>
                  <div className="resume-version-header">
                    <div className="resume-file-icon">
                      {resume.type === "pdf" ? "PDF" : "DOC"}
                    </div>

                    <div className="resume-file-info">
                      <strong>{resume.name}</strong>
                      <span>Uploaded: {resume.uploadedAt}</span>
                      <span>
                        {resume.type.toUpperCase()} • {resume.size}
                      </span>
                    </div>

                    <div className="resume-version-meta">
                      <span className="resume-version-number">
                        VERSION {index + 1}
                      </span>
                      <span className="resume-status">{resume.status}</span>
                    </div>
                  </div>

                  <div className="resume-preview-section">
                    <div className="resume-preview-heading">
                      <h3>Resume Content Preview</h3>
                      <span>TEXT PREVIEW</span>
                    </div>

                    {rawText ? (
                      <p className="resume-content-preview">
                        {rawText.slice(0, 650)}
                        {rawText.length > 650 ? "..." : ""}
                      </p>
                    ) : (
                      <p className="resume-content-preview">
                        No readable resume text was returned.
                      </p>
                    )}
                  </div>

                  <div className="resume-item-actions">
                    <button
                      className="extract-button"
                      onClick={() => handleExtract(resume)}
                    >
                      {isSelected
                        ? "✦ Hide Extraction"
                        : "✦ View Extraction"}
                    </button>

                    <button
                      className="download-button"
                      onClick={() => handleDownload(resume)}
                    >
                      ↓ Download
                    </button>

                    <label className="replace-button">
                      ↻ Replace
                      <input
                        type="file"
                        accept=".pdf,.docx"
                        onChange={(e) => handleReplace(resume.id, e)}
                      />
                    </label>
                  </div>

                  {isSelected && (
                    <div className="parsed-results">
                      <div className="parsed-results-heading">
                        <div>
                          <span className="parsed-eyebrow">
                            AI RESUME ANALYSIS
                          </span>
                          <h3>Extracted Resume Intelligence</h3>
                        </div>

                        <span className="parsed-status">
                          {Object.keys(data).length > 0
                            ? "Extracted"
                            : "Awaiting Extraction"}
                        </span>
                      </div>

                      <div className="extracted-details-grid">
                        <DetailSection
                          icon="♙"
                          title="Candidate Information"
                          value={{
                            Name: data.name,
                            Email: data.email,
                            Phone: data.phone,
                          }}
                        />

                        <DetailSection
                          icon="✦"
                          title="Technical Skills"
                          value={technicalSkills}
                        />

                        <DetailSection
                          icon="⌨"
                          title="Programming Languages"
                          value={data.programming_languages}
                        />

                        <DetailSection
                          icon="⚙"
                          title="Developer Tools"
                          value={data.developer_tools}
                        />

                        <DetailSection
                          icon="◈"
                          title="Frameworks & Libraries"
                          value={data.frameworks}
                        />

                        <DetailSection
                          icon="◈"
                          title="Soft Skills"
                          value={data.soft_skills}
                        />

                        <DetailSection
                          icon="▤"
                          title="Education"
                          value={data.education}
                        />

                        <DetailSection
                          icon="▣"
                          title="Work Experience"
                          value={data.work_experience || data.experience}
                        />

                        <DetailSection
                          icon="✧"
                          title="Projects"
                          value={data.projects}
                        />

                        <DetailSection
                          icon="♜"
                          title="Certifications"
                          value={data.certifications}
                        />

                        <DetailSection
                          icon="🏆"
                          title="Achievements"
                          value={data.achievements}
                        />

                        <DetailSection
                          icon="▧"
                          title="Resume Summary"
                          value={data.summary}
                        />
                      </div>

                      {resume.matchingInternships?.length > 0 && (
                        <div className="resume-preview-section">
                          <div className="resume-preview-heading">
                            <h3>Suggested Internship Matches</h3>
                            <span>
                              {resume.matchingInternships.length} MATCHES
                            </span>
                          </div>

                          {resume.matchingInternships.map((internship, i) => (
                            <p key={i} className="resume-content-preview">
                              {typeof internship === "string"
                                ? internship
                                : internship.title ||
                                  internship.role ||
                                  JSON.stringify(internship)}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Profile;