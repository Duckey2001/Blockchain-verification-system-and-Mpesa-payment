import { useCallback, useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../EcolDashboard.css";

export default function EcolDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [timeFilter, setTimeFilter] = useState("week");
  const [stats, setStats] = useState({
    totalIssued: 0,
    issuedToday: 0,
    issuedThisMonth: 0
  });
  const [recentIssuances, setRecentIssuances] = useState([]);
  const [history, setHistory] = useState([]);
  const [weeklyTrends, setWeeklyTrends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [, setError] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [userStatus, setUserStatus] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Issuance state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [issuedFiles, setIssuedFiles] = useState([]);
  const [issuanceError, setIssuanceError] = useState("");

  const API_BASE_URL = "http://localhost:5000/api";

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

  const fetchStats = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/analytics/ecol/stats`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setStats(data.stats);
      } else if (response.status === 403) {
        handleUnauthorized();
      }
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  }, [handleUnauthorized]);

  const fetchRecent = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/analytics/ecol/history?limit=5`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setRecentIssuances(data.history?.slice(0, 5) || []);
      }
    } catch (err) {
      console.error('Error fetching recent:', err);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const url = new URL(`${API_BASE_URL}/analytics/ecol/history`);
      url.searchParams.append('filter', timeFilter);
      if (searchQuery) {
        url.searchParams.append('search', searchQuery);
      }

      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setHistory(data.history || []);
      }
    } catch (err) {
      console.error('Error fetching history:', err);
      setError('Failed to load history');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, setError, timeFilter]);

  const fetchTrends = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/analytics/ecol/trends`, {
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
      fetchStats();
      fetchRecent();
      fetchTrends();
    }
  }, [fetchStats, fetchRecent, fetchTrends, userStatus]);

  useEffect(() => {
    if (activeTab === "history" && userStatus === 'approved') {
      fetchHistory();
    }
  }, [activeTab, fetchHistory, userStatus]);

  const handleSignOut = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('userRole');
    navigate('/');
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    setSelectedFiles([...selectedFiles, ...files]);
    setIssuanceError("");
  };

  const handleRemoveFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleIssue = async () => {
    if (selectedFiles.length === 0) return;
    
    setIsSubmitting(true);
    setIssuanceError("");
    
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      selectedFiles.forEach(file => {
        formData.append('certificates', file, file.name);
      });
      
      const response = await fetch(`${API_BASE_URL}/certificates/issue-pdf`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      const data = await response.json();
      
      const processedResults = selectedFiles.map((file, index) => ({
        file,
        isValid: true,
        certificate: data.certificates?.[index] || {
          certificateNumber: file.name.replace('.pdf', '').replace(/_/g, '-'),
          fullName: "Student Name",
          examType: "LGCSE",
          examSession: "November 2024",
          dateOfIssue: new Date().toISOString().split('T')[0]
        },
        message: "Certificate issued successfully",
        certificateNumber: file.name.replace('.pdf', '').replace(/_/g, '-')
      }));
      
      setIssuedFiles(processedResults);
      setShowResults(true);
      
      fetchStats();
      fetchRecent();
      
    } catch (err) {
      console.error('Error issuing certificates:', err);
      setIssuanceError('Failed to issue certificates. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleIssueMore = () => {
    setSelectedFiles([]);
    setShowResults(false);
    setIssuedFiles([]);
    setIssuanceError("");
  };

  const handleDownloadReport = () => {
    const report = {
      date: new Date().toISOString(),
      issuedBy: currentUser?.name,
      totalIssued: issuedFiles.length,
      files: issuedFiles.map(f => ({
        name: f.file.name,
        size: f.file.size,
        certificateNumber: f.certificateNumber,
        studentName: f.certificate?.fullName || 'N/A',
        issuedAt: new Date().toLocaleString()
      }))
    };
    
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `issuance-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  // ============== PENDING APPROVAL SCREEN ==============
  if (userStatus === 'pending') {
    return (
      <div className="pending-approval-container">
        <div className="pending-approval-card">
          <div className="pending-icon">⏳</div>
          <h1>Account Pending Approval</h1>
          <p>Hello <strong>{currentUser?.name}</strong>,</p>
          <p>Your ECOL account is currently <span className="pending-highlight">pending approval</span> from an administrator.</p>
          <p>Once approved, you'll be able to access the ECOL dashboard and issue certificates.</p>
          <div className="pending-details">
            <div className="detail-item">
              <span className="detail-label">Email:</span>
              <span className="detail-value">{currentUser?.email}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Status:</span>
              <span className="status-badge pending">Pending Approval</span>
            </div>
          </div>
          <p className="pending-note">You will be notified once your account is approved.</p>
          <button onClick={handleSignOut} className="btn btn-secondary">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // ============== REJECTED SCREEN ==============
  if (userStatus === 'rejected') {
    return (
      <div className="rejected-container">
        <div className="rejected-card">
          <div className="rejected-icon">❌</div>
          <h1>Account Rejected</h1>
          <p>Hello <strong>{currentUser?.name}</strong>,</p>
          <p>Your ECOL account registration has been <span className="rejected-highlight">rejected</span>.</p>
          <p>This may be due to incomplete information or verification issues.</p>
          <div className="rejected-details">
            <div className="detail-item">
              <span className="detail-label">Email:</span>
              <span className="detail-value">{currentUser?.email}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Status:</span>
              <span className="status-badge rejected">Rejected</span>
            </div>
          </div>
          <p className="rejected-note">Please contact the system administrator for more information.</p>
          <button onClick={handleSignOut} className="btn btn-secondary">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // ============== LOADING SCREEN ==============
  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading ECOL Dashboard...</p>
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
            <div className="stat-title">TOTAL ISSUED</div>
            <div className="stat-value-large">{stats.totalIssued}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">ISSUED TODAY</div>
            <div className="stat-value">{stats.issuedToday}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">THIS MONTH</div>
            <div className="stat-value">{stats.issuedThisMonth}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">THIS WEEK</div>
            <div className="stat-value">{weeklyTrends.reduce((sum, d) => sum + d.count, 0)}</div>
          </div>
        </div>

        <div className="action-cards">
          <div className="action-card" onClick={() => setActiveTab("issue")}>
            <div className="action-icon">📤</div>
            <div className="action-content">
              <h3>Issue Certificates</h3>
              <p>Upload and issue new certificates</p>
            </div>
          </div>

          <div className="action-card" onClick={() => setActiveTab("history")}>
            <div className="action-icon">📋</div>
            <div className="action-content">
              <h3>View History</h3>
              <p>Browse issued certificates</p>
            </div>
          </div>

          <div className="action-card" onClick={() => setActiveTab("analytics")}>
            <div className="action-icon">📊</div>
            <div className="action-content">
              <h3>Analytics</h3>
              <p>View insights and trends</p>
            </div>
          </div>
        </div>

        <div className="recent-section">
          <h3>Recent Issuances</h3>
          <div className="recent-list">
            {recentIssuances.map((item) => (
              <div key={item.id} className="recent-item">
                <div className="recent-student">{item.student}</div>
                <div className="recent-details">
                  <span className="recent-file">{item.certificateNumber}</span>
                  <span className="recent-date">{item.date}</span>
                </div>
                <div className="recent-status">ISSUED</div>
              </div>
            ))}
          </div>
        </div>

        <div className="weekly-section">
          <h3>Weekly Issuance Activity</h3>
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

  // ============== ISSUE TAB ==============
  function IssueTab() {
    if (showResults) {
      const validCount = issuedFiles.filter(f => f.isValid).length;
      
      return (
        <div className="tab-content">
          <div className="results-stats">
            <div className="result-stat valid">
              <div className="result-label">ISSUED</div>
              <div className="result-value">{validCount}</div>
              <div className="result-percent">100.0%</div>
            </div>
            <div className="result-stat total">
              <div className="result-label">PROCESSED</div>
              <div className="result-value">{issuedFiles.length}</div>
              <div className="result-percent">Total</div>
            </div>
          </div>

          <div className="results-list">
            {issuedFiles.map((item, index) => (
              <div key={index} className="result-item">
                <div className="result-file-info">
                  <span className="result-file-name">{item.file.name}</span>
                  <span className="result-file-size">
                    {(item.file.size / (1024 * 1024)).toFixed(2)} MB
                  </span>
                  <span className="result-cert-number">
                    Student: {item.certificateNumber}
                  </span>
                  {/* <span className="result-student-name">
                    Student: {item.certificate?.fullName || 'N/A'}
                  </span> */}
                </div>
                <span className="result-badge valid">ISSUED</span>
              </div>
            ))}
          </div>

          <div className="results-actions">
            <button className="btn btn-primary" onClick={handleIssueMore}>
              Issue More Certificates
            </button>
            <button className="btn btn-secondary" onClick={handleDownloadReport}>
              Download Report
            </button>
          </div>

          <div className="results-footer">
            <button className="back-link" onClick={handleIssueMore}>
              Back to upload
            </button>
            <span>{issuedFiles.length} certificate{issuedFiles.length > 1 ? 's' : ''} issued</span>
          </div>
        </div>
      );
    }

    return (
      <div className="tab-content">
        <div className="issue-stats-cards">
          <div className="stat-card">
            <div className="stat-title">READY TO ISSUE</div>
            <div className="stat-value-large">{selectedFiles.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">ISSUED TODAY</div>
            <div className="stat-value-large">{stats.issuedToday}</div>
          </div>
        </div>

        {issuanceError && (
          <div className="error-message">
            <span className="error-icon">⚠️</span>
            <span>{issuanceError}</span>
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
                      disabled={isSubmitting}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button 
              className="btn btn-primary btn-block"
              onClick={handleIssue}
              disabled={isSubmitting || selectedFiles.length === 0}
            >
              {isSubmitting ? (
                <>
                  <span className="spinner"></span>
                  Issuing Certificates...
                </>
              ) : (
                `Issue ${selectedFiles.length} Certificate${selectedFiles.length > 1 ? 's' : ''}`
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
            placeholder="Search by student name or certificate number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input-wide"
          />
        </div>
      </div>

      <div className="history-table-container">
        {loading ? (
          <div className="loading-spinner">Loading history...</div>
        ) : history.length === 0 ? (
          <div className="empty-state">
            <p>No issuance history found</p>
          </div>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>DATE</th>
                <th>STUDENT</th>
                <th>CERTIFICATE NO.</th>
                <th>EXAM TYPE</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item) => (
                <tr key={item.id}>
                  <td>{item.date}</td>
                  <td>{item.student}</td>
                  <td className="certificate-cell">{item.certificateNumber}</td>
                  <td>{item.examType}</td>
                  <td>
                    <span className="status-badge valid">ISSUED</span>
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
            <div className="analytics-stat-label">TOTAL ISSUED</div>
            <div className="analytics-stat-value">{stats.totalIssued}</div>
          </div>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">TODAY</div>
            <div className="analytics-stat-value">{stats.issuedToday}</div>
          </div>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">THIS MONTH</div>
            <div className="analytics-stat-value">{stats.issuedThisMonth}</div>
          </div>
          <div className="analytics-stat-card">
            <div className="analytics-stat-label">THIS WEEK</div>
            <div className="analytics-stat-value">{weeklyTrends.reduce((sum, d) => sum + d.count, 0)}</div>
          </div>
        </div>

        <div className="trends-section">
          <h3>Issuance Trends (Last 7 Days)</h3>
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
                <span className="insight-label">Total Issued</span>
                <span className="insight-value">{stats.totalIssued}</span>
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
    <div className="ecol-container">
      <aside className="ecol-sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">EC</div>
          <div className="brand-text">
            <h3>ECOL Portal</h3>
            <p>Certificate Issuance</p>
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
            className={`nav-item ${activeTab === "issue" ? "active" : ""}`}
            onClick={() => setActiveTab("issue")}
          >
            <span className="nav-icon">📤</span>
            <span>Issue</span>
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
            <div className="user-avatar">EC</div>
            <div className="user-details">
              <span className="user-name">{currentUser?.name || 'ECOL User'}</span>
              <span className="user-role">Examinations Council</span>
            </div>
          </div>
          <button onClick={handleSignOut} className="sign-out">
            <span className="nav-icon">🚪</span>
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="ecol-main">
        <div className="main-header">
          <div className="header-left">
            <h1>ECOL Portal</h1>
            <p>Certificate Issuance System</p>
          </div>
          <div className="header-right">
            <span className="time">{new Date().toLocaleTimeString()}</span>
            <span className="date">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
        </div>

        <div className="main-content-area">
          {activeTab === "overview" && <OverviewTab />}
          {activeTab === "issue" && <IssueTab />}
          {activeTab === "history" && <HistoryTab />}
          {activeTab === "analytics" && <AnalyticsTab />}
        </div>
      </main>
    </div>
  );
}