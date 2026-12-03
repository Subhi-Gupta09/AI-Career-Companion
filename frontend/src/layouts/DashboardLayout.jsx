import React, { useState } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import ProjectCompanion from "../components/ProjectCompanion";
import "./DashboardLayout.css";

const DashboardLayout = ({
  children,
  onNavigate,
  activePage = "dashboard",
  currentUser,
  onLogout,
}) => {
  const [isCompanionOpen, setIsCompanionOpen] = useState(false);

  const handleNavigate = (page) => {
    if (page === "project-companion") {
      setIsCompanionOpen(true);
      return;
    }

    onNavigate?.(page);
  };

  return (
    <div className="dashboard-layout">
      <Sidebar
        onNavigate={handleNavigate}
        activePage={activePage}
        currentUser={currentUser}
        onLogout={onLogout}
      />

      <div className="dashboard-main">
        <Topbar
          currentUser={currentUser}
          onLogout={onLogout}
        />

        <main className="dashboard-content">
          {children}
        </main>
      </div>

      <ProjectCompanion
        isOpen={isCompanionOpen}
        onOpen={() => setIsCompanionOpen(true)}
        onClose={() => setIsCompanionOpen(false)}
      />
    </div>
  );
};

export default DashboardLayout;