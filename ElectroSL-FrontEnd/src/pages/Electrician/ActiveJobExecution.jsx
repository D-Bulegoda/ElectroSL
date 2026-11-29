import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { fetchWithAuth } from '../../services/api';

export default function ActiveJobExecution() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialJobId = Number(searchParams.get('jobId') || location.state?.jobId || 0);

  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [job, setJob] = useState(null);
  const [otp, setOtp] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadJob = useCallback(async (jobId) => {
    if (!jobId) {
      setJob(null);
      return;
    }
    try {
      const detail = await fetchWithAuth(`/job/${jobId}`);
      setJob(detail);
    } catch (err) {
      setIsError(true);
      setOtpMessage(err.message || 'Unable to load job details.');
    }
  }, []);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const myJobs = await fetchWithAuth('/job/my-jobs');
      const list = Array.isArray(myJobs) ? myJobs : [];
      setJobs(list);
      const targetId = selectedJobId || Number(list[0]?.jobId || 0);
      if (targetId) {
        setSelectedJobId(targetId);
        await loadJob(targetId);
      }
    } catch (err) {
      setIsError(true);
      setOtpMessage(err.message || 'Could not load your jobs.');
    } finally {
      setLoading(false);
    }
  }, [loadJob, selectedJobId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadJobs();
    });
    return () => { active = false; };
  }, [loadJobs]);

  const verifyAndStartJob = async () => {
    if (!job?.jobId || otp.length !== 6) return;
    setSubmitting(true);
    setOtpMessage('');
    setIsError(false);

    try {
      const res = await fetchWithAuth(`/job/${job.jobId}/start`, {
        method: 'POST',
        body: JSON.stringify({ otpCode: otp }),
      });
      setOtp('');
      setOtpMessage(res.message || 'OTP verified! Job is now In Progress.');
      await loadJob(job.jobId);
      await loadJobs();
    } catch (err) {
      setIsError(true);
      setOtpMessage(err.message || 'OTP verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteJob = async () => {
    if (!job?.jobId) return;
    setSubmitting(true);
    setOtpMessage('');
    setIsError(false);

    try {
      const res = await fetchWithAuth(`/job/${job.jobId}/complete`, { method: 'POST' });
      setOtpMessage(res.message || 'Job marked Completed.');
      await loadJob(job.jobId);
      await loadJobs();
    } catch (err) {
      setIsError(true);
      setOtpMessage(err.message || 'Unable to complete job.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusNormalized = String(job?.status || '').toLowerCase();
  const isAssignedStage = statusNormalized === 'assigned' || statusNormalized === 'accepted';
  const isInProgressStage = statusNormalized === 'inprogress' || statusNormalized === 'in progress';
  const isCompletedStage = statusNormalized === 'completed';

  return (
    <div className="active-job-page">
      <Link to="/electrician/dashboard" className="back-link">← Back to Dashboard</Link>
      <h1>Active Job Execution</h1>
      <p>Manage your assigned and ongoing jobs.</p>

      {jobs.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <select
            value={selectedJobId || ''}
            onChange={(e) => {
              const id = Number(e.target.value);
              setSelectedJobId(id);
              setOtp('');
              setOtpMessage('');
              loadJob(id);
            }}
            style={{ padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1', minWidth: '280px' }}
          >
            {jobs.map((j) => (
              <option key={j.jobId} value={j.jobId}>
                Job #{j.jobId} — {j.jobType} ({j.status})
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <p>Loading assigned jobs...</p>
      ) : !job ? (
        <div className="active-job-card">
          <p>No active jobs found. Accept an available job from Job Requests to get started.</p>
          <Link to="/electrician/jobs" className="primary-button">Browse Job Requests</Link>
        </div>
      ) : (
        <div className="active-job-card">
          <div className="active-job-header">
            <h2>{job.jobType} Request</h2>
            <span className={`job-status ${statusNormalized}`}>{job.status}</span>
          </div>

          <div className="active-job-details">
            <p><strong>Job ID:</strong> #{job.jobId}</p>
            <p><strong>Customer:</strong> {job.customerName || `Customer #${job.customerId}`}</p>
            <p><strong>Phone:</strong> {job.customerPhone || 'Not provided'}</p>
            <p><strong>Customer Address:</strong> {job.customerAddress || 'See map coordinates'}</p>
            <p><strong>Description:</strong> {job.description}</p>
            {job.agreedLabourAmount != null && (
              <p><strong>Agreed Labour Amount:</strong> LKR {Number(job.agreedLabourAmount).toLocaleString()}</p>
            )}
          </div>

          {otpMessage && (
            <p className={isError ? 'otp-error' : 'otp-success'} style={{ margin: '0.75rem 0', fontWeight: 600 }}>
              {otpMessage}
            </p>
          )}

          {isAssignedStage && (
            <div className="otp-verification-section">
              <h3>Customer OTP Verification</h3>
              <p>Ask the customer for their live Start OTP shown on their Live Job Tracking screen to begin work.</p>

              <input
                type="text"
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, ''));
                  setOtpMessage('');
                }}
                maxLength={6}
              />

              <button
                type="button"
                onClick={verifyAndStartJob}
                disabled={otp.length !== 6 || submitting}
              >
                {submitting ? 'Verifying...' : 'Verify OTP & Start Job'}
              </button>
            </div>
          )}

          <div className="job-progress">
            <h3>Job Progress</h3>
            <div className="progress-steps">
              <span className={!isAssignedStage ? 'completed-step' : 'current-step'}>Assigned</span>
              <span className={isCompletedStage ? 'completed-step' : isInProgressStage ? 'current-step' : ''}>
                In Progress
              </span>
              <span className={isCompletedStage ? 'completed-step' : ''}>Completed</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1rem' }}>
            <Link to={`/electrician/equipment?jobId=${job.jobId}`} className="secondary-button">
              🧰 Log Equipment Used
            </Link>
            {isInProgressStage && (
              <button
                type="button"
                onClick={handleCompleteJob}
                disabled={submitting}
                className="primary-button"
              >
                {submitting ? 'Updating...' : '✓ Mark Job Completed'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
