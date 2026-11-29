import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession } from '../../services/authService';

export default function IncomingJobAlerts() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [acceptingId, setAcceptingId] = useState(null);
  const navigate = useNavigate();

  const loadOpenJobs = async () => {
    setError('');
    try {
      const data = await fetchWithAuth('/job/open');
      setJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      setJobs([]);
      setError(err.message || 'Unable to load available job requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadOpenJobs();
    });
    return () => { active = false; };
  }, []);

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

      navigate('/electrician/active-jobs', { state: { jobId } });
    } catch (err) {
      setError(err.message || 'Could not accept job.');
      loadOpenJobs();
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <div className="incoming-jobs-page">
      <h1>Available Job Requests</h1>
      <p>Choose a pending job near your current location to attend immediately.</p>

      {error && (
        <div
          style={{
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            marginBottom: '1rem',
          }}
        >
          <strong>Dispatch Access Notice:</strong> {error}{' '}
          <Link to="/electrician/availability" style={{ marginLeft: '8px', fontWeight: 600 }}>
            Check Availability
          </Link>{' '}
          •{' '}
          <Link to="/profile" style={{ fontWeight: 600 }}>
            My Status
          </Link>
        </div>
      )}

      {loading ? (
        <p>Loading nearby jobs...</p>
      ) : jobs.length === 0 ? (
        <div className="no-jobs">No pending jobs available right now. Check back shortly.</div>
      ) : (
        <div className="job-alert-list">
          {jobs.map((job) => (
            <div key={job.jobId} className="job-alert-card">
              <div className="job-alert-header">
                <h2>{job.title || `${job.jobType} Request #${job.jobId}`}</h2>
                <span className={job.isEmergency ? 'urgent-tag' : 'normal-tag'}>
                  {job.isEmergency ? '🚨 Emergency SOS' : job.jobType || 'Standard'}
                </span>
              </div>

              <p>{job.description}</p>
              <p>
                <strong>Customer:</strong> {job.customerName || `Customer #${job.customerId}`}
                {job.customerAddress ? ` • ${job.customerAddress}` : ''}
              </p>
              <p>
                <strong>Location Coordinates:</strong>{' '}
                {job.locationLat?.toFixed(4)}, {job.locationLng?.toFixed(4)}
              </p>

              <button
                className="primary-button"
                style={{ background: '#087c55', color: '#fff', marginRight: '10px' }}
                disabled={acceptingId === job.jobId}
                onClick={() => handleAcceptJob(job.jobId)}
              >
                {acceptingId === job.jobId ? 'Accepting...' : '✓ Accept & Attend Job'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
