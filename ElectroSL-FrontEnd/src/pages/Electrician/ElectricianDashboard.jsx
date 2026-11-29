import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalStarRating, PortalStatusPill } from '../../components/portal/PortalPageHeader';
import {
  BellAlertIcon,
  BriefcaseIcon,
  CpuIcon,
  KeyIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  WalletIcon,
} from '../../components/portal/PortalIcons';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession, syncElectricianBrowserLocation } from '../../services/authService';
import { formatDateTime } from '../../utils/formattingHelpers';

export default function ElectricianDashboard() {
  const session = getAuthSession();
  const userId = session?.user?.userId;

  const [statusInfo, setStatusInfo] = useState(null);
  const [openJobsCount, setOpenJobsCount] = useState(0);
  const [myJobs, setMyJobs] = useState([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [outstandingDebt, setOutstandingDebt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [toggleNotice, setToggleNotice] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [statusRes, jobsRes, walletRes] = await Promise.all([
        fetchWithAuth(`/electrician/${userId}/status`).catch(() => null),
        fetchWithAuth('/job/my-jobs').catch(() => []),
        fetchWithAuth(`/ElectricianProfile/${userId}/wallet`).catch(() => null),
      ]);

      setStatusInfo(statusRes);
      setMyJobs(Array.isArray(jobsRes) ? jobsRes : []);
      setWalletBalance(Number(walletRes?.currentWalletBalance || 0));
      setOutstandingDebt(Number(walletRes?.outstandingCommissionDebt || 0));

      if (statusRes?.isApproved && statusRes?.verificationStatus === 'Approved') {
        const openRes = await fetchWithAuth('/job/open').catch(() => []);
        setOpenJobsCount(Array.isArray(openRes) ? openRes.length : 0);
      } else {
        setOpenJobsCount(0);
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadDashboard();
    });
    return () => { active = false; };
  }, [loadDashboard]);

  const handleToggleAvailability = async () => {
    if (!userId || !statusInfo) return;
    setToggling(true);
    setToggleNotice('');
    try {
      const nextOnline = !statusInfo.isOnline;
      const res = await fetchWithAuth(`/electrician/${userId}/toggle-status`, {
        method: 'POST',
        body: JSON.stringify(nextOnline),
      });
      setStatusInfo((prev) => (prev ? { ...prev, isOnline: Boolean(res.isOnline) } : prev));
      if (res.isOnline) {
        await syncElectricianBrowserLocation(userId);
      }
      window.dispatchEvent(new Event('electrosl-electrician-status-change'));
      setToggleNotice(
        res.message || (res.isOnline ? 'Availability switched to Online.' : 'Availability switched to Offline.')
      );
    } catch (err) {
      setToggleNotice(err.message || 'Unable to change availability status.');
    } finally {
      setToggling(false);
    }
  };

  const activeJobs = myJobs.filter((j) =>
    ['assigned', 'accepted', 'inprogress', 'in progress'].includes(String(j.status || '').toLowerCase())
  );
  const completedJobsCount = myJobs.filter(
    (j) => String(j.status || '').toLowerCase() === 'completed'
  ).length;
  const activeJobSpotlight = activeJobs[0] || null;

  const displayName = statusInfo?.name || session?.user?.name || 'Electrician';
  const verificationStatus = statusInfo?.verificationStatus || 'Pending';
  const isApproved = verificationStatus === 'Approved' && Boolean(statusInfo?.isApproved);
  const isOnline = Boolean(statusInfo?.isOnline);
  const skillRating = statusInfo?.technicalSkillRating;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Page Title & Quick Actions */}
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="portal-page-title">Technician Dashboard</h1>
          <p className="portal-page-subtitle">
            Welcome, {displayName}. Manage your live availability, job alerts, arrival PIN verification, and wallet.
          </p>
        </div>

        <div className="portal-header-actions">
          <Link to="/electrician/alerts" className="portal-btn portal-btn-primary">
            <BellAlertIcon size={15} color="#FFFFFF" />
            <span>Job Alerts ({openJobsCount})</span>
          </Link>
          <Link to="/electrician/active-job" className="portal-btn portal-btn-secondary">
            <BriefcaseIcon size={15} color="#060b14" />
            <span>Active Job Execution</span>
          </Link>
        </div>
      </div>

      {/* Verification & Availability Banner */}
      <div className={`portal-banner ${isApproved ? '' : 'portal-banner-alert'}`}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
          {isApproved ? (
            <ShieldCheckIcon size={20} color="#0A192F" />
          ) : (
            <ShieldAlertIcon size={20} color="#000000" />
          )}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.92rem', color: '#000000' }}>
                Verification &amp; Dispatch Standing
              </strong>
              <PortalStatusPill status={verificationStatus} />
              {isApproved && <PortalStatusPill status={isOnline ? 'Online' : 'Offline'} />}
            </div>
            <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.8125rem', color: '#0b2545' }}>
              {isApproved
                ? isOnline
                  ? 'You are Online and visible for customer job alerts within your dispatch range.'
                  : 'You are currently Offline. Toggle Online to begin receiving nearby service alerts.'
                : verificationStatus === 'Pending'
                ? 'Your NIC, NVQ Level 4 certificate, and Skill Simulator score are awaiting Admin verification.'
                : statusInfo?.rejectionReason || 'Your verification status requires update before accepting dispatches.'}
            </p>
            {!isApproved && (
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
                <Link to="/profile" className="portal-btn portal-btn-secondary portal-btn-sm">
                  Review Status &amp; Documents
                </Link>
                <Link to="/electrician/simulator" className="portal-btn portal-btn-primary portal-btn-sm">
                  Open Skill Simulator
                </Link>
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          {isApproved && (
            <button
              type="button"
              onClick={handleToggleAvailability}
              disabled={toggling || loading}
              className={`portal-btn ${isOnline ? 'portal-btn-secondary' : 'portal-btn-primary'}`}
            >
              {toggling ? 'Updating...' : isOnline ? 'Switch to Offline' : 'Go Online Now'}
            </button>
          )}
          <Link to="/electrician/availability" className="portal-btn portal-btn-secondary portal-btn-sm">
            GPS Settings
          </Link>
        </div>
      </div>

      {toggleNotice && (
        <div className="portal-banner">
          <span>{toggleNotice}</span>
        </div>
      )}

      {/* 5 KPI Summary Cards */}
      <div className="portal-kpi-grid" style={{ marginBottom: 0 }}>
        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Wallet Balance (LKR)</div>
          <div className="portal-kpi-value">
            {loading
              ? '...'
              : walletBalance < 0
              ? `- LKR ${Math.abs(walletBalance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : `LKR ${walletBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
          <div className="portal-kpi-sub">
            {outstandingDebt > 0 ? (
              <span style={{ display: 'block', marginBottom: '2px', fontWeight: 700 }}>
                Debt Due: LKR {outstandingDebt.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            ) : null}
            <Link to="/electrician/wallet" style={{ color: '#0A192F', fontWeight: 700, textDecoration: 'none' }}>
              View Ledger &amp; Payouts →
            </Link>
          </div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Available Jobs</div>
          <div className="portal-kpi-value">{loading ? '...' : openJobsCount}</div>
          <div className="portal-kpi-sub">Open requests nearby</div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Active Job</div>
          <div className="portal-kpi-value">{loading ? '...' : activeJobs.length}</div>
          <div className="portal-kpi-sub">Assigned or in progress</div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Completed Jobs</div>
          <div className="portal-kpi-value">{loading ? '...' : completedJobsCount}</div>
          <div className="portal-kpi-sub">Total finished dispatches</div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Technical Skill Rating</div>
          <div className="portal-kpi-value" style={{ fontSize: '1.25rem' }}>
            {skillRating ? `${skillRating} / 5` : 'Pending'}
          </div>
          <div className="portal-kpi-sub">
            {skillRating ? <PortalStarRating rating={skillRating} /> : 'Assessed on admin approval'}
          </div>
        </div>
      </div>

      {/* Current Active Job Card */}
      {activeJobSpotlight && (
        <section className="portal-pin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#0A192F' }}>
                  Current Active Job • #{activeJobSpotlight.jobId}
                </span>
                <PortalStatusPill status={activeJobSpotlight.status} />
              </div>
              <h2 style={{ margin: '0.35rem 0 0 0', fontSize: '1.05rem', fontWeight: 700, color: '#000000' }}>
                {activeJobSpotlight.jobType} — {activeJobSpotlight.customerName || `Customer #${activeJobSpotlight.customerId}`}
              </h2>
              <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.82rem', color: '#0b2545' }}>
                {activeJobSpotlight.description}
              </p>
              <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.78rem', color: '#060b14' }}>
                Address: {activeJobSpotlight.customerAddress || 'Check GPS location on Active Job view'}
                {activeJobSpotlight.customerPhone ? ` • Customer Phone: ${activeJobSpotlight.customerPhone}` : ''}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {['assigned', 'accepted'].includes(String(activeJobSpotlight.status || '').toLowerCase()) && (
                <Link
                  to={`/electrician/active-job?jobId=${activeJobSpotlight.jobId}`}
                  className="portal-btn portal-btn-primary"
                >
                  <KeyIcon size={15} color="#FFFFFF" />
                  <span>Confirm Arrival &amp; Enter PIN</span>
                </Link>
              )}
              <Link
                to={`/electrician/active-job?jobId=${activeJobSpotlight.jobId}`}
                className="portal-btn portal-btn-secondary"
              >
                Open Active Job Execution
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Quick Portal Utilities Row */}
      <section className="portal-card" style={{ padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <strong style={{ fontSize: '0.85rem', color: '#000000' }}>Technician Tools</strong>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/electrician/equipment" className="portal-btn portal-btn-secondary portal-btn-sm">
              Equipment &amp; Materials Log
            </Link>
            <Link to="/electrician/wallet" className="portal-btn portal-btn-secondary portal-btn-sm">
              <WalletIcon size={14} color="#060b14" />
              <span>Wallet &amp; Settlement</span>
            </Link>
            <Link to="/electrician/portfolio" className="portal-btn portal-btn-secondary portal-btn-sm">
              Digital Portfolio
            </Link>
            <Link to="/electrician/simulator" className="portal-btn portal-btn-secondary portal-btn-sm">
              <CpuIcon size={14} color="#060b14" />
              <span>Skill Simulator</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Recent Job History Table */}
      <section className="portal-card">
        <div className="portal-card-header">
          <div>
            <h2 className="portal-card-title">Recent Job History</h2>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.78rem', color: '#0b2545' }}>
              Select any assignment to continue arrival PIN entry, materials logging, or completion.
            </p>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="portal-btn portal-btn-secondary portal-btn-sm"
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#0b2545' }}>Loading recent assignments...</div>
        ) : myJobs.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#0b2545' }}>
            No assignments yet. Switch Online and inspect Job Alerts to accept a service request.
          </div>
        ) : (
          <div className="portal-table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Customer</th>
                  <th>Service</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {myJobs.map((job) => (
                  <tr key={job.jobId}>
                    <td><strong style={{ color: '#000000' }}>#{job.jobId}</strong></td>
                    <td>{job.customerName || `Customer #${job.customerId}`}</td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#000000' }}>{job.jobType}</div>
                      <div style={{ fontSize: '0.75rem', color: '#0b2545', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {job.description}
                      </div>
                    </td>
                    <td><PortalStatusPill status={job.status} /></td>
                    <td style={{ whiteSpace: 'nowrap', color: '#0b2545' }}>
                      {job.createdAt ? formatDateTime(job.createdAt) : 'N/A'}
                    </td>
                    <td>
                      <Link
                        to={`/electrician/active-job?jobId=${job.jobId}`}
                        className="portal-btn portal-btn-secondary portal-btn-sm"
                      >
                        Open Job
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
