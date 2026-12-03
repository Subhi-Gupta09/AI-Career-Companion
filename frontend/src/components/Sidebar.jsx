import React, { useState } from "react";
import "./Sidebar.css";

const menuItems = [
  { icon: "⌂", label: "Dashboard", page: "dashboard" },
  { icon: "♙", label: "Profile & Resumes", page: "profile" },
  { icon: "▤", label: "Resume Parser", page: "resume-parser" },
  { icon: "✧", label: "Internship Opportunities", page: "internships" },
  { icon: "◎", label: "Internship Matching", page: "job-matching" },
  { icon: "◈", label: "Skill Gap Analysis", page: "skill-gap-analysis" },
  { icon: "◇", label: "Interview Prep", page: "interview-prep" },
  { icon: "✦", label: "Project Companion", page: "project-companion" },
];

const Sidebar = ({
  onNavigate,
  activePage = "dashboard",
  currentUser,
  onLogout,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const studentName = currentUser?.full_name || "Student Account";
  const avatarLetter = studentName.trim().charAt(0).toUpperCase() || "S";

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">✦</div>
        <div>
          <h2>AI Career Companion</h2>
          <span>AI CAREER COMPANION</span>
        </div>
      </div>

      <div className="sidebar-status">
        <span className="status-dot"></span>
        AI Career Platform
      </div>

      <p className="sidebar-heading">WORKSPACE</p>

      <nav className="sidebar-menu">
        {menuItems.map((item) => (
          <button
            key={item.label}
            onClick={() => onNavigate?.(item.page)}
            className={`sidebar-link ${
              activePage === item.page ? "active" : ""
            }`}
          >
            <span className="sidebar-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-user">
          <div className="user-avatar">{avatarLetter}</div>

          <div className="sidebar-user-info">
            <strong>{studentName}</strong>
            <span>Career Explorer</span>
          </div>

          <button
            type="button"
            className="user-menu"
            aria-label="Open account menu"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            •••
          </button>

          {isMenuOpen && (
            <div className="sidebar-user-dropdown">
              <div className="sidebar-dropdown-name">
                {studentName}
              </div>

              <button
                type="button"
                className="sidebar-logout-button"
                onClick={() => {
                  setIsMenuOpen(false);
                  onLogout?.();
                }}
              >
                ↪ Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;