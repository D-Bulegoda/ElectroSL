import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import PortalPageHeader from '../../components/portal/PortalPageHeader';
import SegmentedPinInput from '../../components/portal/SegmentedPinInput';
import {
  CheckIcon,
  KeyIcon,
  LockIcon,
  NavigationIcon,
  WrenchIcon,
} from '../../components/portal/PortalIcons';
import { fetchWithAuth } from '../../services/api';
import { formatDateTime } from '../../utils/formattingHelpers';

const EXECUTION_STEPS = [
  { num: 1, label: 'Travel to Customer' },
  { num: 2, label: 'Confirm Arrival & Enter Customer PIN' },
  { num: 3, label: 'Work & Equipment Log' },
  { num: 4, label: 'Complete Job' },
];

export default function ActiveJobExecution() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialJobId = Number(searchParams.get('jobId') || location.state?.jobId || 0);

  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [job, setJob] = useState(null);
  const [arrivalConfirmed, setArrivalConfirmed] = useState(false);
  const [otp, setOtp] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const firstPinInputRef = useRef(null);

  const loadJob = useCallback(async (jobId) => {
    if (!jobId) {
      setJob(null);
      return;
    }
    try {
      const detail = await fetchWithAuth(`/job/${jobId}`);
      setJob(detail);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to load job details.' });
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
      setFeedback({ type: 'error', text: err.message || 'Could not load your assigned jobs.' });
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

  const handleConfirmArrival = () => {
    setArrivalConfirmed(true);
    setFeedback(null);
    setTimeout(() => {
      firstPinInputRef.current?.focus();
    }, 50);
  };

  const verifyAndStartJob = async () => {
    if (!job?.jobId || otp.length !== 6) {
      setFeedback({ type: 'error', text: 'Enter the full 6-digit Customer Start PIN.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetchWithAuth(`/job/${job.jobId}/start`, {
        method: 'POST',
        body: JSON.stringify({ otpCode: otp }),
      });
      setOtp('');
      setFeedback({
        type: 'success',
        text: res.message || `Job #${job.jobId} PIN verified. Work is now In Progress.`,
      });
      await loadJob(job.jobId);
      await loadJobs();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Invalid Customer PIN. Please check the 6-digit code with the customer.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteJob = async () => {
    if (!job?.jobId) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetchWithAuth(`/job/${job.jobId}/complete`, { method: 'POST' });
      setFeedback({
        type: 'success',
        text: res.message || `Job #${job.jobId} marked Completed.`,
      });
      await loadJob(job.jobId);
      await loadJobs();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Unable to complete job.' });
    } finally {
      setSubmitting(false);
    }
  };

  const statusNormalized = String(job?.status || '').toLowerCase();
  const isAssignedStage = statusNormalized === 'assigned' || statusNormalized === 'accepted';
  const isInProgressStage = statusNormalized === 'inprogress' || statusNormalized === 'in progress';
  const isCompletedStage = statusNormalized === 'completed';

  const activeStepNumber = isCompletedStage
    ? 4
    : isInProgressStage
    ? 3
    : arrivalConfirmed
    ? 2
    : 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1080px' }}>
      <PortalPageHeader
        backTo="/electrician/dashboard"
        backLabel="Back"
        title="Active Job Execution"
        status={job?.status}
        subtitle={
          job
            ? `Job ID: #${job.jobId} • Customer: ${job.customerName || `#${job.customerId}`}${job.startedAt ? ` • Work Started: ${formatDateTime(job.startedAt)}` : ''}`
            : 'Confirm arrival, verify the customer Start PIN, log equipment used, and mark work complete.'
        }
      />

      {jobs.length > 0 && (
        <div className="portal-card" style={{ padding: '1rem 1.25rem' }}>
          <label className="portal-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
            Select Assigned Job
          </label>
          <select
            className="portal-select"
            value={selectedJobId || ''}
            onChange={(e) => {
              const id = Number(e.target.value);
              setSelectedJobId(id);
              setOtp('');
              setArrivalConfirmed(false);
              setFeedback(null);
              loadJob(id);
            }}
            style={{ maxWidth: '440px' }}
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
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center', color: '#0b2545' }}>
          Loading assigned job details...
        </div>
      ) : !job ? (
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
          <p style={{ margin: '0 0 1rem 0', color: '#0b2545' }}>
            No active assigned jobs found. Accept an available job from Job Alerts to begin.
          </p>
          <Link to="/electrician/alerts" className="portal-btn portal-btn-primary">
            Browse Job Alerts
          </Link>
        </div>
      ) : (
        <>
          {/* 4-Step Execution Workflow Bar */}
          <section className="portal-card" style={{ padding: '1rem 1.25rem' }}>
            <div className="portal-stepper">
              {EXECUTION_STEPS.map((step) => {
                const completed = step.num < activeStepNumber || isCompletedStage;
                const active = step.num === activeStepNumber && !isCompletedStage;
                return (
                  <div
                    key={step.num}
                    className={`portal-step ${completed ? 'completed' : active ? 'active' : ''}`}
                  >
                    <span className="portal-step-num">{completed ? '✓' : step.num}</span>
                    <span className="portal-step-text">Step {step.num}: {step.label}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Job Summary Details */}
          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="portal-card-title">{job.jobType} Service Details</h2>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0A192F' }}>
                {job.agreedLabourAmount != null
                  ? `Agreed Labour: LKR ${Number(job.agreedLabourAmount).toLocaleString()}`
                  : 'Standard Dispatch'}
              </span>
            </div>

            <div className="portal-grid-2">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.84rem' }}>
                <div><strong>Customer Name:</strong> {job.customerName || `Customer #${job.customerId}`}</div>
                <div><strong>Customer Phone:</strong> {job.customerPhone || 'Not provided'}</div>
                <div><strong>Address:</strong> {job.customerAddress || 'See dispatch coordinates'}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.84rem' }}>
                <div><strong>Job Reference:</strong> #{job.jobId}</div>
                <div><strong>Site Coordinates:</strong> {Number(job.locationLat || 0).toFixed(5)}, {Number(job.locationLng || 0).toFixed(5)}</div>
                <div><strong>Description:</strong> {job.description}</div>
              </div>
            </div>
          </section>

          {feedback && (
            <div className={`portal-banner ${feedback.type === 'success' ? 'portal-banner-navy' : 'portal-banner-alert'}`}>
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Step 2: Customer Arrival & Segmented OTP PIN Verification */}
          {isAssignedStage && (
            <section className="portal-pin-card">
              <div className="portal-card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <KeyIcon size={17} color="#0A192F" />
                  <h2 className="portal-card-title">Customer Arrival &amp; Start PIN Verification</h2>
                </div>
              </div>

              {!arrivalConfirmed ? (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <p style={{ margin: 0, color: '#0b2545', fontSize: '0.84rem', maxWidth: '640px' }}>
                    Step 1 complete when you reach the customer premises. Confirm arrival below to open the 6-digit Start PIN keypad and ask the customer for their PIN.
                  </p>
                  <button
                    type="button"
                    onClick={handleConfirmArrival}
                    className="portal-btn portal-btn-primary portal-btn-lg"
                  >
                    <NavigationIcon size={15} color="#FFFFFF" />
                    <span>I Have Arrived at Customer Location</span>
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div className="portal-banner" style={{ padding: '0.75rem 1rem', background: '#F8FAFC' }}>
                    <span style={{ fontWeight: 700, color: '#000000' }}>
                      Arrival Confirmed — Ask the customer for the 6-digit Start PIN shown on their ElectroSL Dashboard.
                    </span>
                  </div>

                  <div>
                    <label className="portal-label" style={{ display: 'block', marginBottom: '0.5rem' }}>
                      Enter Customer 6-Digit Start PIN
                    </label>
                    <SegmentedPinInput
                      value={otp}
                      onChange={(val) => {
                        setOtp(val);
                        if (feedback) setFeedback(null);
                      }}
                      inputRef={firstPinInputRef}
                      disabled={submitting}
                      onEnter={verifyAndStartJob}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={verifyAndStartJob}
                      disabled={otp.length !== 6 || submitting}
                      className="portal-btn portal-btn-primary portal-btn-lg"
                    >
                      <CheckIcon size={15} color="#FFFFFF" />
                      <span>{submitting ? 'Verifying PIN...' : 'Verify PIN & Start Work'}</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Step 3 & 4 Unlocked Actions when InProgress or Completed */}
          {(isInProgressStage || isCompletedStage) && (
            <section className="portal-card">
              <div className="portal-card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <LockIcon size={16} color="#0A192F" />
                  <h2 className="portal-card-title">
                    {isCompletedStage ? 'Job Completed Summary' : 'PIN Verified — Work & Equipment Log Unlocked'}
                  </h2>
                </div>
                {job.startedAt && (
                  <span style={{ fontSize: '0.78rem', color: '#0b2545', fontWeight: 600 }}>
                    Started: {formatDateTime(job.startedAt)}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <Link to={`/electrician/equipment?jobId=${job.jobId}`} className="portal-btn portal-btn-secondary">
                  <WrenchIcon size={15} color="#060b14" />
                  <span>Log Equipment &amp; Materials Used</span>
                </Link>

                {isInProgressStage && (
                  <button
                    type="button"
                    onClick={handleCompleteJob}
                    disabled={submitting}
                    className="portal-btn portal-btn-dark"
                  >
                    <CheckIcon size={15} color="#FFFFFF" />
                    <span>{submitting ? 'Completing...' : 'Mark Job Completed'}</span>
                  </button>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
