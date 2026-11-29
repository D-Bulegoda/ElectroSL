import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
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

  useEffect(() => {
    const loadInitial = async () => {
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
    };
    loadInitial();
  }, [loadClaims, selectedJobId]);

  const billableTotal = items
    .filter((i) => i.status === 'AutoApproved' || i.status === 'AdminApproved')
    .reduce((sum, item) => sum + Number(item.claimedPrice || 0), 0);

  const hasFlagged = items.some((i) => i.status === 'FlaggedForReview');

  return (
    <div className="page-container equipment-bill-page">
      <Link to="/customer/home" className="back-link">
        ← Back to Dashboard
      </Link>

      <div className="equipment-header">
        <h1 className="page-title">Equipment Bill &amp; Material Claims</h1>
        <p>Review materials logged by your electrician and their price-variance verification status.</p>
      </div>

      {jobs.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
            Select Service Request
          </label>
          <select
            value={selectedJobId || ''}
            onChange={(e) => {
              const id = Number(e.target.value);
              setSelectedJobId(id);
              loadClaims(id);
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

      {error && (
        <div className="equipment-message" style={{ background: '#fef2f2', color: '#991b1b', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {loading ? (
        <p>Loading equipment bill details...</p>
      ) : (
        <>
          <div className="equipment-job-summary">
            <div>
              <span>Job Reference</span>
              <strong>#{selectedJobId || 'N/A'}</strong>
            </div>

            <div>
              <span>Electrician</span>
              <strong>{jobDetail?.electricianName || 'Pending Assignment'}</strong>
            </div>

            <div>
              <span>Verification Status</span>
              <strong>
                {hasFlagged ? 'Under Admin Price Review' : items.length === 0 ? 'No Materials Logged' : 'Verified / Cleared'}
              </strong>
            </div>
          </div>

          <section className="equipment-card">
            <h2>Logged Equipment Claims</h2>

            {items.length === 0 ? (
              <p style={{ color: '#64748b' }}>No equipment claims have been submitted for this job yet.</p>
            ) : (
              <div className="equipment-table-wrapper">
                <table className="equipment-table">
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
                        <td>{item.itemName}</td>
                        <td>{item.quantity}</td>
                        <td>LKR {Number(item.claimedPrice || 0).toLocaleString()}</td>
                        <td>{item.variancePercentage != null ? `${Number(item.variancePercentage).toFixed(1)}%` : 'N/A'}</td>
                        <td>
                          <strong>{item.status}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="equipment-total">
              <span>Approved Billable Materials Total</span>
              <strong>LKR {billableTotal.toLocaleString()}</strong>
            </div>
          </section>

          <div className="equipment-note">
            <strong>Price Protection Active:</strong>
            <p>
              Equipment items above the catalog variance threshold are automatically held for ElectroSL Administration inspection before inclusion in your checkout bill.
            </p>
          </div>

          {selectedJobId > 0 && (
            <div className="equipment-actions">
              <Link to={`/customer/payment?jobId=${selectedJobId}`} className="approve-equipment-button" style={{ textDecoration: 'none' }}>
                Proceed to Payment Checkout →
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
