import React from "react";
import "./StatCard.css";

const StatCard = ({ title, value, subtitle, icon, trend }) => {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <span className="stat-icon">{icon}</span>
        <span className="stat-trend">{trend}</span>
      </div>

      <p className="stat-title">{title}</p>
      <h2 className="stat-value">{value}</h2>
      <p className="stat-subtitle">{subtitle}</p>
    </div>
  );
};

export default StatCard;