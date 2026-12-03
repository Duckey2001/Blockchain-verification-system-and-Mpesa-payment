import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../LandingPage.css";

export default function LandingPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginRole, setLoginRole] = useState("institution");
  
  // Register form state
  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState("");
  const [registerRole, setRegisterRole] = useState("institution");
  const [registerInstitution, setRegisterInstitution] = useState("");
  
  // UI state
  const [showSuccess, setShowSuccess] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const API_BASE_URL = "http://localhost:5000/api/auth";

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    
    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          role: loginRole
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed");
      }

      // Store token and user data
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.setItem("userRole", data.user.role);

      // Redirect based on role
      if (data.user.role === "admin") navigate("/admin");
      else if (data.user.role === "ecol") navigate("/ecol");
      else navigate("/institution");
      
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    
    // Validate passwords match
    if (registerPassword !== registerConfirmPassword) {
      setError("Passwords do not match!");
      return;
    }

    if (registerPassword.length < 6) {
      setError("Password must be at least 6 characters!");
      return;
    }

    setIsLoading(true);
    setError("");
    
    try {
      const response = await fetch(`${API_BASE_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: registerName,
          email: registerEmail,
          password: registerPassword,
          role: registerRole,
          institutionName: registerInstitution
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Registration failed");
      }
      
      // Show success message
      setShowSuccess(true);
      setRegistrationComplete(true);
      
      // Auto switch to login after 10 seconds
      setTimeout(() => {
        setShowSuccess(false);
        setActiveTab("login");
        setRegistrationComplete(false);
        
        // Reset form
        setRegisterName("");
        setRegisterEmail("");
        setRegisterPassword("");
        setRegisterConfirmPassword("");
        setRegisterInstitution("");
        setRegisterRole("institution");
      }, 10000);
      
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCloseSuccess = () => {
    setShowSuccess(false);
    setActiveTab("login");
    setRegistrationComplete(false);
  };

  return (
    <div className="landing-page">
      {/* Animated Background */}
      <div className="bg-animation">
        <div className="bg-circle bg-circle-1"></div>
        <div className="bg-circle bg-circle-2"></div>
        <div className="bg-circle bg-circle-3"></div>
      </div>

      <div className="landing-container">
        {/* Left Card - Brand Section */}
        <div className="brand-card">
          <div className="card-header">
            <div className="brand-logo">
              <span className="logo-icon">🎓</span>
              <h1>CERTIVERT</h1>
            </div>
            <span className="brand-badge">LGCSE</span>
          </div>
          
          <div className="card-content">
            <h2 className="brand-title">
              Secure Academic<br />Verification Platform
            </h2>
            <p className="brand-description">
              The official platform for verifying Lesotho GCSE credentials. 
              Trusted by institutions and the Examinations Council.
            </p>
          </div>

          <div className="feature-list">
            <div className="feature-item">
              <span className="feature-icon">🔒</span>
              <div className="feature-text">
                <h3>SECURE VERIFICATION</h3>
                <p>Blockchain-secured credential checking</p>
              </div>
            </div>
            <div className="feature-item">
              <span className="feature-icon">📊</span>
              <div className="feature-text">
                <h3>Smart Analytics</h3>
                <p>Comprehensive reporting dashboard</p>
              </div>
            </div>
          </div>

          <div className="card-footer">
            <p>© 2026 Lesotho Examinations Council - Secure Academic Verification</p>
          </div>
        </div>

        {/* Right Card - Sign In Section */}
        <div className="auth-card">
          <div className="card-header">
            <h2 className="auth-title">SIGN IN</h2>
            <div className="welcome-message">
              <div className="welcome-text-container">
                <span className="welcome-text-glitch">Welcome back!</span>
                <p className="auth-subtitle">Sign in to your account</p>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {error && activeTab === "login" && (
            <div className="error-message">
              <span className="error-icon">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* Role Selection */}
          <div className="role-selector">
            <button
              className={`role-btn ${loginRole === "institution" ? "active" : ""}`}
              onClick={() => setLoginRole("institution")}
              disabled={isLoading}
            >
              Institution
            </button>
            <button
              className={`role-btn ${loginRole === "ecol" ? "active" : ""}`}
              onClick={() => setLoginRole("ecol")}
              disabled={isLoading}
            >
              ECOL
            </button>
            <button
              className={`role-btn ${loginRole === "admin" ? "active" : ""}`}
              onClick={() => setLoginRole("admin")}
              disabled={isLoading}
            >
              Admin
            </button>
          </div>

          {/* Login Form */}
          <form className="auth-form" onSubmit={handleLogin}>
            <div className="form-group">
              <label htmlFor="email">EMAIL</label>
              <input
                type="email"
                id="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@institution.ac.ls"
                required
                disabled={isLoading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">PASSWORD</label>
              <input
                type="password"
                id="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="********"
                required
                disabled={isLoading}
              />
            </div>

            <button type="submit" className="submit-btn" disabled={isLoading}>
              {isLoading ? (
                <>
                  <span className="spinner"></span>
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <span className="btn-arrow">→</span>
                </>
              )}
            </button>
          </form>

          <div className="card-footer">
            <p>
              Don't have an account?{" "}
              <button 
                className="register-link"
                onClick={() => {
                  setActiveTab("register");
                  setRegistrationComplete(false);
                  setError("");
                }}
                disabled={isLoading}
              >
                Register here
              </button>
            </p>
          </div>
        </div>
      </div>

      {/* Registration Modal */}
      {activeTab === "register" && (
        <div className="modal-overlay" onClick={() => {
          if (!showSuccess && !isLoading) {
            setActiveTab("login");
            setRegistrationComplete(false);
            setError("");
          }
        }}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button 
              className="modal-close" 
              onClick={() => {
                setActiveTab("login");
                setRegistrationComplete(false);
                setError("");
              }}
              disabled={showSuccess || isLoading}
            >×</button>
            
            {!registrationComplete ? (
              <>
                <div className="card-header">
                  <h2 className="auth-title">CREATE ACCOUNT</h2>
                  <p className="auth-subtitle">Join the verification platform</p>
                </div>

                {/* Error Message */}
                {error && (
                  <div className="error-message modal-error">
                    <span className="error-icon">⚠️</span>
                    <span>{error}</span>
                  </div>
                )}
                
                <div className="role-selector modal-role">
                  <button
                    type="button"
                    className={`role-btn ${registerRole === "institution" ? "active" : ""}`}
                    onClick={() => setRegisterRole("institution")}
                    disabled={isLoading}
                  >
                    Institution
                  </button>
                  <button
                    type="button"
                    className={`role-btn ${registerRole === "ecol" ? "active" : ""}`}
                    onClick={() => setRegisterRole("ecol")}
                    disabled={isLoading}
                  >
                    ECOL
                  </button>
                  <button
                    type="button"
                    className={`role-btn ${registerRole === "admin" ? "active" : ""}`}
                    onClick={() => setRegisterRole("admin")}
                    disabled={isLoading}
                  >
                    Admin
                  </button>
                </div>

                <form className="auth-form" onSubmit={handleRegister}>
                  <div className="form-group">
                    <label htmlFor="reg-institution">INSTITUTION NAME</label>
                    <input
                      type="text"
                      id="reg-institution"
                      value={registerInstitution}
                      onChange={(e) => setRegisterInstitution(e.target.value)}
                      placeholder={registerRole === "institution" ? "e.g., National University of Lesotho" : 
                                 registerRole === "ecol" ? "Examinations Council of Lesotho" : 
                                 "System Administration"}
                      required
                      disabled={isLoading}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="reg-name">FULL NAME</label>
                    <input
                      type="text"
                      id="reg-name"
                      value={registerName}
                      onChange={(e) => setRegisterName(e.target.value)}
                      placeholder="ikaneng"
                      required
                      disabled={isLoading}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="reg-email">EMAIL</label>
                    <input
                      type="email"
                      id="reg-email"
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      placeholder="contact@institution.edu.ls"
                      required
                      disabled={isLoading}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="reg-password">PASSWORD</label>
                    <input
                      type="password"
                      id="reg-password"
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      required
                      minLength={6}
                      disabled={isLoading}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="reg-confirm-password">CONFIRM PASSWORD</label>
                    <input
                      type="password"
                      id="reg-confirm-password"
                      value={registerConfirmPassword}
                      onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      required
                      minLength={6}
                      disabled={isLoading}
                    />
                  </div>

                  <button type="submit" className="submit-btn" disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <span className="spinner"></span>
                        Creating Account...
                      </>
                    ) : (
                      <>
                        Create Account
                        <span className="btn-arrow">✨</span>
                      </>
                    )}
                  </button>
                </form>
              </>
            ) : (
              <div className="success-card">
                <div className="success-icon">✓</div>
                <div className="success-content">
                  <h3>Registration Successful!</h3>
                  <p>Your account has been created and is pending admin approval.</p>
                  <p className="success-note">You will be able to log in once approved.</p>
                  <div className="success-timer">
                    Redirecting to login in 10 seconds...
                  </div>
                  <button 
                    className="btn btn-primary"
                    onClick={handleCloseSuccess}
                  >
                    Go to Login Now
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}