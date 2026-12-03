import React, { useState } from "react";
import "./Topbar.css";

const Topbar = ({ currentUser, onLogout }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const studentName = currentUser?.full_name || "Student";
  const avatarLetter = studentName.trim().charAt(0).toUpperCase() || "S";

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="breadcrumb">
          <span>Workspace</span>
          <span className="breadcrumb-arrow">/</span>
          <strong>Dashboard</strong>
        </div>

        <h2>AI Career Companion</h2>
        <p>Your career journey, powered by intelligence.</p>
      </div>

      <div className="topbar-right">
        <div className="engine-status">
          <span className="engine-dot"></span>
          AI Engine Ready
        </div>

        <button className="notification-btn" aria-label="Notifications">
          ♧
          <span className="notification-dot"></span>
        </button>

        <div className="topbar-profile">
          <div className="topbar-avatar">{avatarLetter}</div>

          <div className="topbar-user-info">
            <strong>{studentName}</strong>
            <span>Career Explorer</span>
          </div>

          <button
            type="button"
            className="profile-arrow"
            aria-label="Open profile menu"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            ⌄
          </button>

          {isMenuOpen && (
            <div className="profile-dropdown">
              <div className="dropdown-user-name">{studentName}</div>

              <button
                type="button"
                className="logout-button"
                onClick={() => {
                  setIsMenuOpen(false);
                  onLogout?.();
                }}
              >
                <span>↪</span> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Topbar;