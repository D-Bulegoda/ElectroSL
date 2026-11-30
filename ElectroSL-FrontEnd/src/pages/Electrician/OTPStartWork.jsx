import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PortalPageHeader from '../../components/portal/PortalPageHeader';
import SegmentedPinInput from '../../components/portal/SegmentedPinInput';
import { CheckIcon, NavigationIcon } from '../../components/portal/PortalIcons';
import { fetchWithAuth } from '../../services/api';

export default function OTPStartWork() {
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(0);
  const [arrivalConfirmed, setArrivalConfirmed] = useState(false);
  const [otp, setOtp] = useState('');
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const firstPinInputRef = useRef(null);

  const loadAssignedJobs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchWithAuth('/job/my-jobs');
      const assigned = (Array.isArray(data) ? data : []).filter((j) =>
        ['assigned', 'accepted'].includes(String(j.status || '').toLowerCase())
      );
      setJobs(assigned);
      if (assigned.length > 0) {
        setSelectedJobId(assigned[0].jobId);
      }
    } catch (err) {
      setError(err.message || 'Unable to load assigned jobs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAssignedJobs();
    });
    return () => { active = false; };
  }, [loadAssignedJobs]);

  const selectedJob = jobs.find((j) => Number(j.jobId) === Number(selectedJobId));

  const handleConfirmArrival = () => {
    setArrivalConfirmed(true);
    setError('');
    setTimeout(() => {
      firstPinInputRef.current?.focus();
    }, 50);
  };

  const handleVerify = async (e) => {
    e?.preventDefault();
    if (!selectedJobId || otp.length !== 6) {
      setError('Enter the full 6-digit Customer Start PIN.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await fetchWithAuth(`/job/${selectedJobId}/start`, {
        method: 'POST',
        body: JSON.stringify({ otpCode: otp }),
      });
      setVerified(true);
    } catch (err) {
      setError(err.message || 'Incorrect Customer PIN. Please try again.');
      setVerified(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '820px' }}>
      <PortalPageHeader
        backTo="/electrician/active-job"
        backLabel="Back"
        title="Arrival & PIN Verification"
        status={verified ? 'InProgress' : selectedJob?.status || 'Assigned'}
        subtitle={
          selectedJob
            ? `Job #${selectedJob.jobId} • Customer: ${selectedJob.customerName || `#${selectedJob.customerId}`}`
            : 'Verify the customer Start PIN upon arrival to begin active job tracking.'
        }
      />

      <div className="portal-pin-card">
        <div className="portal-card-header">
          <h2 className="portal-card-title">Customer Start PIN Verification</h2>
        </div>

        {loading ? (
          <p style={{ color: '#0b2545', margin: 0 }}>Loading assigned jobs...</p>
        ) : jobs.length === 0 ? (
          <div>
            <p style={{ color: '#0b2545', margin: '0 0 1rem 0' }}>
              No assigned jobs are awaiting Start PIN verification right now.
            </p>
            <Link to="/electrician/active-job" className="portal-btn portal-btn-secondary">
              Open Active Job Execution
            </Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="portal-form-group" style={{ marginBottom: 0 }}>
              <label className="portal-label">Select Assigned Job</label>
              <select
                className="portal-select"
                value={selectedJobId}
                onChange={(e) => {
                  setSelectedJobId(Number(e.target.value));
                  setVerified(false);
                  setArrivalConfirmed(false);
                  setOtp('');
                  setError('');
                }}
              >
                {jobs.map((j) => (
                  <option key={j.jobId} value={j.jobId}>
                    Job #{j.jobId} — {j.customerName || `Customer #${j.customerId}`}
                  </option>
                ))}
              </select>
            </div>

            {selectedJob && (
              <div style={{ padding: '0.85rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.84rem' }}>
                <div><strong>Job ID:</strong> #{selectedJob.jobId}</div>
                <div><strong>Customer:</strong> {selectedJob.customerName || `Customer #${selectedJob.customerId}`}</div>
              </div>
            )}

            {verified ? (
              <div className="portal-banner portal-banner-navy" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.75rem' }}>
                <div>
                  <strong style={{ fontSize: '0.95rem' }}>PIN Verified Successfully!</strong>
                  <div style={{ fontSize: '0.82rem', color: '#CBD5E1', marginTop: '0.2rem' }}>
                    Job #{selectedJobId} is now In Progress. Equipment logging and job completion are unlocked.
                  </div>
                </div>
                <Link to={`/electrician/active-job?jobId=${selectedJobId}`} className="portal-btn portal-btn-secondary">
                  Continue to Active Job Execution
                </Link>
              </div>
            ) : !arrivalConfirmed ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
                <span style={{ color: '#0b2545', fontSize: '0.84rem' }}>
                  Confirm arrival at the customer site before entering the 6-digit Start PIN.
                </span>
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
              <form onSubmit={handleVerify} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <label className="portal-label" style={{ display: 'block', marginBottom: '0.5rem' }}>
                    Enter 6-Digit Customer Start PIN
                  </label>
                  <SegmentedPinInput
                    value={otp}
                    onChange={(val) => {
                      setOtp(val);
                      setError('');
                    }}
                    inputRef={firstPinInputRef}
                    disabled={submitting}
                    onEnter={handleVerify}
                  />
                </div>

                {error && (
                  <div className="portal-banner portal-banner-alert">
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <button
                    type="submit"
                    className="portal-btn portal-btn-primary portal-btn-lg"
                    disabled={otp.length !== 6 || submitting}
                  >
                    <CheckIcon size={15} color="#FFFFFF" />
                    <span>{submitting ? 'Verifying PIN...' : 'Verify PIN & Start Work'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
