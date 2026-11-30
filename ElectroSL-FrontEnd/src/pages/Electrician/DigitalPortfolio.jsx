import { useCallback, useEffect, useState } from 'react';
import PortalPageHeader, { PortalStarRating, PortalStatusPill } from '../../components/portal/PortalPageHeader';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession } from '../../services/authService';
import { formatDateTime } from '../../utils/formattingHelpers';

export default function DigitalPortfolio() {
  const session = getAuthSession();
  const userId = session?.user?.userId;

  const [publicProfile, setPublicProfile] = useState(null);
  const [completedJobs, setCompletedJobs] = useState([]);
  const [projects, setProjects] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadPortfolioData = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [profileRes, jobsRes] = await Promise.all([
        fetchWithAuth(`/Electrician/${userId}/public-profile`).catch(() => null),
        fetchWithAuth('/job/my-jobs').catch(() => []),
      ]);
      setPublicProfile(profileRes);
      const completed = (Array.isArray(jobsRes) ? jobsRes : []).filter(
        (j) => String(j.status || '').toLowerCase() === 'completed'
      );
      setCompletedJobs(completed);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadPortfolioData();
    });
    return () => { active = false; };
  }, [loadPortfolioData]);

  const handleSubmit = (e) => {
    e.preventDefault();

    const newProject = {
      id: Date.now(),
      title,
      description,
      image: image ? URL.createObjectURL(image) : null,
    };

    setProjects([...projects, newProject]);

    setTitle('');
    setDescription('');
    setImage(null);
    e.target.reset();
  };

  const removeProject = (id) => {
    setProjects(projects.filter((project) => project.id !== id));
  };

  const completedCount = publicProfile?.completedJobsCount ?? completedJobs.length;
  const averageRating = Number(publicProfile?.averageCustomerRating || 0);
  const reviewsCount = Number(publicProfile?.customerReviewsCount || 0);
  const recentReviews = publicProfile?.recentReviews || [];
  const techRating = publicProfile?.technicalSkillRating;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1040px' }}>
      <PortalPageHeader
        backTo="/electrician/dashboard"
        backLabel="Back"
        title="Digital Credentials Portfolio"
        status={publicProfile?.verificationStatus || 'Pending'}
        subtitle={`${publicProfile?.specialization || 'Accredited Electrician'} • Verified completed jobs and customer review history`}
      />

      {/* Synchronized Performance & Ratings Strip */}
      <div className="portal-kpi-grid" style={{ marginBottom: 0 }}>
        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Completed Jobs</div>
          <div className="portal-kpi-value">{loading ? '...' : completedCount}</div>
          <div className="portal-kpi-sub">Verified service dispatches</div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Customer Star Rating</div>
          <div className="portal-kpi-value">
            {loading ? '...' : reviewsCount > 0 ? `${averageRating.toFixed(1)} / 5` : 'No reviews'}
          </div>
          <div className="portal-kpi-sub">
            {reviewsCount > 0 ? <PortalStarRating rating={Math.round(averageRating)} /> : 'Awaiting first review'}
          </div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Customer Reviews</div>
          <div className="portal-kpi-value">{loading ? '...' : reviewsCount}</div>
          <div className="portal-kpi-sub">Total verified ratings</div>
        </div>

        <div className="portal-kpi-card">
          <div className="portal-kpi-label">Admin Skill Rating</div>
          <div className="portal-kpi-value">
            {loading ? '...' : techRating ? `${techRating} / 5` : 'Pending'}
          </div>
          <div className="portal-kpi-sub">
            {techRating ? <PortalStarRating rating={techRating} /> : 'NVQ & Simulator review'}
          </div>
        </div>
      </div>

      {/* Verified Completed Jobs & Customer Reviews */}
      <div className="portal-grid-2" style={{ alignItems: 'start' }}>
        <section className="portal-card">
          <div className="portal-card-header">
            <h2 className="portal-card-title">Completed Service Dispatches ({completedJobs.length})</h2>
          </div>

          {loading ? (
            <p style={{ margin: 0, color: '#0b2545' }}>Loading completed jobs...</p>
          ) : completedJobs.length === 0 ? (
            <p style={{ margin: 0, color: '#0b2545' }}>
              No completed jobs recorded yet. Completed dispatches appear automatically here.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {completedJobs.slice(0, 8).map((job) => (
                <div
                  key={job.jobId}
                  style={{
                    padding: '0.75rem 0.9rem',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    background: '#F8FAFC',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                    <strong style={{ color: '#000000' }}>Job #{job.jobId} • {job.jobType}</strong>
                    <PortalStatusPill status="Completed" />
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#060b14' }}>{job.description}</div>
                  <div style={{ fontSize: '0.74rem', color: '#0b2545', marginTop: '0.25rem' }}>
                    Completed: {job.completedAt ? formatDateTime(job.completedAt) : formatDateTime(job.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="portal-card">
          <div className="portal-card-header">
            <h2 className="portal-card-title">Customer Ratings &amp; Reviews ({recentReviews.length})</h2>
          </div>

          {loading ? (
            <p style={{ margin: 0, color: '#0b2545' }}>Loading customer feedback...</p>
          ) : recentReviews.length === 0 ? (
            <p style={{ margin: 0, color: '#0b2545' }}>
              No customer reviews submitted yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {recentReviews.map((rev) => (
                <div
                  key={rev.reviewId}
                  style={{
                    padding: '0.75rem 0.9rem',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    background: '#FFFFFF',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                    <strong style={{ color: '#000000' }}>Job #{rev.jobId} • {rev.jobType}</strong>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <PortalStarRating rating={Number(rev.rating)} />
                      <strong style={{ color: '#000000' }}>({Number(rev.rating).toFixed(1)})</strong>
                    </span>
                  </div>
                  <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.82rem', color: '#060b14' }}>
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Custom Showcase Upload */}
      <section className="portal-card">
        <div className="portal-card-header">
          <h2 className="portal-card-title">Add Showcase Project</h2>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="portal-form-group">
            <label className="portal-label">Project Title</label>
            <input
              className="portal-input"
              type="text"
              placeholder="e.g. 3-Phase Distribution Panel Upgrade"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="portal-form-group">
            <label className="portal-label">Project Description</label>
            <textarea
              className="portal-textarea"
              rows="3"
              placeholder="Describe load specifications, protection devices, and standards followed..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="portal-form-group">
            <label className="portal-label">Project Photo</label>
            <input
              className="portal-input"
              type="file"
              accept="image/*"
              onChange={(e) => setImage(e.target.files?.[0] || null)}
            />
          </div>

          <button type="submit" className="portal-btn portal-btn-primary">
            Add Project to Portfolio
          </button>
        </form>
      </section>

      {projects.length > 0 && (
        <section className="portal-card">
          <div className="portal-card-header">
            <h2 className="portal-card-title">Added Showcase Items ({projects.length})</h2>
          </div>

          <div className="portal-grid-2">
            {projects.map((project) => (
              <div
                key={project.id}
                style={{
                  border: '1px solid #CBD5E1',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  background: '#FFFFFF',
                }}
              >
                {project.image && (
                  <img
                    src={project.image}
                    alt={project.title}
                    style={{ width: '100%', height: '180px', objectFit: 'cover', display: 'block', borderBottom: '1px solid #CBD5E1' }}
                  />
                )}
                <div style={{ padding: '1rem' }}>
                  <h3 style={{ margin: '0 0 0.4rem 0', fontSize: '0.95rem', color: '#000000' }}>{project.title}</h3>
                  <p style={{ margin: '0 0 0.85rem 0', fontSize: '0.82rem', color: '#0b2545' }}>{project.description}</p>
                  <button
                    type="button"
                    onClick={() => removeProject(project.id)}
                    className="portal-btn portal-btn-secondary portal-btn-sm"
                  >
                    Remove Project
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
