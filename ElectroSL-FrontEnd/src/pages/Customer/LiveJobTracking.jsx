import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import LeafletMap from '../../components/maps/LeafletMap';
import { fetchWithAuth } from '../../services/api';

const trackingSteps = [
  { key: 'Pending', label: 'Request Posted' },
  { key: 'Assigned', label: 'Electrician Assigned' },
  { key: 'InProgress', label: 'Work In Progress' },
  { key: 'Completed', label: 'Job Completed' },
];

const resolveStepIndex = (status) => {
  const s = String(status || '').toLowerCase();
  if (s === 'completed') return 3;
  if (s === 'inprogress' || s === 'in progress') return 2;
  if (s === 'assigned' || s === 'accepted') return 1;
  return 0;
};

export default function LiveJobTracking() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialJobId = Number(searchParams.get('jobId') || location.state?.jobId || 0);

  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [message, setMessage] = useState('');

  const loadJobDetail = useCallback(async (jobId) => {
    if (!jobId) {
      setJob(null);
      return;
    }
    try {
      const detail = await fetchWithAuth(`/job/${jobId}`);
      setJob(detail);
    } catch (err) {
      setMessage(err.message || 'Could not load job tracking details.');
    }
  }, []);

  const loadMyJobs = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchWithAuth('/job/my-jobs');
      const items = Array.isArray(list) ? list : [];
      setJobs(items);

      const targetId = selectedJobId || Number(items[0]?.jobId ?? items[0]?.JobId ?? 0);
      if (targetId) {
        setSelectedJobId(targetId);
        await loadJobDetail(targetId);
      }
    } catch (err) {
      setMessage(err.message || 'Unable to load your jobs.');
    } finally {
      setLoading(false);
    }
  }, [loadJobDetail, selectedJobId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadMyJobs();
    });
    return () => { active = false; };
  }, [loadMyJobs]);

  const handleSelectJob = async (e) => {
    const id = Number(e.target.value);
    setSelectedJobId(id);
    setMessage('');
    await loadJobDetail(id);
  };

  const handleMarkCompleted = async () => {
    if (!job?.jobId) return;
    setCompleting(true);
    setMessage('');
    try {
      const res = await fetchWithAuth(`/job/${job.jobId}/complete`, { method: 'POST' });
      setMessage(res.message || 'Job marked Completed.');
      await loadJobDetail(job.jobId);
      await loadMyJobs();
    } catch (err) {
      setMessage(err.message || 'Unable to mark job as completed.');
    } finally {
      setCompleting(false);
    }
  };

  const currentStep = resolveStepIndex(job?.status);
  const customerLoc = [
    Number(job?.locationLat || 6.9271),
    Number(job?.locationLng || 79.8612),
  ];
  const hasElecCoords =
    job?.electricianLat != null &&
    job?.electricianLng != null &&
    (job.electricianLat !== 0 || job.electricianLng !== 0);
  const electricianLoc = hasElecCoords ? [job.electricianLat, job.electricianLng] : customerLoc;

  return (
    <div className="page-container tracking-page">
      <Link to="/customer/home" className="back-link">
        ← Back to Dashboard
      </Link>

      <div className="tracking-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 className="page-title">Live Job Tracking</h1>
          <p>Follow your electrician and monitor your service progress.</p>
        </div>

        <button type="button" className="secondary-button" onClick={() => loadJobDetail(selectedJobId)}>
          ↻ Refresh Status
        </button>
      </div>

      {jobs.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
            Select Service Request
          </label>
          <select value={selectedJobId || ''} onChange={handleSelectJob} style={{ padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', minWidth: '280px' }}>
            {jobs.map((j) => (
              <option key={j.jobId} value={j.jobId}>
                Job #{j.jobId} — {j.jobType} ({j.status})
              </option>
            ))}
          </select>
        </div>
      )}

      {message && (
        <div style={{ padding: '0.75rem 1rem', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', marginBottom: '1rem', color: '#1e40af' }}>
          {message}
        </div>
      )}

      {loading ? (
        <p>Loading live job status...</p>
      ) : !job ? (
        <div className="tracking-section">
          <p>No active service requests found. Post a job to track it here.</p>
          <Link to="/customer/post-job" className="primary-button">+ Post a New Job</Link>
        </div>
      ) : (
        <>
          <div className="tracking-job-info">
            <div>
              <span>Job Reference</span>
              <strong>#{job.jobId} ({job.isEmergency ? 'Emergency SOS' : job.jobType})</strong>
            </div>

            <div>
              <span>Current Status</span>
              <strong>{job.status}</strong>
            </div>

            <div>
              <span>Start OTP (Share on Arrival)</span>
              <strong style={{ letterSpacing: '0.15em', color: '#2563eb' }}>{job.startOTP || 'Generated on Dispatch'}</strong>
            </div>
          </div>

          <section className="tracking-section">
            <h2>Job Progress</h2>

            <div className="tracking-progress">
              {trackingSteps.map((step, index) => (
                <div
                  className={`tracking-step ${index <= currentStep ? 'completed' : ''}`}
                  key={step.key}
                >
                  <div className="tracking-step-circle">
                    {index < currentStep ? '✓' : index + 1}
                  </div>
                  <span>{step.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="tracking-section">
            <h2>Service &amp; Electrician Location</h2>
            <LeafletMap center={customerLoc} position={electricianLoc} zoom={13} />

            <div className="tracking-location-details">
              <div>
                <strong>Electrician Location</strong>
                <p>
                  {hasElecCoords
                    ? `${electricianLoc[0].toFixed(5)}, ${electricianLoc[1].toFixed(5)}`
                    : 'Awaiting live technician GPS'}
                </p>
              </div>
              <div>
                <strong>Job Site Coordinates</strong>
                <p>{customerLoc[0].toFixed(5)}, {customerLoc[1].toFixed(5)}</p>
              </div>
            </div>
          </section>

          <section className="tracking-section electrician-info">
            <h2>Assigned Electrician</h2>
            {job.electricianName ? (
              <div className="electrician-profile">
                <div>
                  <strong>{job.electricianName}</strong>
                  <p>Phone: {job.electricianPhone || 'Not provided'}</p>
                </div>
              </div>
            ) : (
              <p>Waiting for an accredited electrician to accept or be dispatched by Administration.</p>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1rem' }}>
              <Link to={`/customer/equipment-bill?jobId=${job.jobId}`} className="secondary-button">
                🧾 View Equipment Bill
              </Link>
              <Link to={`/customer/payment?jobId=${job.jobId}`} className="primary-button">
                💳 Payment &amp; Checkout
              </Link>
              {['inprogress', 'assigned', 'accepted'].includes(String(job.status || '').toLowerCase()) && (
                <button
                  type="button"
                  onClick={handleMarkCompleted}
                  disabled={completing}
                  className="secondary-button"
                >
                  {completing ? 'Completing...' : '✓ Mark Job Completed'}
                </button>
              )}
              {String(job.status || '').toLowerCase() === 'completed' && !job.hasReview && (
                <Link to={`/customer/review?jobId=${job.jobId}`} className="primary-button">
                  ★ Rate &amp; Review
                </Link>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
