
import { useState } from "react";
import "./App.css";

import Register from "./pages/Register";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import ResumeParser from "./pages/ResumeParser";
import InternshipOpportunities from "./pages/InternshipOpportunities";
import InternshipMatching from "./pages/InternshipMatching";
import SkillGapAnalysis from "./pages/SkillGapAnalysis";
import InterviewPrep from "./pages/InterviewPrep";

import DashboardLayout from "./layouts/DashboardLayout";

function App() {
  const [page, setPage] = useState("register");

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("careerUser")) || null;
    } catch {
      return null;
    }
  });

  const handleRegister = (user) => {
    setCurrentUser(user);
    localStorage.setItem("careerUser", JSON.stringify(user));
    setPage("dashboard");
  };

  const handleLogin = (user) => {
    setCurrentUser(user);
    localStorage.setItem("careerUser", JSON.stringify(user));
    setPage("dashboard");
  };

  const handleProfileUpdate = (updatedUser) => {
    setCurrentUser(updatedUser);
    localStorage.setItem("careerUser", JSON.stringify(updatedUser));
  };

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("careerUser");
    setCurrentUser(null);
    setPage("login");
  };

  if (page === "register") {
    return (
      <Register
        onLogin={() => setPage("login")}
        onRegister={handleRegister}
      />
    );
  }

  if (page === "login") {
    return (
      <Login
        onRegister={() => setPage("register")}
        onLogin={handleLogin}
      />
    );
  }

  if (page === "profile") {
    return (
      <DashboardLayout
        onNavigate={setPage}
        activePage="profile"
        currentUser={currentUser}
        onLogout={handleLogout}
      >
        <Profile
          currentUser={currentUser}
          onProfileUpdate={handleProfileUpdate}
        />
      </DashboardLayout>
    );
  }

  if (page === "resume-parser") {
    return (
      <DashboardLayout
        onNavigate={setPage}
        activePage="resume-parser"
        currentUser={currentUser}
        onLogout={handleLogout}
      >
        <ResumeParser />
      </DashboardLayout>
    );
  }

  if (page === "internships") {
    return (
      <DashboardLayout
        onNavigate={setPage}
        activePage="internships"
        currentUser={currentUser}
        onLogout={handleLogout}
      >
        <InternshipOpportunities />
      </DashboardLayout>
    );
  }

  if (page === "job-matching") {
    return (
      <DashboardLayout
        onNavigate={setPage}
        activePage="job-matching"
        currentUser={currentUser}
        onLogout={handleLogout}
      >
        <InternshipMatching />
      </DashboardLayout>
    );
  }

  if (page === "skill-gap-analysis") {
    return (
      <DashboardLayout
        onNavigate={setPage}
        activePage="skill-gap-analysis"
        currentUser={currentUser}
        onLogout={handleLogout}
      >
        <SkillGapAnalysis />
      </DashboardLayout>
    );
  }

  if (page === "interview-prep") {
    return (
      <DashboardLayout
        onNavigate={setPage}
        activePage="interview-prep"
        currentUser={currentUser}
        onLogout={handleLogout}
      >
        <InterviewPrep />
      </DashboardLayout>
    );
  }

  return (
    <Dashboard
      onNavigate={setPage}
      currentUser={currentUser}
      onLogout={handleLogout}
    />
  );
}

export default App;
