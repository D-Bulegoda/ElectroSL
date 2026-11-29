import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchWithAuth } from '../../services/api';

export default function OTPStartWork() {
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(0);
  const [otp, setOtp] = useState('');
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadAssignedJobs = async () => {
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
    };
    loadAssignedJobs();
  }, []);

  const selectedJob = jobs.find((j) => Number(j.jobId) === Number(selectedJobId));

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!selectedJobId || otp.length !== 6) return;

    setSubmitting(true);
    setError('');
    try {
      await fetchWithAuth(`/job/${selectedJobId}/start`, {
        method: 'POST',
        body: JSON.stringify({ otpCode: otp }),
      });
      setVerified(true);
    } catch (err) {
      setError(err.message || 'Incorrect OTP. Please try again.');
      setVerified(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="otp-page">
      <Link to="/electrician/dashboard" className="back-link">← Back to Dashboard</Link>
      <h1>OTP Start Work Verification</h1>
      <p>Verify the customer&apos;s live Start OTP before starting the job.</p>

      <div className="otp-card">
        <h2>Customer Verification</h2>

        {loading ? (
          <p>Loading assigned jobs...</p>
        ) : jobs.length === 0 ? (
          <p>No jobs are currently awaiting OTP start verification.</p>
        ) : (
          <>
            <div style={{ marginBottom: '0.85rem' }}>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>Select Assigned Job</label>
              <select
                value={selectedJobId}
                onChange={(e) => {
                  setSelectedJobId(Number(e.target.value));
                  setVerified(false);
                  setError('');
                }}
                style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              >
                {jobs.map((j) => (
                  <option key={j.jobId} value={j.jobId}>
                    Job #{j.jobId} — {j.customerName || `Customer #${j.customerId}`}
                  </option>
                ))}
              </select>
            </div>

            {selectedJob && (
              <>
                <p><strong>Job ID:</strong> #{selectedJob.jobId}</p>
                <p><strong>Customer:</strong> {selectedJob.customerName || `Customer #${selectedJob.customerId}`}</p>
              </>
            )}

            {!verified ? (
              <form onSubmit={handleVerify}>
                <label>Enter Customer OTP</label>

                <input
                  type="text"
                  maxLength="6"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, ''));
                    setError('');
                  }}
                  required
                />

                <button type="submit" disabled={otp.length !== 6 || submitting}>
                  {submitting ? 'Verifying...' : 'Verify OTP & Start Job'}
                </button>

                {error && <p className="otp-error">{error}</p>}
              </form>
            ) : (
              <div className="otp-success">
                <h3>OTP Verified Successfully!</h3>
                <p>Job #{selectedJobId} is now In Progress.</p>
                <Link to={`/electrician/active-jobs?jobId=${selectedJobId}`} className="primary-button">
                  Go to Active Job →
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
