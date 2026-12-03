import { useCallback, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "../InstitutionDashboard.css";

export default function InstitutionDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [timeFilter, setTimeFilter] = useState("week");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [, setError] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [userStatus, setUserStatus] = useState(null);
  
  // Verification stats from database
  const [verificationStats, setVerificationStats] = useState({
    totalVerifications: 0,
    validVerifications: 0,
    invalidVerifications: 0,
    verificationsToday: 0,
    verificationsThisMonth: 0,
    successRate: 0
  });
  
  const [recentVerifications, setRecentVerifications] = useState([]);
  const [verificationHistory, setVerificationHistory] = useState([]);
  const [weeklyTrends, setWeeklyTrends] = useState([]);
  
  // Verification state
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedFiles, setVerifiedFiles] = useState([]);
  const [verificationError, setVerificationError] = useState("");

  const API_BASE_URL = "http://localhost:5000/api/institution";

  const checkUserStatus = useCallback(() => {
    try {
      const userStr = localStorage.getItem('user');
      const token = localStorage.getItem('token');
      
      if (!userStr || !token) {
        navigate('/');
        return;
      }

      const user = JSON.parse(userStr);
      setCurrentUser(user);
      setUserStatus(user.status);
      setLoading(false);
    } catch (err) {
      console.error('Error checking user status:', err);
      navigate('/');
    }
  }, [navigate]);

  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('userRole');
    navigate('/');
  }, [navigate]);

  const fetchVerificationStats = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/verification/stats`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setVerificationStats(data.stats);
      } else if (response.status === 403) {
        handleUnauthorized();
      }
    } catch (err) {
      console.error('Error fetching verification stats:', err);
    }
  }, [handleUnauthorized]);

  const fetchRecentVerifications = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/verification/recent?limit=5`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setRecentVerifications(data.recent || []);
      }
    } catch (err) {
      console.error('Error fetching recent verifications:', err);
    }
  }, []);

  const fetchVerificationHistory = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const url = new URL(`${API_BASE_URL}/verification/history`);
      url.searchParams.append('filter', timeFilter);
      if (searchQuery) {
        url.searchParams.append('search', searchQuery);
      }

      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setVerificationHistory(data.history || []);
      }
    } catch (err) {
      console.error('Error fetching history:', err);
      setError('Failed to load history');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, setError, timeFilter]);

  const fetchWeeklyTrends = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/verification/trends`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setWeeklyTrends(data.weekly || []);
      }
    } catch (err) {
      console.error('Error fetching trends:', err);
    }
  }, []);

  // Check user status on load
  useEffect(() => {
    checkUserStatus();
  }, [checkUserStatus]);

  useEffect(() => {
    if (userStatus === 'approved') {
      fetchVerificationStats();
      fetchRecentVerifications();
      fetchWeeklyTrends();
    }
  }, [fetchRecentVerifications, fetchVerificationStats, fetchWeeklyTrends, userStatus]);

  useEffect(() => {
    if (activeTab === "history" && userStatus === 'approved') {
      fetchVerificationHistory();
    }
  }, [activeTab, fetchVerificationHistory, userStatus]);

  const handleSignOut = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('userRole');
    navigate('/');
  };

  const handleVerify = async () => {
  if (selectedFiles.length === 0) return;

  setIsVerifying(true);
  setVerificationError("");
  const results = [];

  try {
    for (const file of selectedFiles) {

      // 1. Send file for verification (NOW RETURNS PENDING)
      const formData = new FormData();
      formData.append("file", file);

      const token = localStorage.getItem("token");

      const response = await fetch(
        "http://localhost:5000/api/certificates/verify-pdf",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      const data = await response.json();

      // 2. IMPORTANT: backend now returns PENDING
      results.push({
        file,
        isValid: false,
        isPending: true,
        hash: data.hash,
        conversationId: data.conversationId,
        message: "Payment initiated. Waiting for confirmation..."
      });

      // 3. Start polling for result
      pollVerificationResult(data.conversationId, file, results);
    }

    setVerifiedFiles(results);
    setShowResults(true);

  } catch (err) {
    console.error("Error verifying:", err);
    setVerificationError("Verification failed. Please try again.");
  } finally {
    setIsVerifying(false);
  }
};

const pollVerificationResult = async (conversationId, file, results) => {
  const token = localStorage.getItem("token");

  const interval = setInterval(async () => {
    try {
      const res = await fetch(
        `http://localhost:6000/verification/status/${conversationId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();

      // If backend later returns final result
      if (data.status === "VERIFIED" || data.status === "INVALID") {

        // update results
        const updated = results.map(r =>
          r.file.name === file.name
            ? {
                ...r,
                isValid: data.result.valid,
                isPending: false,
                message: data.result.valid
                ? "Certificate is valid"
                : "Certificate is invalid"
              }
            : r
        );

        setVerifiedFiles(updated);
        clearInterval(interval);
      }

    } catch (err) {
      console.log("Polling error:", err);
    }
  }, 5000); // every 5 seconds
};

  const handleVerifyMore = () => {
    setSelectedFiles([]);
    setShowResults(false);
    setVerifiedFiles([]);
    setVerificationError("");
  };

  const handleDownloadReport = () => {
    const validCount = verifiedFiles.filter(f => f.isValid).length;
    const invalidCount = verifiedFiles.filter(f => !f.isValid).length;
    
    const report = {
      date: new Date().toISOString(),
      institution: currentUser?.institution_name || currentUser?.name,
      totalVerified: verifiedFiles.length,
      valid: validCount,
      invalid: invalidCount,
      successRate: verifiedFiles.length > 0 ? (validCount / verifiedFiles.length * 100).toFixed(1) : 0,
      files: verifiedFiles.map(f => ({
        name: f.file.name,
        size: f.file.size,
        certificateNumber: f.certificateNumber,
        status: f.isValid ? 'VALID' : 'INVALID',
        studentName: f.certificate?.fullName || 'N/A',
        hash: f.certificate?.hash || 'N/A',
        message: f.message,
        verifiedAt: new Date().toLocaleString()
      }))
    };
    
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `verification-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    setSelectedFiles([...selectedFiles, ...files]);
    setVerificationError("");
  };

  const handleRemoveFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  if (userStatus === 'pending') {
    return (
      <div className="pending-approval-container">
        <div className="pending-approval-card">
          <div className="pending-icon">⏳</div>
          <h1>Account Pending Approval</h1>
          <p>Hello <strong>{currentUser?.name}</strong>,</p>
          <p>Your institution account is pending approval from an administrator.</p>
          <button onClick={handleSignOut} className="btn btn-secondary">Sign Out</button>
        </div>
      </div>
    );
  }

  if (userStatus === 'rejected') {
    return (
      <div className="rejected-container">
        <div className="rejected-card">
          <div className="rejected-icon">❌</div>
          <h1>Account Rejected</h1>
          <p>Your institution registration has been rejected.</p>
          <button onClick={handleSignOut} className="btn btn-secondary">Sign Out</button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading Institution Dashboard...</p>
      </div>
    );
  }

  // ============== OVERVIEW TAB ==============
  function OverviewTab() {
    const maxCount = Math.max(...(weeklyTrends.map(d => d.count) || [0]));

    return (
      <div className="tab-content">
        <div className="stats-grid">
          <div className="stat-card main-stat">
            <div className="stat-title">TOTAL VERIFICATIONS</div>
            <div className="stat-value-large">{verificationStats.totalVerifications}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">VALID</div>
            <div className="stat-value" style={{ color: "#10b981" }}>{verificationStats.validVerifications}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">INVALID</div>
            <div className="stat-value" style={{ color: "#ef4444" }}>{verificationStats.invalidVerifications}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">SUCCESS RATE</div>
            <div className="stat-value" style={{ color: "#f59e0b" }}>{verificationStats.successRate}%</div>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-title">TODAY</div>
            <div className="stat-value">{verificationStats.verificationsToday}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">THIS MONTH</div>
            <div className="stat-value">{verificationStats.verificationsThisMonth}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">THIS WEEK</div>
            <div className="stat-value">{weeklyTrends.reduce((sum, d) => sum + d.count, 0)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">AVG DAILY</div>
            <div className="stat-value">
              {Math.round(weeklyTrends.reduce((sum, d) => sum + d.count, 0) / 7) || 0}
            </div>
          </div>
        </div>

        <div className="action-cards">
          <div className="action-card" onClick={() => setActiveTab("verify")}>
            <div className="action-icon">🔍</div>
            <div className="action-content">
              <h3>Verify Certificates</h3>
              <p>Upload and verify new certificates</p>
            </div>
          </div>
          <div className="action-card" onClick={() => setActiveTab("history")}>
            <div className="action-icon">📋</div>
            <div className="action-content">
              <h3>Verification History</h3>
              <p>View all verification attempts</p>
            </div>
          </div>
          <div className="action-card" onClick={() => setActiveTab("analytics")}>
            <div className="action-icon">📊</div>
            <div className="action-content">
              <h3>Analytics</h3>
              <p>Detailed verification insights</p>
            </div>
          </div>
        </div>

        <div className="recent-section">
          <h3>Recent Verifications</h3>
          <div className="recent-list">
            {recentVerifications.map((item) => (
              <div key={item.id} className="recent-item">
                <div className="recent-student">{item.certificateNumber}</div>
                <div className="recent-details">
                  <span className="recent-file">{item.studentName}</span>
                  <span className="recent-date">{item.date}</span>
                </div>
                <div className={`recent-status ${item.isValid ? 'valid' : 'invalid'}`}>
                  {item.isValid ? '✓ VALID' : '✗ INVALID'}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="weekly-section">
          <h3>Weekly Verification Activity</h3>
          <div className="bar-chart-container">
            {weeklyTrends.map((item) => (
              <div key={item.day} className="bar-chart-item">
                <div 
                  className="bar-chart-bar" 
                  style={{ height: `${maxCount > 0 ? (item.count / maxCount) * 120 : 0}px` }}
                >
                  <span className="bar-chart-value">{item.count}</span>
                </div>
                <span className="bar-chart-label">{item.day}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ============== VERIFY TAB ==============
  function VerifyTab() {
    if (showResults) {
      const validCount = verifiedFiles.filter(f => f.isValid).length;
      const invalidCount = verifiedFiles.filter(f => !f.isValid).length;
      
      return (
        <div className="tab-content">
          <div className="results-stats">
            <div className="result-stat valid">
              <div className="result-label">VALID</div>
              <div className="result-value">{validCount}</div>
              <div className="result-percent">{((validCount / verifiedFiles.length) * 100).toFixed(1)}%</div>
            </div>
            <div className="result-stat invalid">
              <div className="result-label">INVALID</div>
              <div className="result-value">{invalidCount}</div>
              <div className="result-percent">{((invalidCount / verifiedFiles.length) * 100).toFixed(1)}%</div>
            </div>
            <div className="result-stat total">
              <div className="result-label">PROCESSED</div>
              <div className="result-value">{verifiedFiles.length}</div>
              <div className="result-percent">Total</div>
            </div>
          </div>

          <div className="results-list">
            {verifiedFiles.map((item, index) => (
              <div key={index} className="result-item">
                <div className="result-file-info">
                  <span className="result-file-name">{item.file.name}</span>
                  <span className="result-file-size">
                    {(item.file.size / (1024 * 1024)).toFixed(2)} MB
                  </span>
                  {/* <span className="result-cert-number">
                    Certificate: {item.certificateNumber}
                  </span> */}
                  {item.certificate && (
                    <>
                      <span className="result-student-name">
                        Student: {item.certificate.fullName}
                      </span>
                      <span className="result-blockchain-hash">
                        Hash: {item.certificate.hash.substring(0, 20)}...
                      </span>
                    </>
                  )}
                  <span className={`result-message ${item.isValid ? 'success' : 'error'}`}>
                    {item.message}
                  </span>
                </div>
                <span className={`result-badge ${item.isValid ? 'valid' : 'invalid'}`}>
                  {item.isValid ? '✓ VALID' : '✗ INVALID'}
                </span>
              </div>
            ))}
          </div>

          <div className="results-actions">
            <button className="btn btn-primary" onClick={handleVerifyMore}>
              Verify More Files
            </button>
            <button className="btn btn-secondary" onClick={handleDownloadReport}>
              Download Report
            </button>
          </div>

          <div className="results-footer">
            <button className="back-link" onClick={handleVerifyMore}>
              Back to upload
            </button>
            <span>{verifiedFiles.length} certificate{verifiedFiles.length > 1 ? 's' : ''} processed</span>
          </div>
        </div>
      );
    }

    return (
      <div className="tab-content">
        <div className="verify-stats-cards">
          <div className="stat-card">
            <div className="stat-title">READY TO VERIFY</div>
            <div className="stat-value-large">{selectedFiles.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">TOTAL VERIFIED TODAY</div>
            <div className="stat-value-large">{verificationStats.verificationsToday}</div>
          </div>
        </div>

        {verificationError && (
          <div className="error-message">
            <span className="error-icon">⚠️</span>
            <span>{verificationError}</span>
          </div>
        )}

        <div className="upload-area enhanced">
          <input
            type="file"
            multiple
            accept=".pdf"
            onChange={handleFileUpload}
            id="file-upload"
            style={{ display: 'none' }}
          />
          <label htmlFor="file-upload" className="upload-label">
            <div className="upload-icon">📄</div>
            <div className="upload-text">
              <span className="upload-main">Drop certificate PDFs here</span>
              <span className="upload-sub">or click to browse</span>
              <span className="upload-hint">PDF only - Max 10 MB per file</span>
            </div>
          </label>
        </div>

        {selectedFiles.length > 0 && (
          <div className="selected-files">
            <h3>Selected Files ({selectedFiles.length})</h3>
            <div className="file-list">
              {selectedFiles.map((file, index) => (
                <div key={index} className="file-item">
                  <span className="file-name">{file.name}</span>
                  <div className="file-actions">
                    <span className="file-size">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </span>
                    <button 
                      className="file-remove"
                      onClick={() => handleRemoveFile(index)}
                      disabled={isVerifying}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button 
              className="btn btn-primary btn-block"
              onClick={handleVerify}
              disabled={isVerifying || selectedFiles.length === 0}
            >
              {isVerifying ? (
                <>
                  <span className="spinner"></span>
                  Verifying Certificates...
                </>
              ) : (
                `Verify ${selectedFiles.length} Certificate${selectedFiles.length > 1 ? 's' : ''}`
              )}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ============== HISTORY TAB ==============
  // ============== HISTORY TAB ==============
function HistoryTab() {
  return (
    <div className="tab-content">
      <div className="history-controls">
        <div className="time-filter-section">
          <div className="time-filter">
            <button 
              className={`time-filter-btn ${timeFilter === "all" ? "active" : ""}`}
              onClick={() => setTimeFilter("all")}
            >
              All Time
            </button>
            <button 
              className={`time-filter-btn ${timeFilter === "today" ? "active" : ""}`}
              onClick={() => setTimeFilter("today")}
            >
              Today
            </button>
            <button 
              className={`time-filter-btn ${timeFilter === "week" ? "active" : ""}`}
              onClick={() => setTimeFilter("week")}
            >
              This Week
            </button>
            <button 
              className={`time-filter-btn ${timeFilter === "month" ? "active" : ""}`}
              onClick={() => setTimeFilter("month")}
            >
              This Month
            </button>
          </div>
        </div>

        <div className="search-section">
          <input
            type="text"
            placeholder="Search by certificate number or student name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input-wide"
          />
        </div>
      </div>

      <div className="history-table-container">
        {loading ? (
          <div className="loading-spinner">Loading history...</div>
        ) : verificationHistory.length === 0 ? (
          <div className="empty-state">
            <p>No verification history found</p>
          </div>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>DATE</th>
                <th>CERTIFICATE NO.</th>
                <th>STUDENT NAME</th>
                <th>RESULT</th>
              </tr>
            </thead>
            <tbody>
              {verificationHistory.map((item) => (
                <tr key={item.id}>
                  <td>{item.date}</td>
                  <td className="certificate-cell">{item.certificateNumber}</td>
                  <td>{item.studentName}</td>
                  <td>
                    <span className={`status-badge ${item.isValid ? 'valid' : 'invalid'}`}>
                      {item.isValid ? 'VALID' : 'INVALID'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
  // ============== ANALYTICS TAB ==============
  function AnalyticsTab() {
    const maxCount = Math.max(...(weeklyTrends.map(d => d.count) || [0]));

    return (
      <div className="tab-content">
        <div className="analytics-stats-grid">
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">TOTAL VERIFICATIONS</div>
            <div className="analytics-stat-value">{verificationStats.totalVerifications}</div>
          </div>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">VALID</div>
            <div className="analytics-stat-value" style={{ color: "#10b981" }}>
              {verificationStats.validVerifications}
            </div>
          </div>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">INVALID</div>
            <div className="analytics-stat-value" style={{ color: "#ef4444" }}>
              {verificationStats.invalidVerifications}
            </div>
          </div>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">SUCCESS RATE</div>
            <div className="analytics-stat-value">{verificationStats.successRate}%</div>
          </div>
        </div>

        <div className="trends-section">
          <h3>Verification Trends (Last 7 Days)</h3>
          <div className="trends-bars">
            {weeklyTrends.map((item, index) => (
              <div key={index} className="trend-bar-container">
                <div 
                  className="trend-bar"
                  style={{ height: `${maxCount > 0 ? (item.count / maxCount) * 150 : 0}px` }}
                >
                  <span className="trend-bar-value">{item.count}</span>
                </div>
                <span className="trend-label">{item.day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="insights-section">
          <h3>Key Insights</h3>
          <div className="insights-list">
            <div className="insight-item">
              <span className="insight-icon">📊</span>
              <div className="insight-content">
                <span className="insight-label">Total Verifications</span>
                <span className="insight-value">{verificationStats.totalVerifications}</span>
              </div>
            </div>
            <div className="insight-item">
              <span className="insight-icon">✓</span>
              <div className="insight-content">
                <span className="insight-label">Validity Rate</span>
                <span className="insight-value positive">{verificationStats.successRate}%</span>
              </div>
            </div>
            <div className="insight-item">
              <span className="insight-icon">📈</span>
              <div className="insight-content">
                <span className="insight-label">Peak Day</span>
                <span className="insight-value">
                  {weeklyTrends.reduce((max, item) => item.count > max.count ? item : max, { count: 0 }).day || 'N/A'}
                </span>
              </div>
            </div>
            <div className="insight-item">
              <span className="insight-icon">📅</span>
              <div className="insight-content">
                <span className="insight-label">Daily Average</span>
                <span className="insight-value">
                  {Math.round(weeklyTrends.reduce((sum, d) => sum + d.count, 0) / 7) || 0}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="institution-container">
      <aside className="institution-sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">🏛️</div>
          <div className="brand-text">
            <h3>Institution Portal</h3>
            <p>Certificate Verification</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button
            className={`nav-item ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            <span className="nav-icon">📊</span>
            <span>Overview</span>
          </button>
          <button
            className={`nav-item ${activeTab === "verify" ? "active" : ""}`}
            onClick={() => setActiveTab("verify")}
          >
            <span className="nav-icon">🔍</span>
            <span>Verify</span>
          </button>
          <button
            className={`nav-item ${activeTab === "history" ? "active" : ""}`}
            onClick={() => setActiveTab("history")}
          >
            <span className="nav-icon">📋</span>
            <span>History</span>
          </button>
          <button
            className={`nav-item ${activeTab === "analytics" ? "active" : ""}`}
            onClick={() => setActiveTab("analytics")}
          >
            <span className="nav-icon">📊</span>
            <span>Analytics</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">🏛️</div>
            <div className="user-details">
              <span className="user-name">{currentUser?.name || 'Institution User'}</span>
              <span className="user-role">{currentUser?.institution_name || 'Institution'}</span>
            </div>
          </div>
          <button onClick={handleSignOut} className="sign-out">
            <span className="nav-icon">🚪</span>
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="institution-main">
        <div className="main-header">
          <div className="header-left">
            <h1>Institution Portal</h1>
            <p>Certificate Verification System</p>
          </div>
          <div className="header-right">
            <span className="time">{new Date().toLocaleTimeString()}</span>
            <span className="date">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
        </div>

        <div className="main-content-area">
          {activeTab === "overview" && <OverviewTab />}
          {activeTab === "verify" && <VerifyTab />}
          {activeTab === "history" && <HistoryTab />}
          {activeTab === "analytics" && <AnalyticsTab />}
        </div>
      </main>
    </div>
  );
}