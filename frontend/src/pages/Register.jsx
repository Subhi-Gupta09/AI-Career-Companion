import { useState } from "react";
import "./Auth.css";

function Register({ onLogin, onRegister }) {
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email);

  const passwordRules = [
    { label: "At least 8 characters", valid: form.password.length >= 8 },
    { label: "One uppercase letter (A-Z)", valid: /[A-Z]/.test(form.password) },
    { label: "One lowercase letter (a-z)", valid: /[a-z]/.test(form.password) },
    { label: "One number (0-9)", valid: /[0-9]/.test(form.password) },
    { label: "One special character (!@#$...)", valid: /[^A-Za-z0-9\s]/.test(form.password) },
    { label: "No spaces", valid: !/\s/.test(form.password) },
  ];

  const validCount = passwordRules.filter((rule) => rule.valid).length;
  const passwordStrong = validCount === 6;

  const passwordsMatch =
    form.confirmPassword.length > 0 &&
    form.password === form.confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!emailValid) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!passwordStrong) {
      setError("Please complete all 6 password security requirements.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match!");
      return;
    }

    const fullName =
      `${form.firstName.trim()} ${form.lastName.trim()}`.trim();

    setLoading(true);

    try {
      // Step 1: Register user in Backend
      const registerResponse = await fetch(
        "http://127.0.0.1:8000/register",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            full_name: fullName,
            email: form.email.trim(),
            password: form.password,
          }),
        }
      );

      const registerData = await registerResponse.json();

      if (!registerResponse.ok) {
        throw new Error(
          registerData.detail || "Registration failed."
        );
      }

      // Step 2: Automatically login after registration
      const loginResponse = await fetch(
        "http://127.0.0.1:8000/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: form.email.trim(),
            password: form.password,
          }),
        }
      );

      const loginData = await loginResponse.json();

      if (!loginResponse.ok) {
        throw new Error(
          "Account created successfully, but automatic login failed. Please login manually."
        );
      }

      // Step 3: Save JWT token
      localStorage.setItem("accessToken", loginData.access_token);

      // Step 4: Update profile with phone number
      const profileUpdateResponse = await fetch(
        "http://127.0.0.1:8000/profile",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${loginData.access_token}`,
          },
          body: JSON.stringify({
            full_name: fullName,
            phone: form.phone.trim(),
          }),
        }
      );

      if (!profileUpdateResponse.ok) {
        throw new Error(
          "Account created, but profile update failed. Please login again."
        );
      }

      const profileData = await profileUpdateResponse.json();

      // Step 5: Open Dashboard
      onRegister(profileData);

    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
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
            <span className="visual-tag">YOUR AI CAREER PARTNER</span>

            <h1>
              Build Your
              <br />
              <span>Dream Career.</span>
            </h1>

            <p>
              Discover opportunities, match your skills
              with internships and prepare for your
              professional journey with AI.
            </p>

            <div className="visual-features">
              <div>✦ Smart Internship Matching</div>
              <div>✦ AI-Powered Career Guidance</div>
              <div>✦ Personalized Opportunities</div>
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
            <span className="form-tag">GET STARTED FOR FREE</span>
            <h2>Create Account</h2>
            <p>Start your journey with AI Career Companion today.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>

            <div className="name-row">
              <div className="form-group">
                <label>First Name</label>
                <input
                  name="firstName"
                  value={form.firstName}
                  onChange={handleChange}
                  type="text"
                  placeholder="First name"
                  required
                />
              </div>

              <div className="form-group">
                <label>Last Name</label>
                <input
                  name="lastName"
                  value={form.lastName}
                  onChange={handleChange}
                  type="text"
                  placeholder="Last name"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Email Address</label>

              <div className="input-validation-wrapper">
                <input
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  type="email"
                  placeholder="Enter your email"
                  required
                />

                {form.email && (
                  <span
                    className={`validation-indicator ${
                      emailValid ? "valid" : "invalid"
                    }`}
                  >
                    {emailValid ? "✓ Valid" : "✕ Invalid"}
                  </span>
                )}
              </div>
            </div>

            <div className="form-group">
              <label>Phone Number</label>
              <input
                name="phone"
                value={form.phone}
                onChange={handleChange}
                type="tel"
                placeholder="Enter your phone number"
                required
              />
            </div>

            <div className="form-group">
              <label>Password</label>

              <div className="password-input-wrapper">
                <input
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a strong password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {form.password.length > 0 && (
              <div className="password-security">

                <div className="security-heading">
                  <strong>Password Security</strong>
                  <span className={passwordStrong ? "security-strong complete" : "security-strong"}>
                    {passwordStrong
                      ? "Strong & Compliant (6/6)"
                      : `${validCount}/6 completed`}
                  </span>
                </div>

                <div className="security-progress">
                  <div
                    className={`security-progress-fill ${
                      passwordStrong ? "complete" : ""
                    }`}
                    style={{ width: `${(validCount / 6) * 100}%` }}
                  ></div>
                </div>

                <div className="security-checklist">
                  {passwordRules.map((rule, index) => (
                    <div
                      className={`security-rule ${
                        rule.valid ? "rule-valid" : ""
                      }`}
                      key={index}
                    >
                      <span className="rule-icon">
                        {rule.valid ? "✓" : "○"}
                      </span>
                      {rule.label}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="form-group">
              <label>Confirm Password</label>

              <div className="password-input-wrapper">
                <input
                  name="confirmPassword"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm your password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowConfirmPassword(!showConfirmPassword)
                  }
                >
                  {showConfirmPassword ? "Hide" : "Show"}
                </button>
              </div>

              {form.confirmPassword && (
                <small
                  className={
                    passwordsMatch
                      ? "password-match-success"
                      : "password-match-error"
                  }
                >
                  {passwordsMatch
                    ? "✓ Passwords match"
                    : "✕ Passwords do not match"}
                </small>
              )}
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
              {loading ? "Creating Account..." : "Create Free Account"}
              <span> →</span>
            </button>
          </form>

          <div className="auth-switch">
            Already have an account?
            <button type="button" onClick={onLogin}>
              Sign In
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}

export default Register;