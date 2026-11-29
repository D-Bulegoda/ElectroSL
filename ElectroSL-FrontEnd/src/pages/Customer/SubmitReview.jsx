import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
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

  useEffect(() => {
    const loadJobs = async () => {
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
    };
    loadJobs();
  }, [selectedJobId]);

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
    <div className="page-container review-page">
      <Link to="/customer/home" className="back-link">
        ← Back to Dashboard
      </Link>

      <div className="review-header">
        <h1 className="page-title">Submit Job Review</h1>
        <p>Share your experience and rate your assigned electrician.</p>
      </div>

      <div className="review-card">
        {loading ? (
          <p>Loading completed jobs...</p>
        ) : eligibleJobs.length === 0 && !submitted ? (
          <div style={{ padding: '1rem 0' }}>
            <p style={{ color: '#64748b' }}>You have no unreviewed completed jobs right now.</p>
            <Link to="/customer/home" className="secondary-button">Back to Dashboard</Link>
          </div>
        ) : (
          <>
            <div className="review-job-info">
              <span>Completed Job</span>
              <div style={{ marginTop: '0.5rem', marginBottom: '0.5rem' }}>
                <select
                  value={selectedJobId || ''}
                  onChange={(e) => setSelectedJobId(Number(e.target.value))}
                  disabled={submitted}
                  style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', width: '100%' }}
                >
                  {eligibleJobs.map((j) => (
                    <option key={j.jobId} value={j.jobId}>
                      Job #{j.jobId} — {j.jobType} ({j.electricianName || 'Electrician'})
                    </option>
                  ))}
                </select>
              </div>
              {selectedJob && (
                <>
                  <h2>{selectedJob.description}</h2>
                  <p>Electrician: {selectedJob.electricianName}</p>
                </>
              )}
            </div>

            <form onSubmit={handleSubmit}>
              <div className="rating-section">
                <h3>Rate Your Experience</h3>
                <p>Select a rating from 1 to 5 stars.</p>

                <div className="rating-stars">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`rating-star ${
                        star <= (hoverRating || rating) ? 'active' : ''
                      }`}
                      onClick={() => setRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      disabled={submitted}
                      aria-label={`Rate ${star} out of 5 stars`}
                    >
                      ★
                    </button>
                  ))}
                </div>

                <p className="rating-label">
                  {rating === 0
                    ? 'No rating selected'
                    : `${rating} out of 5 stars`}
                </p>
              </div>

              <div className="review-text-section">
                <label htmlFor="reviewText">Write Your Review</label>
                <textarea
                  id="reviewText"
                  value={review}
                  onChange={(event) => setReview(event.target.value)}
                  placeholder="Tell us about your experience with the electrician..."
                  rows="6"
                  maxLength="500"
                  disabled={submitted}
                />
                <span className="review-character-count">
                  {review.length}/500 characters
                </span>
              </div>

              {message && (
                <div
                  className={`review-message ${submitted ? 'success' : 'error'}`}
                >
                  {message}
                </div>
              )}

              {!submitted && (
                <button type="submit" className="submit-review-button" disabled={submitting}>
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
