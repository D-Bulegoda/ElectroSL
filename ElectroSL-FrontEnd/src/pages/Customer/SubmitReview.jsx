import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import PortalPageHeader from '../../components/portal/PortalPageHeader';
import { StarIcon } from '../../components/portal/PortalIcons';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession } from '../../services/authService';

export default function SubmitReview() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const session = getAuthSession();
  const initialJobId = Number(searchParams.get('jobId') || location.state?.jobId || 0);

  const [eligibleJobs, setEligibleJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [review, setReview] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const loadJobs = useCallback(async () => {
    try {
      const jobs = await fetchWithAuth('/job/my-jobs');
      const list = Array.isArray(jobs) ? jobs : [];
      const candidates = list.filter(
        (j) =>
          j.electricianId &&
          (String(j.status).toLowerCase() === 'completed' || j.hasPayment) &&
          !j.hasReview
      );
      setEligibleJobs(candidates);
      if (!selectedJobId && candidates.length > 0) {
        setSelectedJobId(candidates[0].jobId);
      }
    } catch (err) {
      setMessage(err.message || 'Unable to load completed jobs.');
    } finally {
      setLoading(false);
    }
  }, [selectedJobId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadJobs();
    });
    return () => { active = false; };
  }, [loadJobs]);

  const selectedJob = eligibleJobs.find((j) => Number(j.jobId) === Number(selectedJobId));

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!selectedJobId) {
      setMessage('Please select a completed job to review.');
      return;
    }

    if (rating === 0) {
      setMessage('Please select a star rating before submitting.');
      return;
    }

    if (!review.trim()) {
      setMessage('Please write a review before submitting.');
      return;
    }

    setSubmitting(true);
    setMessage('');

    try {
      const customerId = session?.user?.userId;
      const res = await fetchWithAuth(`/customer/${customerId}/review`, {
        method: 'POST',
        body: JSON.stringify({
          jobId: Number(selectedJobId),
          rating,
          comment: review.trim(),
        }),
      });
      setSubmitted(true);
      setMessage(res.message || 'Thank you! Your review has been saved.');
    } catch (err) {
      setMessage(err.message || 'Could not submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '820px' }}>
      <PortalPageHeader
        backTo="/customer/dashboard"
        backLabel="Back"
        title="Rate Service & Submit Review"
        status={submitted ? 'Completed' : selectedJob?.status || 'Pending'}
        subtitle={
          selectedJob
            ? `Job #${selectedJob.jobId} • Electrician: ${selectedJob.electricianName || 'Technician'}`
            : 'Share feedback on completed electrical service quality and professionalism.'
        }
      />

      <div className="portal-card">
        {loading ? (
          <p style={{ color: '#0b2545', margin: 0 }}>Loading completed jobs...</p>
        ) : eligibleJobs.length === 0 && !submitted ? (
          <div style={{ padding: '1rem 0' }}>
            <p style={{ color: '#0b2545', margin: '0 0 1rem 0' }}>
              You have no unreviewed completed jobs right now.
            </p>
            <Link to="/customer/dashboard" className="portal-btn portal-btn-secondary">
              Back to Dashboard
            </Link>
          </div>
        ) : (
          <>
            <div className="portal-form-group">
              <label className="portal-label">Completed Job</label>
              <select
                className="portal-select"
                value={selectedJobId || ''}
                onChange={(e) => setSelectedJobId(Number(e.target.value))}
                disabled={submitted}
              >
                {eligibleJobs.map((j) => (
                  <option key={j.jobId} value={j.jobId}>
                    Job #{j.jobId} — {j.jobType} ({j.electricianName || 'Electrician'})
                  </option>
                ))}
              </select>
              {selectedJob && (
                <div style={{ marginTop: '0.5rem', padding: '0.75rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px' }}>
                  <strong style={{ display: 'block', color: '#000000' }}>{selectedJob.description}</strong>
                  <span style={{ fontSize: '0.8rem', color: '#0b2545' }}>
                    Electrician: {selectedJob.electricianName}
                  </span>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit}>
              <div className="portal-form-group">
                <label className="portal-label">Rate Your Experience (1 to 5 Stars)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.25rem' }}>
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= (hoverRating || rating);
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        disabled={submitted}
                        aria-label={`Rate ${star} out of 5 stars`}
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '6px',
                          border: active ? '2px solid #0A192F' : '1px solid #CBD5E1',
                          background: active ? '#0A192F' : '#FFFFFF',
                          color: active ? '#FFFFFF' : '#0A192F',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: submitted ? 'default' : 'pointer',
                        }}
                      >
                        <StarIcon size={18} filled={active} color={active ? '#FFFFFF' : '#0A192F'} />
                      </button>
                    );
                  })}
                  <span style={{ marginLeft: '0.5rem', fontWeight: 600, color: '#060b14' }}>
                    {rating === 0 ? 'No rating selected' : `${rating} out of 5 stars`}
                  </span>
                </div>
              </div>

              <div className="portal-form-group">
                <label className="portal-label" htmlFor="reviewText">
                  Write Your Review
                </label>
                <textarea
                  id="reviewText"
                  className="portal-textarea"
                  value={review}
                  onChange={(event) => setReview(event.target.value)}
                  placeholder="Describe workmanship, punctuality, and safety..."
                  rows="5"
                  maxLength="500"
                  disabled={submitted}
                />
                <span style={{ fontSize: '0.74rem', color: '#0b2545' }}>
                  {review.length}/500 characters
                </span>
              </div>

              {message && (
                <div
                  className={`portal-banner ${submitted ? 'portal-banner-navy' : 'portal-banner-alert'}`}
                  style={{ marginBottom: '1rem' }}
                >
                  <span>{message}</span>
                </div>
              )}

              {!submitted && (
                <button type="submit" className="portal-btn portal-btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting Review...' : 'Submit Review'}
                </button>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
}
