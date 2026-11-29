import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import PortalPageHeader, { PortalStatusPill } from '../../components/portal/PortalPageHeader';
import { ShieldCheckIcon } from '../../components/portal/PortalIcons';
import { fetchWithAuth } from '../../services/api';

export default function ApproveEquipmentBill() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialJobId = Number(searchParams.get('jobId') || location.state?.jobId || 0);

  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [jobDetail, setJobDetail] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadClaims = useCallback(async (jobId) => {
    if (!jobId) {
      setItems([]);
      setJobDetail(null);
      return;
    }

    try {
      const [detailData, equipmentData] = await Promise.all([
        fetchWithAuth(`/job/${jobId}`).catch(() => null),
        fetchWithAuth(`/job/${jobId}/equipment`).catch(() => []),
      ]);
      setJobDetail(detailData);
      setItems(Array.isArray(equipmentData) ? equipmentData : []);
    } catch (err) {
      setError(err.message || 'Unable to retrieve equipment claims.');
    }
  }, []);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const myJobs = await fetchWithAuth('/job/my-jobs');
      const list = Array.isArray(myJobs) ? myJobs : [];
      setJobs(list);
      const targetId = selectedJobId || Number(list[0]?.jobId || 0);
      if (targetId) {
        setSelectedJobId(targetId);
        await loadClaims(targetId);
      }
    } catch (err) {
      setError(err.message || 'Failed to load your jobs.');
    } finally {
      setLoading(false);
    }
  }, [loadClaims, selectedJobId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadInitial();
    });
    return () => { active = false; };
  }, [loadInitial]);

  const billableTotal = items
    .filter((i) => i.status === 'AutoApproved' || i.status === 'AdminApproved')
    .reduce((sum, item) => sum + Number(item.claimedPrice || 0), 0);

  const hasFlagged = items.some((i) => i.status === 'FlaggedForReview');
  const verificationStatus = hasFlagged
    ? 'Under Admin Review'
    : items.length === 0
    ? 'No Materials Logged'
    : 'Verified';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1080px' }}>
      <PortalPageHeader
        backTo="/customer/dashboard"
        backLabel="Back"
        title="Equipment Bill & Material Claims"
        status={jobDetail?.status || (hasFlagged ? 'Pending' : 'Verified')}
        statusLabel={jobDetail?.status ? undefined : verificationStatus}
        subtitle={`Job Reference: #${selectedJobId || 'N/A'} • Electrician: ${jobDetail?.electricianName || 'Pending Assignment'}`}
      />

      {jobs.length > 0 && (
        <div className="portal-card" style={{ padding: '1rem 1.25rem' }}>
          <label className="portal-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
            Select Service Request
          </label>
          <select
            className="portal-select"
            value={selectedJobId || ''}
            onChange={(e) => {
              const id = Number(e.target.value);
              setSelectedJobId(id);
              loadClaims(id);
            }}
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

      {error && (
        <div className="portal-banner portal-banner-alert">
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center', color: '#0b2545' }}>
          Loading equipment bill details...
        </div>
      ) : (
        <>
          <div className="portal-kpi-grid" style={{ marginBottom: 0 }}>
            <div className="portal-kpi-card">
              <div className="portal-kpi-label">Job Reference</div>
              <div className="portal-kpi-value">#{selectedJobId || 'N/A'}</div>
              <div className="portal-kpi-sub">Tracked service ID</div>
            </div>
            <div className="portal-kpi-card">
              <div className="portal-kpi-label">Assigned Electrician</div>
              <div className="portal-kpi-value" style={{ fontSize: '1.15rem' }}>
                {jobDetail?.electricianName || 'Pending Assignment'}
              </div>
              <div className="portal-kpi-sub">{verificationStatus}</div>
            </div>
            <div className="portal-kpi-card">
              <div className="portal-kpi-label">Approved Materials Total</div>
              <div className="portal-kpi-value">LKR {billableTotal.toLocaleString()}</div>
              <div className="portal-kpi-sub">{items.length} item(s) logged</div>
            </div>
          </div>

          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="portal-card-title">Logged Equipment Claims</h2>
            </div>

            {items.length === 0 ? (
              <p style={{ margin: 0, color: '#0b2545' }}>
                No equipment claims have been submitted for this job yet.
              </p>
            ) : (
              <div className="portal-table-container">
                <table className="portal-table">
                  <thead>
                    <tr>
                      <th>Equipment</th>
                      <th>Quantity</th>
                      <th>Claimed Total</th>
                      <th>Benchmark Variance</th>
                      <th>Approval Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id}>
                        <td><strong style={{ color: '#000000' }}>{item.itemName}</strong></td>
                        <td>{item.quantity}</td>
                        <td>LKR {Number(item.claimedPrice || 0).toLocaleString()}</td>
                        <td>
                          {item.variancePercentage != null
                            ? `${Number(item.variancePercentage).toFixed(1)}%`
                            : 'N/A'}
                        </td>
                        <td>
                          <PortalStatusPill
                            status={
                              item.status === 'AutoApproved' || item.status === 'AdminApproved'
                                ? 'Approved'
                                : item.status === 'FlaggedForReview'
                                ? 'Rejected'
                                : 'Pending'
                            }
                            label={item.status}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="portal-banner">
            <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
              <ShieldCheckIcon size={18} color="#0A192F" />
              <div>
                <strong style={{ color: '#000000', display: 'block', marginBottom: '0.2rem' }}>
                  Price Protection Active
                </strong>
                <p style={{ margin: 0, color: '#0b2545', fontSize: '0.8125rem' }}>
                  Equipment items exceeding the benchmark variance threshold are held for ElectroSL Administration inspection before inclusion in your checkout bill.
                </p>
              </div>
            </div>

            {selectedJobId > 0 && (
              <Link to={`/customer/checkout/${selectedJobId}`} className="portal-btn portal-btn-primary">
                Approve Bill &amp; Proceed to Checkout
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
