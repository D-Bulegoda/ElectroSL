import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PortalPageHeader, { PortalStatusPill } from '../../components/portal/PortalPageHeader';
import { BellAlertIcon, CheckIcon } from '../../components/portal/PortalIcons';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession } from '../../services/authService';

export default function IncomingJobAlerts() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [acceptingId, setAcceptingId] = useState(null);
  const navigate = useNavigate();

  const loadOpenJobs = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const data = await fetchWithAuth('/job/open');
      setJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      setJobs([]);
      setError(err.message || 'Unable to load available job requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadOpenJobs();
    });
    return () => { active = false; };
  }, [loadOpenJobs]);

  const handleAcceptJob = async (jobId) => {
    const session = getAuthSession();
    if (!session?.user?.userId) {
      navigate('/login');
      return;
    }

    setAcceptingId(jobId);
    setError('');
    try {
      await fetchWithAuth(`/job/${jobId}/accept`, {
        method: 'POST',
        body: JSON.stringify({ electricianId: session.user.userId }),
      });

      navigate(`/electrician/active-job?jobId=${jobId}`, { state: { jobId } });
    } catch (err) {
      setError(err.message || 'Could not accept job.');
      loadOpenJobs();
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1080px' }}>
      <PortalPageHeader
        backTo="/electrician/dashboard"
        backLabel="Back"
        title="Incoming Job Alerts"
        status="Open"
        statusLabel={`${jobs.length} AVAILABLE`}
        subtitle="Review open customer service requests and accept a dispatch to begin travel and arrival PIN verification."
        actions={
          <button
            type="button"
            onClick={loadOpenJobs}
            className="portal-btn portal-btn-secondary portal-btn-sm"
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh Alerts'}
          </button>
        }
      />

      {error && (
        <div className="portal-banner portal-banner-alert">
          <div>
            <strong>Dispatch Access Notice:</strong> {error}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/electrician/availability" className="portal-btn portal-btn-secondary portal-btn-sm">
              Check Availability
            </Link>
            <Link to="/profile" className="portal-btn portal-btn-primary portal-btn-sm">
              My Status
            </Link>
          </div>
        </div>
      )}

      {loading ? (
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center', color: '#0b2545' }}>
          Loading nearby open requests...
        </div>
      ) : jobs.length === 0 ? (
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center', color: '#0b2545' }}>
          <BellAlertIcon size={24} color="#0A192F" />
          <p style={{ margin: '0.5rem 0 0 0', fontWeight: 600 }}>
            No pending jobs available right now. Keep your status Online to receive dispatches.
          </p>
        </div>
      ) : (
        <div className="portal-grid-2">
          {jobs.map((job) => (
            <div key={job.jobId} className="portal-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.9rem' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#000000' }}>
                    {job.title || `${job.jobType} Request #${job.jobId}`}
                  </h2>
                  <PortalStatusPill
                    status={job.isEmergency ? 'Emergency' : 'Open'}
                    label={job.isEmergency ? 'EMERGENCY SOS' : job.jobType || 'STANDARD'}
                  />
                </div>

                <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.84rem', color: '#060b14' }}>
                  {job.description}
                </p>

                <div style={{ fontSize: '0.78rem', color: '#0b2545', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div>
                    <strong>Customer:</strong> {job.customerName || `Customer #${job.customerId}`}
                    {job.customerAddress ? ` • ${job.customerAddress}` : ''}
                  </div>
                  <div>
                    <strong>Coordinates:</strong> {job.locationLat?.toFixed(4)}, {job.locationLng?.toFixed(4)}
                    {job.distanceKm != null ? ` (${job.distanceKm} km away)` : ''}
                  </div>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  className="portal-btn portal-btn-primary"
                  disabled={acceptingId === job.jobId}
                  onClick={() => handleAcceptJob(job.jobId)}
                >
                  <CheckIcon size={14} color="#FFFFFF" />
                  <span>{acceptingId === job.jobId ? 'Accepting...' : 'Accept & Attend Job'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
