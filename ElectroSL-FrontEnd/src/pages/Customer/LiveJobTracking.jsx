import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import LeafletMap from '../../components/maps/LeafletMap';
import StartPinCard from '../../components/portal/StartPinCard';
import PortalPageHeader from '../../components/portal/PortalPageHeader';
import { fetchWithAuth } from '../../services/api';
import { formatDateTime } from '../../utils/formattingHelpers';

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

  const subtitle = job
    ? `Job ID: #${job.jobId} • Service: ${job.isEmergency ? 'Emergency SOS' : job.jobType} • Created: ${job.createdAt ? formatDateTime(job.createdAt) : 'N/A'}`
    : 'Monitor live dispatch progress, technician GPS location, and Start PIN status.';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1120px' }}>
      <PortalPageHeader
        backTo="/customer/dashboard"
        backLabel="Back"
        title="My Jobs & Live Tracking"
        status={job?.status}
        subtitle={subtitle}
        actions={
          <button
            type="button"
            className="portal-btn portal-btn-secondary portal-btn-sm"
            onClick={() => loadJobDetail(selectedJobId)}
          >
            Refresh Status
          </button>
        }
      />

      {jobs.length > 0 && (
        <div className="portal-card" style={{ padding: '1rem 1.25rem' }}>
          <label className="portal-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
            Select Service Request
          </label>
          <select
            className="portal-select"
            value={selectedJobId || ''}
            onChange={handleSelectJob}
            style={{ maxWidth: '420px' }}
          >
            {jobs.map((j) => (
              <option key={j.jobId} value={j.jobId}>
                Job #{j.jobId} — {j.jobType} ({j.status})
              </option>
            ))}
          </select>
        </div>
      )}

      {message && (
        <div className="portal-banner portal-banner-alert">
          <span>{message}</span>
        </div>
      )}

      {loading ? (
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center', color: '#0b2545' }}>
          Loading live job status...
        </div>
      ) : !job ? (
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
          <p style={{ margin: '0 0 1rem 0', color: '#0b2545' }}>
            No active service requests found. Request an electrician to track live progress here.
          </p>
          <Link to="/customer/dispatch" className="portal-btn portal-btn-primary">
            + Request Electrician
          </Link>
        </div>
      ) : (
        <>
          <StartPinCard job={job} />

          {/* 4-Step Progress Tracker */}
          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="portal-card-title">Service Execution Timeline</h2>
            </div>

            <div className="portal-stepper">
              {trackingSteps.map((step, index) => {
                const isDone = index < currentStep;
                const isActive = index === currentStep;
                return (
                  <div
                    key={step.key}
                    className={`portal-step ${isDone ? 'completed' : isActive ? 'active' : ''}`}
                  >
                    <span className="portal-step-num">{isDone ? '✓' : index + 1}</span>
                    <span className="portal-step-text">{step.label}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* GPS Map & Coordinates */}
          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="portal-card-title">Service &amp; Electrician Location</h2>
            </div>

            <LeafletMap center={customerLoc} position={electricianLoc} zoom={13} />

            <div className="portal-grid-2" style={{ marginTop: '1rem' }}>
              <div style={{ padding: '0.85rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px' }}>
                <div className="portal-kpi-label">Electrician Live GPS</div>
                <strong style={{ color: '#000000' }}>
                  {hasElecCoords
                    ? `${electricianLoc[0].toFixed(5)}, ${electricianLoc[1].toFixed(5)}`
                    : 'Awaiting live technician GPS'}
                </strong>
              </div>
              <div style={{ padding: '0.85rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px' }}>
                <div className="portal-kpi-label">Job Site Coordinates</div>
                <strong style={{ color: '#000000' }}>
                  {customerLoc[0].toFixed(5)}, {customerLoc[1].toFixed(5)}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #CBD5E1' }}>
              <Link to={`/customer/equipment-bill?jobId=${job.jobId}`} className="portal-btn portal-btn-secondary">
                Review Equipment Bill
              </Link>
              <Link to={`/customer/checkout/${job.jobId}`} className="portal-btn portal-btn-primary">
                Payment &amp; Checkout
              </Link>
              {['inprogress', 'assigned', 'accepted'].includes(String(job.status || '').toLowerCase()) && (
                <button
                  type="button"
                  onClick={handleMarkCompleted}
                  disabled={completing}
                  className="portal-btn portal-btn-dark"
                >
                  {completing ? 'Completing...' : 'Mark Job Completed'}
                </button>
              )}
              {String(job.status || '').toLowerCase() === 'completed' && !job.hasReview && (
                <Link to={`/customer/review?jobId=${job.jobId}`} className="portal-btn portal-btn-primary">
                  Rate Service
                </Link>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
