import { useState } from "react";
import "./Auth.css";

function Login({ onRegister, onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter email and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("http://127.0.0.1:8000/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password: password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Login failed.");
      }

      localStorage.setItem("accessToken", data.access_token);

      const profileResponse = await fetch(
        "http://127.0.0.1:8000/profile",
        {
          headers: {
            Authorization: `Bearer ${data.access_token}`,
          },
        }
      );

      const profile = await profileResponse.json();

      if (!profileResponse.ok) {
        throw new Error(profile.detail || "Could not load profile.");
      }

      onLogin(profile);
    } catch (err) {
      setError(err.message || "Something went wrong.");
      localStorage.removeItem("accessToken");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">

        <div className="auth-visual">
          <div className="brand-logo">
            <span className="brand-icon">✦</span>
            AI Career Companion
          </div>

          <div className="visual-content">
            <span className="visual-tag">WELCOME BACK</span>

            <h1>
              Your Future
              <br />
              <span>Starts Here.</span>
            </h1>

            <p>
              Continue your journey with AI-powered
              internship matching and personalized
              career opportunities.
            </p>

            <div className="visual-features">
              <div>✦ Discover New Opportunities</div>
              <div>✦ Improve Your Career Skills</div>
              <div>✦ Achieve Your Career Goals</div>
            </div>
          </div>

          <div className="visual-footer">
            Your Career Journey Starts Here.
          </div>

          <div className="glow-orb orb-one"></div>
          <div className="glow-orb orb-two"></div>
        </div>

        <div className="auth-panel">
          <div className="auth-heading">
            <span className="form-tag">WELCOME BACK</span>
            <h2>Login to Your Account</h2>
            <p>Enter your details to continue.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && (
              <p style={{ color: "#dc3545", fontSize: "13px" }}>
                {error}
              </p>
            )}

            <button
              className="auth-submit"
              type="submit"
              disabled={loading}
            >
              {loading ? "Logging in..." : "Login"}
              <span> →</span>
            </button>
          </form>

          <div className="auth-switch">
            Don't have an account?
            <button type="button" onClick={onRegister}>
              Sign Up
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

export default Login;