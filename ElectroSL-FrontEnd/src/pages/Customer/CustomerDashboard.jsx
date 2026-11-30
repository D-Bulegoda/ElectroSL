import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession } from '../../services/authService';
import StartPinCard from '../../components/portal/StartPinCard';
import { PortalStatusPill } from '../../components/portal/PortalPageHeader';
import { AlertTriangleIcon, PlusCircleIcon } from '../../components/portal/PortalIcons';
import { formatDateTime } from '../../utils/formattingHelpers';

export default function CustomerDashboard() {
  const navigate = useNavigate();
  const session = getAuthSession();
  const customerId = session?.user?.userId;

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadJobs = useCallback(async () => {
    if (!customerId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await fetchWithAuth(`/customer/${customerId}/jobs`);
      setJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      try {
        const fallback = await fetchWithAuth('/job/my-jobs');
        setJobs(Array.isArray(fallback) ? fallback : []);
      } catch {
        setError(err.message || 'Unable to load your service requests.');
      }
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadJobs();
    });
    return () => { active = false; };
  }, [loadJobs]);

  const activeCount = jobs.filter((j) =>
    ['assigned', 'accepted', 'inprogress', 'in progress'].includes(String(j.status || '').toLowerCase())
  ).length;
  const pendingCount = jobs.filter((j) =>
    ['pending', 'open'].includes(String(j.status || '').toLowerCase())
  ).length;
  const completedCount = jobs.filter((j) =>
    String(j.status || '').toLowerCase() === 'completed'
  ).length;
  const totalSpend = jobs.reduce((sum, j) => sum + Number(j.totalPaid || 0), 0);

  const spotlightJob =
    jobs.find((j) =>
      ['pending', 'open', 'assigned', 'accepted', 'inprogress', 'in progress'].includes(
        String(j.status || '').toLowerCase()
      )
    ) || jobs[0] || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header Row */}
      <div className="portal-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="portal-page-title">Service Dashboard</h1>
          <p className="portal-page-subtitle">
            Request accredited Sri Lankan electricians, track arrivals, and verify work start PINs.
          </p>
        </div>

        <div className="portal-header-actions">
          <Link to="/customer/dispatch" className="portal-btn portal-btn-primary">
            <PlusCircleIcon size={15} color="#FFFFFF" />
            <span>Request Electrician</span>
          </Link>
          <Link to="/customer/emergency" className="portal-btn portal-btn-dark">
            <AlertTriangleIcon size={15} color="#FFFFFF" />
            <span>Emergency SOS</span>
          </Link>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="portal-kpi-grid" style={{ marginBottom: 0 }}>
        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Active Jobs</div>
          <div className="portal-kpi-value">{activeCount}</div>
          <div className="portal-kpi-sub">Assigned or in progress</div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Pending Dispatch</div>
          <div className="portal-kpi-value">{pendingCount}</div>
          <div className="portal-kpi-sub">Awaiting technician acceptance</div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Completed Jobs</div>
          <div className="portal-kpi-value">{completedCount}</div>
          <div className="portal-kpi-sub">Verified service history</div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Total Spend</div>
          <div className="portal-kpi-value">
            LKR {totalSpend.toLocaleString()}
          </div>
          <div className="portal-kpi-sub">Recorded online &amp; cash totals</div>
        </div>
      </div>

      {error && (
        <div className="portal-banner portal-banner-alert">
          <div>
            <strong>Dashboard Sync Notice:</strong> {error}
          </div>
          <button
            type="button"
            onClick={loadJobs}
            className="portal-btn portal-btn-secondary portal-btn-sm"
          >
            Retry
          </button>
        </div>
      )}

      {/* Active Job & Security PIN Banner */}
      {!loading && spotlightJob && (
        <StartPinCard
          job={spotlightJob}
          onTrackClick={(jobId) => navigate(`/customer/jobs?jobId=${jobId}`)}
        />
      )}

      {/* Recent Jobs Table */}
      <section className="portal-card">
        <div className="portal-card-header">
          <div>
            <h2 className="portal-card-title">Recent Service Requests</h2>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.78rem', color: '#0b2545' }}>
              Open any request to view live tracking coordinates, material bills, checkout, or leave a review.
            </p>
          </div>
          <button
            type="button"
            onClick={loadJobs}
            className="portal-btn portal-btn-secondary portal-btn-sm"
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#0b2545' }}>
            Loading your service history...
          </div>
        ) : jobs.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            <p style={{ margin: '0 0 1rem 0', color: '#0b2545', fontWeight: 500 }}>
              You have not requested any electrical services yet.
            </p>
            <Link to="/customer/dispatch" className="portal-btn portal-btn-primary">
              <PlusCircleIcon size={15} color="#FFFFFF" />
              <span>Request Your First Electrician</span>
            </Link>
          </div>
        ) : (
          <div className="portal-table-container">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Service</th>
                  <th>Electrician</th>
                  <th>Start PIN</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const statusLower = String(job.status || '').toLowerCase();
                  const showLockedPin = statusLower === 'inprogress' || statusLower === 'in progress' || statusLower === 'completed';

                  return (
                    <tr key={job.jobId}>
                      <td>
                        <strong style={{ color: '#000000' }}>#{job.jobId}</strong>
                        {job.isEmergency && (
                          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#000000', textTransform: 'uppercase' }}>
                            SOS Priority
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: '#000000' }}>{job.jobType}</div>
                        <div style={{ fontSize: '0.75rem', color: '#0b2545', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {job.description || 'Service request'}
                        </div>
                      </td>
                      <td>
                        {job.electricianId || job.electricianName ? (
                          <div>
                            <div style={{ fontWeight: 600, color: '#000000' }}>
                              {job.electricianName || 'Assigned Electrician'}
                            </div>
                            {job.electricianSpecialization && (
                              <div style={{ fontSize: '0.72rem', color: '#0b2545' }}>
                                {job.electricianSpecialization}
                              </div>
                            )}
                            {job.electricianPhone && (
                              <div style={{ fontSize: '0.72rem', color: '#060b14' }}>
                                {job.electricianPhone}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: '#0b2545' }}>Waiting for Electrician Acceptance</span>
                        )}
                      </td>
                      <td>
                        {showLockedPin ? (
                          <span className="portal-badge portal-badge-navy">PIN Verified</span>
                        ) : job.startOTP ? (
                          <code
                            style={{
                              padding: '0.2rem 0.5rem',
                              background: '#F8FAFC',
                              border: '1px solid #0A192F',
                              borderRadius: '4px',
                              fontWeight: 800,
                              color: '#000000',
                              letterSpacing: '0.12em',
                            }}
                          >
                            {job.startOTP}
                          </code>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td>
                        <PortalStatusPill status={job.status} />
                      </td>
                      <td style={{ whiteSpace: 'nowrap', color: '#0b2545' }}>
                        {job.createdAt ? formatDateTime(job.createdAt) : 'N/A'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <Link
                            to={`/customer/jobs?jobId=${job.jobId}`}
                            className="portal-btn portal-btn-secondary portal-btn-sm"
                          >
                            Track Job
                          </Link>
                          <Link
                            to={`/customer/equipment-bill?jobId=${job.jobId}`}
                            className="portal-btn portal-btn-secondary portal-btn-sm"
                          >
                            Review Equipment Bill
                          </Link>
                          <Link
                            to={`/customer/checkout/${job.jobId}`}
                            className="portal-btn portal-btn-secondary portal-btn-sm"
                          >
                            Checkout
                          </Link>
                          {statusLower === 'completed' && !job.hasReview && (
                            <Link
                              to={`/customer/review?jobId=${job.jobId}`}
                              className="portal-btn portal-btn-primary portal-btn-sm"
                            >
                              Rate Service
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
