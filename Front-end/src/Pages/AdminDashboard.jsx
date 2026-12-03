import { useMemo, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import "../AdminDashboard.css";

function statusLabel(status) {
  if (status === "approved") return "Approved";
  if (status === "rejected") return "Rejected";
  return "Pending";
}

function getRoleIcon(role) {
  switch(role) {
    case 'admin': return '👑';
    case 'ecol': return '📋';
    case 'institution': return '🏫';
    default: return '👤';
  }
}

function getRoleLabel(role) {
  switch(role) {
    case 'admin': return 'Administrator';
    case 'ecol': return 'ECOL Council';
    case 'institution': return 'Institution';
    default: return role;
  }
}

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [query, setQuery] = useState("");
  const [institutions, setInstitutions] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [ecolUsers, setEcolUsers] = useState([]);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [activity, setActivity] = useState([]);
  const [counts, setCounts] = useState({ 
    total: 0, 
    approved: 0, 
    pending: 0, 
    rejected: 0, 
    byRole: { institutions: 0, admins: 0, ecol: 0 }
  });
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [, setError] = useState("");
  const [currentAdmin, setCurrentAdmin] = useState(null);
  const [currentDateTime, setCurrentDateTime] = useState(new Date());
  
  const [verificationTrends, setVerificationTrends] = useState([]);
  const [issuanceTrends, setIssuanceTrends] = useState([]);
  const [userGrowthTrends, setUserGrowthTrends] = useState([]);
  const [topInstitutions, setTopInstitutions] = useState([]);
  const [analyticsSummary, setAnalyticsSummary] = useState({
    totalVerifications: 0,
    totalIssuances: 0,
    avgVerificationsPerDay: 0,
    avgIssuancesPerDay: 0,
    peakVerificationDay: '',
    peakIssuanceDay: '',
    activeInstitutions: 0
  });

  const API_BASE_URL = "http://localhost:5000/api/auth";

  // Update current date/time every minute
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDateTime(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Format date only (no time)
  const formattedDate = currentDateTime.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  useEffect(() => {
    fetchAllData();
    fetchAnalyticsData();
    getCurrentAdmin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getCurrentAdmin = () => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        setCurrentAdmin(user);
      }
    } catch (err) {
      console.error('Error getting current admin:', err);
    }
  };

  const fetchAnalyticsData = async () => {
    try {
      const token = localStorage.getItem('token');

      const trendsRes = await fetch(`${API_BASE_URL}/admin/analytics/trends`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (trendsRes.ok) {
        const trendsData = await trendsRes.json();
        const rows = trendsData.data || [];
        const transformed = rows.map(item => ({ day: item.date, count: parseInt(item.total, 10) }));
        setVerificationTrends(transformed);
        setIssuanceTrends(transformed);
        setUserGrowthTrends(transformed);
      }

      const topInstRes = await fetch(`${API_BASE_URL}/admin/analytics/top-institutions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (topInstRes.ok) {
        const topData = await topInstRes.json();
        const rows = topData.data || [];
        setTopInstitutions(rows.map((item, index) => ({
          id: index,
          name: item.institution_name || 'Unknown',
          email: item.email || '',
          verificationCount: parseInt(item.total_certificates, 10) || 0,
        })));
      }

      const summaryRes = await fetch(`${API_BASE_URL}/admin/analytics/summary`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        const data = summaryData.data || {};
        setAnalyticsSummary(prev => ({
          ...prev,
          totalVerifications: parseInt(data.totalCertificates, 10) || 0,
          totalIssuances: parseInt(data.totalCertificates, 10) || 0,
          avgVerificationsPerDay: Math.round((parseInt(data.totalCertificates, 10) || 0) / 30),
          avgIssuancesPerDay: Math.round((parseInt(data.totalCertificates, 10) || 0) / 30),
          peakVerificationDay: data.peakVerificationDay || '',
          peakIssuanceDay: data.peakIssuanceDay || '',
          activeInstitutions: counts.byRole?.institutions || 0,
        }));
      }
    } catch (err) {
      console.error('Error fetching analytics data:', err);
    }
  };

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        window.location.href = '/';
        return;
      }

      const countsRes = await fetch(`${API_BASE_URL}/admin/counts`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (countsRes.ok) {
        const countsData = await countsRes.json();
        setCounts(countsData);
      }

      const [pendingInst, pendingAdmin, pendingEcol] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/pending/institutions`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE_URL}/admin/pending/admins`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE_URL}/admin/pending/ecol`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      const pendingInstData = pendingInst.ok ? await pendingInst.json() : [];
      const pendingAdminData = pendingAdmin.ok ? await pendingAdmin.json() : [];
      const pendingEcolData = pendingEcol.ok ? await pendingEcol.json() : [];

      const allPending = [
        ...pendingInstData.map(user => ({ ...user, role: 'institution' })),
        ...pendingAdminData.map(user => ({ ...user, role: 'admin' })),
        ...pendingEcolData.map(user => ({ ...user, role: 'ecol' }))
      ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      setPendingUsers(allPending);

      const institutionsRes = await fetch(`${API_BASE_URL}/admin/institutions`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (institutionsRes.ok) {
        const institutionsData = await institutionsRes.json();
        setInstitutions(institutionsData);
      }

      const adminsRes = await fetch(`${API_BASE_URL}/admin/admins`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (adminsRes.ok) {
        const adminsData = await adminsRes.json();
        setAdmins(adminsData);
      }

      const ecolRes = await fetch(`${API_BASE_URL}/admin/ecol`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (ecolRes.ok) {
        const ecolData = await ecolRes.json();
        setEcolUsers(ecolData);
      }

      const activityRes = await fetch(`${API_BASE_URL}/admin/activity`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (activityRes.ok) {
        const activityData = await activityRes.json();
        setActivity(activityData.data || activityData);
      }

    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Failed to load data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const filteredPendingUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pendingUsers;
    return pendingUsers.filter((user) => 
      user.name.toLowerCase().includes(q) ||
      user.email.toLowerCase().includes(q) ||
      user.role.toLowerCase().includes(q) ||
      (user.institutionName && user.institutionName.toLowerCase().includes(q))
    );
  }, [pendingUsers, query]);

  const filteredInstitutions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return institutions;
    return institutions.filter((inst) => 
      inst.name.toLowerCase().includes(q) ||
      inst.email.toLowerCase().includes(q) ||
      inst.contactPerson?.toLowerCase().includes(q) ||
      inst.registrationNumber?.toLowerCase().includes(q)
    );
  }, [institutions, query]);

  const filteredAdmins = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return admins;
    return admins.filter((admin) => 
      admin.name.toLowerCase().includes(q) ||
      admin.email.toLowerCase().includes(q)
    );
  }, [admins, query]);

  const filteredEcol = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ecolUsers;
    return ecolUsers.filter((user) => 
      user.name.toLowerCase().includes(q) ||
      user.email.toLowerCase().includes(q)
    );
  }, [ecolUsers, query]);

  async function approveUser(id, role) {
    try {
      const token = localStorage.getItem('token');
      
      let endpoint = `${API_BASE_URL}/admin/approve/user/${id}`;
      if (role === 'institution') {
        endpoint = `${API_BASE_URL}/admin/approve/institution/${id}`;
      } else if (role === 'admin') {
        endpoint = `${API_BASE_URL}/admin/approve/admin/${id}`;
      } else if (role === 'ecol') {
        endpoint = `${API_BASE_URL}/admin/approve/user/${id}`;
      }

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        fetchAllData();
        setSelectedUsers(prev => prev.filter(selectedId => selectedId !== id));
      }
    } catch (err) {
      console.error('Error approving user:', err);
    }
  }

  async function rejectUser(id, role) {
    try {
      const token = localStorage.getItem('token');
      
      let endpoint = `${API_BASE_URL}/admin/reject/user/${id}`;
      if (role === 'institution') {
        endpoint = `${API_BASE_URL}/admin/reject/institution/${id}`;
      } else if (role === 'admin') {
        endpoint = `${API_BASE_URL}/admin/reject/admin/${id}`;
      } else if (role === 'ecol') {
        endpoint = `${API_BASE_URL}/admin/reject/user/${id}`;
      }

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        fetchAllData();
        setSelectedUsers(prev => prev.filter(selectedId => selectedId !== id));
      }
    } catch (err) {
      console.error('Error rejecting user:', err);
    }
  }

  function handleSelectUser(id) {
    setSelectedUsers(prev => 
      prev.includes(id) 
        ? prev.filter(selectedId => selectedId !== id)
        : [...prev, id]
    );
  }

  function handleSelectAllUsers() {
    if (selectedUsers.length === pendingUsers.length) {
      setSelectedUsers([]);
    } else {
      setSelectedUsers(pendingUsers.map(user => user.id));
    }
  }

  async function handleBulkApprove() {
    for (const user of pendingUsers.filter(u => selectedUsers.includes(u.id))) {
      await approveUser(user.id, user.role);
    }
  }

  async function handleBulkReject() {
    for (const user of pendingUsers.filter(u => selectedUsers.includes(u.id))) {
      await rejectUser(user.id, user.role);
    }
  }

  // ============== OVERVIEW TAB ==============
  function OverviewTab() {
    const weeklyData = verificationTrends.length > 0 ? verificationTrends : [
      { day: "Mon", count: 0 }, { day: "Tue", count: 0 }, { day: "Wed", count: 0 },
      { day: "Thu", count: 0 }, { day: "Fri", count: 0 }, { day: "Sat", count: 0 }, { day: "Sun", count: 0 }
    ];
    const maxCount = Math.max(...weeklyData.map(d => d.count), 1);

    if (loading) {
      return <div className="loading-spinner">Loading dashboard data...</div>;
    }

    return (
      <div className="tab-content-fixed" style={{ width: '100%', padding: '0' }}>
        <div className="stats-grid" style={{ marginBottom: '1.5rem', width: '100%' }}>
          <div className="stat-card">
            <div className="stat-title">TOTAL USERS</div>
            <div className="stat-value">{counts.total}</div>
            <div className="stat-trend">All registered users</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">ACTIVE</div>
            <div className="stat-value" style={{ color: "#3dd6c6" }}>{counts.approved}</div>
            <div className="stat-trend positive">Approved users</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">PENDING</div>
            <div className="stat-value" style={{ color: "#ffd36d" }}>{counts.pending}</div>
            <div className="stat-trend">Awaiting review</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">REJECTED</div>
            <div className="stat-value" style={{ color: "#ff5b7d" }}>{counts.rejected}</div>
            <div className="stat-trend">Registration denied</div>
          </div>
        </div>

        <div className="stats-grid" style={{ marginBottom: '1.5rem', width: '100%' }}>
          <div className="stat-card">
            <div className="stat-title">INSTITUTIONS</div>
            <div className="stat-value">{counts.byRole?.institutions || 0}</div>
            <div className="stat-trend">Registered institutions</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">ADMINS</div>
            <div className="stat-value">{counts.byRole?.admins || 0}</div>
            <div className="stat-trend">System administrators</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">ECOL</div>
            <div className="stat-value">{counts.byRole?.ecol || 0}</div>
            <div className="stat-trend">Council members</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">PENDING</div>
            <div className="stat-value" style={{ color: "#ffd36d" }}>{pendingUsers.length}</div>
            <div className="stat-trend">Awaiting approval</div>
          </div>
        </div>

        <div className="stats-grid" style={{ marginBottom: '1.5rem', width: '100%' }}>
          <div className="stat-card">
            <div className="stat-title">TOTAL VERIFICATIONS</div>
            <div className="stat-value" style={{ color: "#4f7cff" }}>{analyticsSummary.totalVerifications}</div>
            <div className="stat-trend">All-time certificate checks</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">TOTAL ISSUANCES</div>
            <div className="stat-value" style={{ color: "#9b7bff" }}>{analyticsSummary.totalIssuances}</div>
            <div className="stat-trend">Certificates issued</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">ACTIVE INSTITUTIONS</div>
            <div className="stat-value">{analyticsSummary.activeInstitutions}</div>
            <div className="stat-trend">Performed verifications</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">AVG DAILY</div>
            <div className="stat-value">{analyticsSummary.avgVerificationsPerDay}</div>
            <div className="stat-trend">Verifications per day</div>
          </div>
        </div>

        <div className="charts-grid" style={{ marginBottom: '1.5rem', width: '100%' }}>
          <div className="chart-card">
            <div className="chart-header">
              <h3>WEEKLY VERIFICATIONS</h3>
              <div className="chart-legend">
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#4f7cff" }}></span>
                  <span>Verifications</span>
                </div>
              </div>
            </div>
            <div className="bar-chart">
              {weeklyData.map((item) => (
                <div key={item.day} className="bar-container">
                  <div 
                    className="bar" 
                    style={{ height: `${(item.count / maxCount) * 120}px` }}
                  >
                    <span className="bar-value">{item.count}</span>
                  </div>
                  <span className="bar-label">{item.day}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="chart-card">
            <div className="chart-header">
              <h3>USER STATUS</h3>
            </div>
            <div className="pie-chart-container">
              <div 
                className="pie-chart"
                style={{
                  background: `conic-gradient(
                    #4f7cff 0deg ${(counts.approved / (counts.total || 1)) * 360}deg,
                    #ffd36d ${(counts.approved / (counts.total || 1)) * 360}deg ${(counts.approved + counts.pending) / (counts.total || 1) * 360}deg,
                    #ff5b7d ${(counts.approved + counts.pending) / (counts.total || 1) * 360}deg 360deg
                  )`
                }}
              ></div>
              <div className="pie-legend">
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#4f7cff" }}></span>
                  <span>Approved ({counts.approved})</span>
                </div>
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#ffd36d" }}></span>
                  <span>Pending ({counts.pending})</span>
                </div>
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#ff5b7d" }}></span>
                  <span>Rejected ({counts.rejected})</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {topInstitutions.length > 0 && (
          <div className="table-container" style={{ width: '100%', marginBottom: '1rem' }}>
            <div className="table-header">
              <h3>TOP ACTIVE INSTITUTIONS</h3>
              <span className="table-badge">Most verifications</span>
            </div>
            <div style={{ padding: '0 1rem' }}>
              {topInstitutions.slice(0, 5).map((inst, index) => (
                <div key={inst.id} style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  padding: '0.75rem 0',
                  borderBottom: index < 4 ? '1px solid var(--border-color)' : 'none'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ 
                      fontWeight: 600, 
                      color: index === 0 ? '#f59e0b' : index === 1 ? '#6b7280' : index === 2 ? '#b45309' : '#9ca3af',
                      minWidth: '24px'
                    }}>
                      #{index + 1}
                    </span>
                    <div>
                      <div style={{ fontWeight: 500 }}>{inst.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{inst.email}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{inst.verificationCount}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>verifications</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="table-container" style={{ width: '100%', marginBottom: '0' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="activity-timeline" style={{ maxHeight: '280px', overflowY: 'auto' }}>
              <div className="table-header" style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1 }}>
                <h3>RECENT ACTIVITY</h3>
              </div>
              {activity.slice(0, 5).map((a) => (
                <div key={a.id} className="timeline-item">
                  <div className="timeline-dot" style={{ background: a.color }}></div>
                  <div className="timeline-content">
                    <div className="timeline-header">
                      <span className="timeline-title">
                        {a.action === "admin_login" ? "Admin Login" :
                         a.action === "institution_registered" ? "New Institution" :
                         a.action === "institution_approved" ? "Institution Approved" :
                         a.action === "admin_approved" ? "Admin Approved" :
                         a.action === "admin_rejected" ? "Admin Rejected" :
                         a.action === "ecol_approved" ? "ECOL Approved" :
                         a.action === "ecol_rejected" ? "ECOL Rejected" :
                         a.action === "institution_rejected" ? "Institution Rejected" :
                         "Activity"}
                      </span>
                      <span className="timeline-time">{a.time}</span>
                    </div>
                    <div className="timeline-description">{a.details}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="activity-timeline" style={{ maxHeight: '280px', overflowY: 'auto' }}>
              <div className="table-header" style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1 }}>
                <h3>PENDING APPROVALS</h3>
                <span className="table-badge">{pendingUsers.length} total</span>
              </div>
              
              {pendingUsers.slice(0, 5).map((user) => (
                <div key={user.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>{getRoleIcon(user.role)}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500 }}>{user.name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {user.email} · {getRoleLabel(user.role)}
                        {user.institutionName && ` · ${user.institutionName}`}
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {pendingUsers.length === 0 && (
                <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)' }}>
                  No pending approvals
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============== ANALYTICS TAB ==============
  function AnalyticsTab() {
    const verificationData = verificationTrends.length > 0 ? verificationTrends : [];
    const issuanceData = issuanceTrends.length > 0 ? issuanceTrends : [];
    const userGrowthData = userGrowthTrends.length > 0 ? userGrowthTrends : [];
    
    const totalVerifications = verificationData.reduce((sum, d) => sum + d.count, 0);
    const totalIssuances = issuanceData.reduce((sum, d) => sum + d.count, 0);
    const maxVerificationCount = Math.max(...verificationData.map(d => d.count), 1);
    const maxIssuanceCount = Math.max(...issuanceData.map(d => d.count), 1);

    if (loading) {
      return <div className="loading-spinner">Loading analytics...</div>;
    }

    return (
      <div className="tab-content-fixed" style={{ width: '100%', padding: '0' }}>
        <div className="stats-grid" style={{ marginBottom: '1.5rem', width: '100%' }}>
          <div className="stat-card">
            <div className="stat-title">TOTAL VERIFICATIONS</div>
            <div className="stat-value">{totalVerifications}</div>
            <div className="stat-trend">
              <span className="positive">✓ {Math.round((analyticsSummary.avgVerificationsPerDay || 0) * 7)} this week</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-title">TOTAL ISSUANCES</div>
            <div className="stat-value">{totalIssuances}</div>
            <div className="stat-trend">
              <span className="positive">📄 {Math.round((analyticsSummary.avgIssuancesPerDay || 0) * 7)} this week</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-title">VERIFICATION RATE</div>
            <div className="stat-value">
              {totalVerifications > 0 ? Math.round((analyticsSummary.validVerifications || 0) / totalVerifications * 100) : 0}%
            </div>
            <div className="stat-trend positive">Valid certificates</div>
          </div>
          <div className="stat-card">
            <div className="stat-title">ACTIVE INSTITUTIONS</div>
            <div className="stat-value">{analyticsSummary.activeInstitutions}</div>
            <div className="stat-trend">Out of {counts.byRole?.institutions || 0} total</div>
          </div>
        </div>

        <div className="charts-grid" style={{ marginBottom: '1.5rem', width: '100%' }}>
          <div className="chart-card">
            <div className="chart-header">
              <h3>VERIFICATION ACTIVITY</h3>
              <div className="chart-legend">
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#4f7cff" }}></span>
                  <span>Verifications</span>
                </div>
              </div>
            </div>
            <div className="bar-chart">
              {verificationData.map((item) => (
                <div key={item.day} className="bar-container">
                  <div 
                    className="bar" 
                    style={{ height: `${(item.count / maxVerificationCount) * 120}px` }}
                  >
                    <span className="bar-value">{item.count}</span>
                  </div>
                  <span className="bar-label">{item.day}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="chart-card">
            <div className="chart-header">
              <h3>ISSUANCE ACTIVITY</h3>
              <div className="chart-legend">
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#9b7bff" }}></span>
                  <span>Issuances</span>
                </div>
              </div>
            </div>
            <div className="bar-chart">
              {issuanceData.map((item) => (
                <div key={item.day} className="bar-container">
                  <div 
                    className="bar" 
                    style={{ height: `${(item.count / maxIssuanceCount) * 120}px` }}
                  >
                    <span className="bar-value">{item.count}</span>
                  </div>
                  <span className="bar-label">{item.day}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {userGrowthData.length > 0 && (
          <div className="chart-card" style={{ marginBottom: '1.5rem', width: '100%' }}>
            <div className="chart-header">
              <h3>USER GROWTH (Last 30 Days)</h3>
              <div className="chart-legend">
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#3dd6c6" }}></span>
                  <span>New Users</span>
                </div>
              </div>
            </div>
            <div className="bar-chart" style={{ height: '150px' }}>
              {userGrowthData.map((item, index) => {
                const maxGrowth = Math.max(...userGrowthData.map(d => d.count), 1);
                return (
                  <div key={index} className="bar-container">
                    <div 
                      className="bar" 
                      style={{ height: `${(item.count / maxGrowth) * 100}px` }}
                    >
                      <span className="bar-value">{item.count}</span>
                    </div>
                    <span className="bar-label">{item.date?.slice(5) || `Day ${index + 1}`}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="insights-grid" style={{ width: '100%' }}>
          <div className="insight-card">
            <h3>SYSTEM INSIGHTS</h3>
            <div className="insight-list">
              <div className="insight-item">
                <span className="insight-icon">📊</span>
                <div className="insight-content">
                  <span className="insight-label">Total Users</span>
                  <span className="insight-value">{counts.total}</span>
                </div>
              </div>
              <div className="insight-item">
                <span className="insight-icon">✅</span>
                <div className="insight-content">
                  <span className="insight-label">Approval Rate</span>
                  <span className="insight-value positive">{Math.round((counts.approved / (counts.total || 1)) * 100)}%</span>
                </div>
              </div>
              <div className="insight-item">
                <span className="insight-icon">🔍</span>
                <div className="insight-content">
                  <span className="insight-label">Peak Verification Day</span>
                  <span className="insight-value">{analyticsSummary.peakVerificationDay || 'N/A'}</span>
                </div>
              </div>
              <div className="insight-item">
                <span className="insight-icon">📄</span>
                <div className="insight-content">
                  <span className="insight-label">Peak Issuance Day</span>
                  <span className="insight-value">{analyticsSummary.peakIssuanceDay || 'N/A'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="insight-card">
            <h3>DISTRIBUTION</h3>
            <div className="pie-chart-container" style={{ justifyContent: 'flex-start' }}>
              <div 
                className="pie-chart" 
                style={{ 
                  width: '80px', 
                  height: '80px',
                  background: `conic-gradient(
                    #4f7cff 0deg ${(counts.approved / (counts.total || 1)) * 360}deg,
                    #ffd36d ${(counts.approved / (counts.total || 1)) * 360}deg ${(counts.approved + counts.pending) / (counts.total || 1) * 360}deg,
                    #ff5b7d ${(counts.approved + counts.pending) / (counts.total || 1) * 360}deg 360deg
                  )`
                }}
              ></div>
              <div className="pie-legend" style={{ gap: '0.5rem' }}>
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#4f7cff" }}></span>
                  <span>Approved ({counts.approved})</span>
                </div>
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#ffd36d" }}></span>
                  <span>Pending ({counts.pending})</span>
                </div>
                <div className="legend-item">
                  <span className="legend-color" style={{ background: "#ff5b7d" }}></span>
                  <span>Rejected ({counts.rejected})</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

 // ============== APPROVALS TAB ==============
function ApprovalsTab() {
  if (loading) {
    return <div className="loading-spinner">Loading pending approvals...</div>;
  }

  return (
    <div className="tab-content-fixed" style={{ width: '100%', padding: '0' }}>
      <div className="top-bar" style={{ padding: '0 0 1rem 0' }}>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          {selectedUsers.length > 0 && (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '0.3rem', borderRadius: '2rem' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem', padding: '0 0.5rem' }}>{selectedUsers.length} selected</span>
              <button className="btn btn-success btn-sm" onClick={handleBulkApprove}>Approve Selected</button>
              <button className="btn btn-danger btn-sm" onClick={handleBulkReject}>Reject Selected</button>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="stat-card"><div className="stat-title">TOTAL PENDING</div><div className="stat-value" style={{ color: "#ffd36d" }}>{pendingUsers.length}</div><div className="stat-trend">Awaiting decision</div></div>
        <div className="stat-card"><div className="stat-title">INSTITUTIONS</div><div className="stat-value" style={{ color: "#4f7cff" }}>{pendingUsers.filter(u => u.role === 'institution').length}</div><div className="stat-trend">Pending</div></div>
        <div className="stat-card"><div className="stat-title">ADMINS</div><div className="stat-value" style={{ color: "#9b7bff" }}>{pendingUsers.filter(u => u.role === 'admin').length}</div><div className="stat-trend">Pending</div></div>
        <div className="stat-card"><div className="stat-title">ECOL</div><div className="stat-value" style={{ color: "#3dd6c6" }}>{pendingUsers.filter(u => u.role === 'ecol').length}</div><div className="stat-trend">Pending</div></div>
      </div>

      <div className="table-container" style={{ maxHeight: 'calc(100vh - 380px)', overflowY: 'auto' }}>
        <table style={{ width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '20%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '20%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '10%' }} />
          </colgroup>
          <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1 }}>
            <tr>
              <th><input type="checkbox" checked={selectedUsers.length === pendingUsers.length && pendingUsers.length > 0} onChange={handleSelectAllUsers} style={{ width: '16px', height: '16px', cursor: 'pointer' }} /></th>
              <th>Role</th>
              <th>Name</th>
              <th>Email</th>
              <th>Institution</th>
              <th>Submitted</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredPendingUsers.length > 0 ? (
              filteredPendingUsers.map((user) => {
                const isCurrentAdmin = currentAdmin && currentAdmin.email === user.email && user.role === 'admin';
                return (
                  <tr key={user.id} style={{ background: selectedUsers.includes(user.id) ? 'rgba(79,124,255,0.05)' : isCurrentAdmin ? 'rgba(61,214,198,0.1)' : 'transparent', borderLeft: isCurrentAdmin ? '3px solid var(--cyan)' : 'none' }}>
                    <td><input type="checkbox" checked={selectedUsers.includes(user.id)} onChange={() => handleSelectUser(user.id)} style={{ width: '16px', height: '16px', cursor: 'pointer' }} disabled={isCurrentAdmin} /></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <span style={{ fontSize: '1.2rem' }}>{getRoleIcon(user.role)}</span>
                        <span style={{ fontSize: '0.75rem', background: user.role === 'admin' ? 'rgba(155,123,255,0.2)' : user.role === 'ecol' ? 'rgba(61,214,198,0.2)' : 'rgba(79,124,255,0.2)', color: user.role === 'admin' ? '#9b7bff' : user.role === 'ecol' ? '#3dd6c6' : '#4f7cff', padding: '0.2rem 0.4rem', borderRadius: '4px', fontWeight: 600 }}>
                          {user.role === 'admin' ? 'ADMIN' : user.role === 'ecol' ? 'ECOL' : 'INST'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>
                        {user.name}
                        {isCurrentAdmin && (
                          <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', background: 'var(--cyan)', color: '#000', padding: '0.2rem 0.5rem', borderRadius: '12px', fontWeight: 600 }}>YOU</span>
                        )}
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>{user.institutionName || user.institution_name || '—'}</td>
                    <td>{user.createdAt}</td>
                    <td><span className="status-badge pending">Pending</span></td>
                    <td>
                      {!isCurrentAdmin ? (
                        <div style={{ display: 'flex', gap: '0.3rem' }}>
                          <button className="btn btn-success btn-sm" onClick={() => approveUser(user.id, user.role)} style={{ padding: '0.2rem 0.6rem', fontSize: '0.7rem' }}>✓</button>
                          <button className="btn btn-danger btn-sm" onClick={() => rejectUser(user.id, user.role)} style={{ padding: '0.2rem 0.6rem', fontSize: '0.7rem' }}>✗</button>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>Cannot approve self</span>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: '3rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontSize: '3rem', opacity: 0.5 }}>✅</span>
                    <h3 style={{ color: 'var(--text-primary)' }}>No Pending Approvals</h3>
                    <p style={{ color: 'var(--text-muted)' }}>All registration requests have been processed</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pendingUsers.length > 0 && (
        <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '1rem', color: 'var(--text-muted)' }}>
            <span>Total pending: <strong style={{ color: 'var(--text-primary)' }}>{pendingUsers.length}</strong></span>
            <span>{selectedUsers.length} selected</span>
          </div>
        </div>
      )}
    </div>
  );
}
  // ============== INSTITUTIONS TAB ==============
  function InstitutionsTab() {
    if (loading) return <div className="loading-spinner">Loading institutions...</div>;

    return (
      <div className="tab-content-fixed" style={{ width: '100%', padding: '0' }}>
        <div className="top-bar" style={{ padding: '0 0 1rem 0', width: '100%' }}>
          <div className="search-wrapper" style={{ width: '300px' }}><span className="search-icon">🔍</span><input type="text" placeholder="Search institutions..." value={query} onChange={(e) => setQuery(e.target.value)} className="search-input" /></div>
        </div>
        <div className="stats-grid" style={{ marginBottom: '1rem', width: '100%' }}>
          <div className="stat-card"><div className="stat-title">TOTAL</div><div className="stat-value">{institutions.length}</div></div>
          <div className="stat-card"><div className="stat-title">APPROVED</div><div className="stat-value" style={{ color: "#3dd6c6" }}>{institutions.filter(i => i.status === 'approved').length}</div></div>
          <div className="stat-card"><div className="stat-title">PENDING</div><div className="stat-value" style={{ color: "#ffd36d" }}>{pendingUsers.filter(u => u.role === 'institution').length}</div></div>
          <div className="stat-card"><div className="stat-title">REJECTED</div><div className="stat-value" style={{ color: "#ff5b7d" }}>{institutions.filter(i => i.status === 'rejected').length}</div></div>
        </div>
        <div className="table-container" style={{ width: '100%', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto', overflowX: 'hidden', marginBottom: '0' }}>
          <table style={{ width: '100%', tableLayout: 'fixed' }}>
            <colgroup><col style={{ width: '25%' }} /><col style={{ width: '15%' }} /><col style={{ width: '20%' }} /><col style={{ width: '15%' }} /><col style={{ width: '25%' }} /></colgroup>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1 }}><tr><th>Institution</th><th>REG. NO.</th><th>Contact</th><th>Status</th><th>Registered</th></tr></thead>
            <tbody>
              {filteredInstitutions.map((inst) => (
                <tr key={inst.id}>
                  <td><div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inst.name}</div><div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inst.email}</div></td>
                  <td><span style={{ fontFamily: 'monospace', background: 'rgba(255,255,255,0.05)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>{inst.registrationNumber}</span></td>
                  <td><div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inst.contactPerson}</div><div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inst.contactPhone}</div></td>
                  <td><span className={`status-badge ${inst.status}`}>{statusLabel(inst.status)}</span></td>
                  <td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inst.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ============== ADMINS TAB ==============
  function AdminsTab() {
    if (loading) return <div className="loading-spinner">Loading admins...</div>;

    return (
      <div className="tab-content-fixed" style={{ width: '100%', padding: '0' }}>
        <div className="top-bar" style={{ padding: '0 0 1rem 0', width: '100%' }}>
          <div className="search-wrapper" style={{ width: '300px' }}><span className="search-icon">🔍</span><input type="text" placeholder="Search admins..." value={query} onChange={(e) => setQuery(e.target.value)} className="search-input" /></div>
        </div>
        <div className="stats-grid" style={{ marginBottom: '1rem', width: '100%' }}>
          <div className="stat-card"><div className="stat-title">TOTAL ADMINS</div><div className="stat-value">{admins.length}</div></div>
          <div className="stat-card"><div className="stat-title">ACTIVE</div><div className="stat-value" style={{ color: "#3dd6c6" }}>{admins.filter(a => a.status === 'approved').length}</div></div>
          <div className="stat-card"><div className="stat-title">PENDING</div><div className="stat-value" style={{ color: "#ffd36d" }}>{pendingUsers.filter(u => u.role === 'admin').length}</div></div>
          <div className="stat-card"><div className="stat-title">REJECTED</div><div className="stat-value" style={{ color: "#ff5b7d" }}>{admins.filter(a => a.status === 'rejected').length}</div></div>
        </div>
        <div className="table-container" style={{ width: '100%', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto', overflowX: 'hidden', marginBottom: '0' }}>
          <table style={{ width: '100%', tableLayout: 'fixed' }}>
            <colgroup><col style={{ width: '5%' }} /><col style={{ width: '20%' }} /><col style={{ width: '25%' }} /><col style={{ width: '20%' }} /><col style={{ width: '15%' }} /><col style={{ width: '15%' }} /></colgroup>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1 }}><tr><th>#</th><th>Name</th><th>Email</th><th>Institution</th><th>Status</th><th>Registered</th></tr></thead>
            <tbody>
              {filteredAdmins.map((admin, index) => {
                const isCurrentAdmin = currentAdmin && currentAdmin.email === admin.email;
                return (
                  <tr key={admin.id} style={{ background: isCurrentAdmin ? 'rgba(61,214,198,0.1)' : 'transparent', borderLeft: isCurrentAdmin ? '3px solid var(--cyan)' : 'none', fontWeight: isCurrentAdmin ? '600' : 'normal' }}>
                    <td>{index + 1}</td>
                    <td><div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><span>{admin.name}</span>{isCurrentAdmin && (<span style={{ fontSize: '0.7rem', background: 'var(--cyan)', color: '#000', padding: '0.2rem 0.5rem', borderRadius: '12px', fontWeight: 600 }}>YOU</span>)}</div></td>
                    <td>{admin.email}</td>
                    <td>{admin.institutionName || 'System'}</td>
                    <td><span className={`status-badge ${admin.status}`}>{statusLabel(admin.status)}</span></td>
                    <td>{admin.createdAt}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ============== ECOL USERS TAB ==============
  function EcolUsersTab() {
    if (loading) return <div className="loading-spinner">Loading ECOL users...</div>;

    return (
      <div className="tab-content-fixed" style={{ width: '100%', padding: '0' }}>
        <div className="top-bar" style={{ padding: '0 0 1rem 0', width: '100%' }}>
          <div className="search-wrapper" style={{ width: '300px' }}><span className="search-icon">🔍</span><input type="text" placeholder="Search ECOL members..." value={query} onChange={(e) => setQuery(e.target.value)} className="search-input" /></div>
        </div>
        <div className="stats-grid" style={{ marginBottom: '1rem', width: '100%' }}>
          <div className="stat-card"><div className="stat-title">TOTAL ECOL</div><div className="stat-value">{ecolUsers.length}</div></div>
          <div className="stat-card"><div className="stat-title">ACTIVE</div><div className="stat-value" style={{ color: "#3dd6c6" }}>{ecolUsers.filter(u => u.status === 'approved').length}</div></div>
          <div className="stat-card"><div className="stat-title">PENDING</div><div className="stat-value" style={{ color: "#ffd36d" }}>{pendingUsers.filter(u => u.role === 'ecol').length}</div></div>
          <div className="stat-card"><div className="stat-title">REJECTED</div><div className="stat-value" style={{ color: "#ff5b7d" }}>{ecolUsers.filter(u => u.status === 'rejected').length}</div></div>
        </div>
        <div className="table-container" style={{ width: '100%', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto', overflowX: 'hidden', marginBottom: '0' }}>
          <table style={{ width: '100%', tableLayout: 'fixed' }}>
            <colgroup><col style={{ width: '5%' }} /><col style={{ width: '20%' }} /><col style={{ width: '25%' }} /><col style={{ width: '20%' }} /><col style={{ width: '15%' }} /><col style={{ width: '15%' }} /></colgroup>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1 }}><tr><th>#</th><th>Name</th><th>Email</th><th>Institution</th><th>Status</th><th>Registered</th></tr></thead>
            <tbody>
              {filteredEcol.map((user, index) => (
                <tr key={user.id}>
                  <td>{index + 1}</td>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>{user.institutionName || 'ECOL Council'}</td>
                  <td><span className={`status-badge ${user.status}`}>{statusLabel(user.status)}</span></td>
                  <td>{user.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ============== ACTIVITY TAB ==============
  function ActivityTab() {
    if (loading) return <div className="loading-spinner">Loading activity log...</div>;

    return (
      <div className="tab-content-fixed" style={{ width: '100%', padding: '0' }}>
        <div className="top-bar" style={{ padding: '0 0 1rem 0', width: '100%' }}>
          <span className="live-badge" style={{ fontSize: '0.8rem', padding: '0.3rem 1rem', background: 'rgba(255,91,125,0.1)', borderRadius: '2rem' }}>🔴 Live</span>
        </div>
        <div className="stats-grid" style={{ marginBottom: '1rem', width: '100%' }}>
          <div className="stat-card"><div className="stat-title">TOTAL EVENTS</div><div className="stat-value">{activity.length}</div></div>
          <div className="stat-card"><div className="stat-title">APPROVALS</div><div className="stat-value" style={{ color: "#3dd6c6" }}>{activity.filter(a => a.action.includes('approved')).length}</div></div>
          <div className="stat-card"><div className="stat-title">REJECTIONS</div><div className="stat-value" style={{ color: "#ff5b7d" }}>{activity.filter(a => a.action.includes('rejected')).length}</div></div>
          <div className="stat-card"><div className="stat-title">REGISTRATIONS</div><div className="stat-value" style={{ color: "#ffd36d" }}>{activity.filter(a => a.action.includes('registered')).length}</div></div>
        </div>
        <div className="table-container" style={{ width: '100%', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto', overflowX: 'hidden', marginBottom: '0' }}>
          <table style={{ width: '100%', tableLayout: 'fixed' }}>
            <colgroup><col style={{ width: '15%' }} /><col style={{ width: '20%' }} /><col style={{ width: '15%' }} /><col style={{ width: '30%' }} /><col style={{ width: '20%' }} /></colgroup>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 1 }}><tr><th>Type</th><th>Action</th><th>Time</th><th>Details</th><th>Status</th></tr></thead>
            <tbody>
              {activity.map((a) => {
                let actionType = "Activity";
                if (a.action.includes('admin_login')) actionType = "Admin Login";
                else if (a.action.includes('institution_registered')) actionType = "New Institution";
                else if (a.action.includes('institution_approved')) actionType = "Institution Approved";
                else if (a.action.includes('institution_rejected')) actionType = "Institution Rejected";
                else if (a.action.includes('admin_approved')) actionType = "Admin Approved";
                else if (a.action.includes('admin_rejected')) actionType = "Admin Rejected";
                else if (a.action.includes('ecol_approved')) actionType = "ECOL Approved";
                else if (a.action.includes('ecol_rejected')) actionType = "ECOL Rejected";
                return (
                  <tr key={a.id}>
                    <td><div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><div style={{ width: '8px', height: '8px', borderRadius: '50%', background: a.color }}></div><span style={{ fontWeight: 500 }}>{actionType}</span></div></td>
                    <td><span style={{ fontFamily: 'monospace', background: 'rgba(255,255,255,0.05)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>{a.action}</span></td>
                    <td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.time}</td>
                    <td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.details}</td>
                    <td><span className={`status-badge ${a.action.includes('approved') ? "approved" : a.action.includes('rejected') ? "rejected" : a.action.includes('registered') ? "pending" : "approved"}`}>{a.action.includes('approved') ? "Success" : a.action.includes('rejected') ? "Failed" : a.action.includes('registered') ? "New" : "System"}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">👨‍💼</div>
          <div className="sidebar-brand-text">
            <h3>Admin Portal</h3>
            <p>System Administration</p>
          </div>
        </div>
        
        <nav className="sidebar-nav">
          <button className={`sidebar-nav-item ${activeTab === "overview" ? "active" : ""}`} onClick={() => setActiveTab("overview")}>
            <span className="sidebar-nav-icon">📊</span>
            <span>Overview</span>
          </button>
          <button className={`sidebar-nav-item ${activeTab === "approvals" ? "active" : ""}`} onClick={() => setActiveTab("approvals")}>
            <span className="sidebar-nav-icon">✅</span>
            <span>Approvals</span>
            {pendingUsers.length > 0 && (<span className="sidebar-nav-badge">{pendingUsers.length}</span>)}
          </button>
          <button className={`sidebar-nav-item ${activeTab === "institutions" ? "active" : ""}`} onClick={() => setActiveTab("institutions")}>
            <span className="sidebar-nav-icon">🏛️</span>
            <span>Institutions</span>
          </button>
          <button className={`sidebar-nav-item ${activeTab === "admins" ? "active" : ""}`} onClick={() => setActiveTab("admins")}>
            <span className="sidebar-nav-icon">👥</span>
            <span>Administrators</span>
          </button>
          <button className={`sidebar-nav-item ${activeTab === "ecol" ? "active" : ""}`} onClick={() => setActiveTab("ecol")}>
            <span className="sidebar-nav-icon">📋</span>
            <span>ECOL Members</span>
          </button>
          <button className={`sidebar-nav-item ${activeTab === "activity" ? "active" : ""}`} onClick={() => setActiveTab("activity")}>
            <span className="sidebar-nav-icon">📝</span>
            <span>Activity Log</span>
          </button>
          <button className={`sidebar-nav-item ${activeTab === "analytics" ? "active" : ""}`} onClick={() => setActiveTab("analytics")}>
            <span className="sidebar-nav-icon">📊</span>
            <span>Analytics</span>
          </button>
        </nav>
        
        <div className="sidebar-footer">
          <div className="admin-name-footer">
            {currentAdmin ? currentAdmin.name : 'Motlatsi Mahlomola'}
          </div>
          <Link to="/" className="sign-out">
            <span className="sidebar-nav-icon">🚪</span>
            <span>Sign out</span>
          </Link>
        </div>
      </aside>

      <main className="main-content">
        <div className="top-bar" style={{ width: '100%' }}>
          <div className="page-title">
            <h1>{activeTab === "overview" ? "Overview" : activeTab === "approvals" ? "Approvals" : activeTab === "institutions" ? "Institutions" : activeTab === "admins" ? "Administrators" : activeTab === "ecol" ? "ECOL Members" : activeTab === "activity" ? "Activity Log" : "Analytics"}</h1>
            {/* Removed all descriptive text */}
          </div>
          <div className="header-right">
            <span className="date">{formattedDate}</span>
          </div>
        </div>

        {activeTab === "overview" && <OverviewTab />}
        {activeTab === "approvals" && <ApprovalsTab />}
        {activeTab === "institutions" && <InstitutionsTab />}
        {activeTab === "admins" && <AdminsTab />}
        {activeTab === "ecol" && <EcolUsersTab />}
        {activeTab === "activity" && <ActivityTab />}
        {activeTab === "analytics" && <AnalyticsTab />}
      </main>
    </div>
  );
}