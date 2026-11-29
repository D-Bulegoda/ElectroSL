import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession } from '../../services/authService';

export default function ElectricianDashboard() {
  const session = getAuthSession();
  const userId = session?.user?.userId;

  const [statusInfo, setStatusInfo] = useState(null);
  const [openJobsCount, setOpenJobsCount] = useState(0);
  const [myJobs, setMyJobs] = useState([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      if (!userId) {
        setLoading(false);
        return;
      }

      try {
        const [statusRes, jobsRes, walletRes] = await Promise.all([
          fetchWithAuth(`/electrician/${userId}/status`).catch(() => null),
          fetchWithAuth('/job/my-jobs').catch(() => []),
          fetchWithAuth(`/ElectricianProfile/${userId}/wallet`).catch(() => null),
        ]);

        setStatusInfo(statusRes);
        setMyJobs(Array.isArray(jobsRes) ? jobsRes : []);
        setWalletBalance(Number(walletRes?.currentWalletBalance || 0));

        if (statusRes?.isApproved && statusRes?.verificationStatus === 'Approved') {
          const openRes = await fetchWithAuth('/job/open').catch(() => []);
          setOpenJobsCount(Array.isArray(openRes) ? openRes.length : 0);
        } else {
          setOpenJobsCount(0);
        }
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [userId]);

  const activeJobsCount = myJobs.filter((j) =>
    ['assigned', 'accepted', 'inprogress', 'in progress'].includes(String(j.status || '').toLowerCase())
  ).length;
  const completedJobsCount = myJobs.filter(
    (j) => String(j.status || '').toLowerCase() === 'completed'
  ).length;

  const displayName = statusInfo?.name || session?.user?.name || 'Electrician';
  const verificationStatus = statusInfo?.verificationStatus || 'Pending';

  return (
    <div className="electrician-layout">
      {/* Sidebar */}
      <aside className="electrician-sidebar">
        <h2 className="sidebar-logo">Electro<span>SL</span></h2>
        <p className="sidebar-label">MAIN MENU</p>

        <nav className="sidebar-nav">
          <NavLink to="/electrician/dashboard" className="nav-item">
            🏠 Dashboard
          </NavLink>
          <NavLink to="/electrician/jobs" className="nav-item">
            📋 Job Requests
          </NavLink>
          <NavLink to="/electrician/active-jobs" className="nav-item">
            🔧 Active Jobs
          </NavLink>
          <NavLink to="/electrician/equipment" className="nav-item">
            🧰 Equipment List
          </NavLink>
          <NavLink to="/electrician/availability" className="nav-item">
            🟢 My Availability
          </NavLink>
          <NavLink to="/electrician/portfolio" className="nav-item">
            🖼️ My Portfolio
          </NavLink>
          <NavLink to="/electrician/wallet" className="nav-item">
            💰 Wallet &amp; Earnings
          </NavLink>
          <NavLink to="/profile" className="nav-item">
            👤 My Profile &amp; Status
          </NavLink>
        </nav>

        <div className="sidebar-bottom">
          <p>ElectroSL Electrician Portal</p>
          <span>Version 1.0</span>
        </div>
      </aside>

      {/* Main Dashboard */}
      <main className="electrician-main">
        <header className="dashboard-header">
          <div>
            <h1>Dashboard</h1>
            <p>Welcome back, {displayName}! Here&apos;s your work overview.</p>
          </div>

          <div className="electrician-profile">
            <div className="profile-avatar">{displayName[0]?.toUpperCase() || 'E'}</div>
            <div>
              <strong>{displayName}</strong>
              <small>
                {verificationStatus === 'Approved'
                  ? statusInfo?.isOnline
                    ? '🟢 Online • Approved'
                    : '⚪ Offline • Approved'
                  : `Accreditation: ${verificationStatus}`}
              </small>
            </div>
          </div>
        </header>

        {!loading && statusInfo && verificationStatus !== 'Approved' && (
          <div
            style={{
              padding: '0.9rem 1.1rem',
              marginBottom: '1rem',
              borderRadius: '8px',
              backgroundColor: verificationStatus === 'Rejected' || verificationStatus === 'Revoked' ? '#fef2f2' : '#fffbeb',
              border: `1px solid ${verificationStatus === 'Rejected' || verificationStatus === 'Revoked' ? '#fecaca' : '#fde68a'}`,
              color: verificationStatus === 'Rejected' || verificationStatus === 'Revoked' ? '#991b1b' : '#92400e',
            }}
          >
            <strong>Accreditation Status: {verificationStatus}</strong>
            <div style={{ marginTop: '0.3rem', fontSize: '0.9rem' }}>
              {verificationStatus === 'Pending'
                ? 'Your application is awaiting Admin verification of your NIC, NVQ Level 4 certificate, and 2D Simulator score before you can accept jobs.'
                : statusInfo.rejectionReason || 'Your accreditation requires attention before you can go online.'}
            </div>
            <div style={{ marginTop: '0.5rem' }}>
              <Link to="/profile" style={{ fontWeight: 600, color: 'inherit' }}>
                Review Status &amp; Documents →
              </Link>
            </div>
          </div>
        )}

        {!loading && statusInfo?.technicalSkillRating && (
          <div
            style={{
              padding: '0.75rem 1rem',
              marginBottom: '1rem',
              borderRadius: '8px',
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              fontSize: '0.9rem',
            }}
          >
            <strong>Admin Technical Skill Assessment:</strong>{' '}
            <span style={{ color: '#f59e0b' }}>
              {'★'.repeat(statusInfo.technicalSkillRating)}{'☆'.repeat(5 - statusInfo.technicalSkillRating)}
            </span>{' '}
            (Level {statusInfo.technicalSkillRating}/5)
          </div>
        )}

        {/* Statistics */}
        <section className="dashboard-stats">
          <div className="stat-card">
            <h3>{loading ? '...' : openJobsCount}</h3>
            <p>New Job Requests</p>
          </div>

          <div className="stat-card">
            <h3>{loading ? '...' : activeJobsCount}</h3>
            <p>Active Jobs</p>
          </div>

          <div className="stat-card">
            <h3>{loading ? '...' : completedJobsCount}</h3>
            <p>Completed Jobs</p>
          </div>

          <div className="stat-card">
            <h3>Rs. {walletBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
            <p>Wallet Balance</p>
          </div>
        </section>

        {/* Quick Actions */}
        <section className="dashboard-section">
          <h2>Quick Actions</h2>
          <div className="quick-actions">
            <NavLink to="/electrician/jobs">View Job Requests</NavLink>
            <NavLink to="/electrician/availability">Manage Availability</NavLink>
            <NavLink to="/electrician/wallet">View My Earnings</NavLink>
          </div>
        </section>

        {/* Recent Activity */}
        <section className="dashboard-section recent-activity">
          <h2>Recent Activity</h2>

          {myJobs.length === 0 ? (
            <div className="empty-activity">
              <span>📭</span>
              <p>No recent activity yet.</p>
              <small>Your job updates will appear here.</small>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {myJobs.slice(0, 5).map((job) => (
                <Link
                  key={job.jobId}
                  to="/electrician/active-jobs"
                  state={{ jobId: job.jobId }}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.8rem 1rem',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    textDecoration: 'none',
                    color: '#0f172a',
                    backgroundColor: '#fff',
                  }}
                >
                  <div>
                    <strong>#{job.jobId} • {job.jobType}</strong>
                    <div style={{ fontSize: '0.84rem', color: '#64748b' }}>{job.description}</div>
                  </div>
                  <span style={{ fontWeight: 700, fontSize: '0.82rem', color: '#2563eb' }}>{job.status}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
