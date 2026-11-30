import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import PortalPageHeader, { PortalStatusPill } from '../../components/portal/PortalPageHeader';
import { fetchWithAuth } from '../../services/api';

export default function SubmitEquipmentList() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialJobId = Number(searchParams.get('jobId') || location.state?.jobId || 0);

  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [catalog, setCatalog] = useState([]);
  const [existingClaims, setExistingClaims] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [claimedTotalPrice, setClaimedTotalPrice] = useState('');
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadExistingClaims = useCallback(async (jobId) => {
    if (!jobId) {
      setExistingClaims([]);
      return;
    }
    try {
      const claims = await fetchWithAuth(`/job/${jobId}/equipment`);
      setExistingClaims(Array.isArray(claims) ? claims : []);
    } catch {
      setExistingClaims([]);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [myJobs, catalogData] = await Promise.all([
        fetchWithAuth('/job/my-jobs').catch(() => []),
        fetchWithAuth('/EquipmentCatalog').catch(() => []),
      ]);
      const activeJobs = (Array.isArray(myJobs) ? myJobs : []).filter((j) =>
        ['assigned', 'accepted', 'inprogress', 'in progress'].includes(String(j.status || '').toLowerCase())
      );
      setJobs(activeJobs);
      setCatalog(Array.isArray(catalogData) ? catalogData : []);

      const targetId = selectedJobId || Number(activeJobs[0]?.jobId || 0);
      if (targetId) {
        setSelectedJobId(targetId);
        await loadExistingClaims(targetId);
      }
    } finally {
      setLoading(false);
    }
  }, [loadExistingClaims, selectedJobId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadData();
    });
    return () => { active = false; };
  }, [loadData]);

  const selectedCatalogItem = catalog.find((c) => Number(c.itemId) === Number(selectedItemId));

  const addEquipment = () => {
    if (!selectedCatalogItem || Number(quantity) < 1) return;

    const unitPrice = Number(selectedCatalogItem.standardMarketPrice || 0);
    const totalClaim = claimedTotalPrice ? Number(claimedTotalPrice) : unitPrice * Number(quantity);

    if (totalClaim <= 0) return;

    if (equipment.some((e) => Number(e.catalogItemId) === Number(selectedCatalogItem.itemId))) {
      setMessage({ type: 'error', text: `${selectedCatalogItem.itemName} is already in your pending list.` });
      return;
    }

    setEquipment([
      ...equipment,
      {
        catalogItemId: selectedCatalogItem.itemId,
        name: selectedCatalogItem.itemName,
        quantity: Number(quantity),
        claimedPrice: totalClaim,
        benchmarkTotal: unitPrice * Number(quantity),
      },
    ]);

    setSelectedItemId('');
    setQuantity(1);
    setClaimedTotalPrice('');
    setMessage(null);
  };

  const removeEquipment = (index) => {
    setEquipment(equipment.filter((_, i) => i !== index));
  };

  const total = equipment.reduce((sum, item) => sum + Number(item.claimedPrice || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedJobId || equipment.length === 0) return;

    setSubmitting(true);
    setMessage(null);

    try {
      const res = await fetchWithAuth('/job/equipment-list', {
        method: 'POST',
        body: JSON.stringify({
          jobId: Number(selectedJobId),
          items: equipment.map((item) => ({
            catalogItemId: item.catalogItemId,
            quantity: item.quantity,
            claimedPrice: item.claimedPrice,
          })),
        }),
      });
      setEquipment([]);
      setMessage({
        type: 'success',
        text: `${res.message || 'Equipment submitted!'} (${res.autoApprovedCount ?? 0} auto-approved, ${res.flaggedCount ?? 0} flagged for admin review)`,
      });
      await loadExistingClaims(selectedJobId);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Could not submit equipment list.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '980px' }}>
      <PortalPageHeader
        backTo={selectedJobId ? `/electrician/active-job?jobId=${selectedJobId}` : '/electrician/dashboard'}
        backLabel="Back"
        title="Equipment & Materials Log"
        status={selectedJobId ? 'InProgress' : 'Open'}
        statusLabel={selectedJobId ? `JOB #${selectedJobId}` : 'CATALOG LOG'}
        subtitle="Log catalog materials used for an active customer job. Prices are verified against ElectroSL catalog benchmarks."
      />

      {loading ? (
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center', color: '#0b2545' }}>
          Loading catalog and active jobs...
        </div>
      ) : jobs.length === 0 ? (
        <div className="portal-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
          <p style={{ margin: '0 0 1rem 0', color: '#0b2545' }}>
            No active assigned jobs found to log equipment against.
          </p>
          <Link to="/electrician/alerts" className="portal-btn portal-btn-primary">
            Browse Job Alerts
          </Link>
        </div>
      ) : (
        <>
          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="portal-card-title">Log Equipment Used</h2>
            </div>

            <div className="portal-form-group">
              <label className="portal-label">Select Active Job</label>
              <select
                className="portal-select"
                value={selectedJobId || ''}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setSelectedJobId(id);
                  setMessage(null);
                  loadExistingClaims(id);
                }}
              >
                {jobs.map((j) => (
                  <option key={j.jobId} value={j.jobId}>
                    Job #{j.jobId} — {j.customerName || `Customer #${j.customerId}`} ({j.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="portal-grid-2">
              <div className="portal-form-group">
                <label className="portal-label">Catalog Equipment Item</label>
                <select
                  className="portal-select"
                  value={selectedItemId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedItemId(id);
                    const item = catalog.find((c) => Number(c.itemId) === Number(id));
                    if (item) {
                      setClaimedTotalPrice(String(Number(item.standardMarketPrice || 0) * Number(quantity || 1)));
                    } else {
                      setClaimedTotalPrice('');
                    }
                  }}
                >
                  <option value="">Choose equipment from catalog</option>
                  {catalog.map((item) => (
                    <option key={item.itemId} value={item.itemId}>
                      {item.itemName} ({item.category}) — Benchmark LKR {Number(item.standardMarketPrice).toLocaleString()} / {item.unit}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="portal-form-group">
                  <label className="portal-label">Quantity</label>
                  <input
                    className="portal-input"
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => {
                      const qty = Math.max(1, Number(e.target.value) || 1);
                      setQuantity(qty);
                      if (selectedCatalogItem) {
                        setClaimedTotalPrice(String(Number(selectedCatalogItem.standardMarketPrice || 0) * qty));
                      }
                    }}
                  />
                </div>

                <div className="portal-form-group">
                  <label className="portal-label">Total Claimed (LKR)</label>
                  <input
                    className="portal-input"
                    type="number"
                    min="1"
                    step="0.01"
                    value={claimedTotalPrice}
                    onChange={(e) => setClaimedTotalPrice(e.target.value)}
                    placeholder="LKR"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={addEquipment}
              disabled={!selectedCatalogItem}
              className="portal-btn portal-btn-secondary"
            >
              + Add Equipment to Draft List
            </button>
          </section>

          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="portal-card-title">Draft Equipment Claims</h2>
              <strong style={{ color: '#000000' }}>Total: LKR {total.toLocaleString()}</strong>
            </div>

            {equipment.length === 0 ? (
              <p style={{ margin: '0 0 1rem 0', color: '#0b2545' }}>No new items staged in this batch yet.</p>
            ) : (
              <div className="portal-table-container" style={{ marginBottom: '1rem' }}>
                <table className="portal-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Quantity</th>
                      <th>Benchmark Total</th>
                      <th>Claimed Total</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {equipment.map((item, index) => (
                      <tr key={item.catalogItemId}>
                        <td><strong style={{ color: '#000000' }}>{item.name}</strong></td>
                        <td>{item.quantity}</td>
                        <td>LKR {item.benchmarkTotal.toLocaleString()}</td>
                        <td><strong>LKR {Number(item.claimedPrice).toLocaleString()}</strong></td>
                        <td>
                          <button
                            type="button"
                            onClick={() => removeEquipment(index)}
                            className="portal-btn portal-btn-secondary portal-btn-sm"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {message && (
              <div
                className={`portal-banner ${message.type === 'success' ? 'portal-banner-navy' : 'portal-banner-alert'}`}
                style={{ marginBottom: '1rem' }}
              >
                <span>{message.text}</span>
              </div>
            )}

            <button
              type="button"
              className="portal-btn portal-btn-primary"
              onClick={handleSubmit}
              disabled={equipment.length === 0 || submitting}
            >
              {submitting ? 'Submitting Claims...' : 'Submit Equipment List'}
            </button>
          </section>

          {existingClaims.length > 0 && (
            <section className="portal-card">
              <div className="portal-card-header">
                <h2 className="portal-card-title">Previously Logged Claims (Job #{selectedJobId})</h2>
              </div>
              <div className="portal-table-container">
                <table className="portal-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Qty</th>
                      <th>Claimed Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {existingClaims.map((cl) => (
                      <tr key={cl.id}>
                        <td><strong style={{ color: '#000000' }}>{cl.itemName}</strong></td>
                        <td>{cl.quantity}</td>
                        <td>LKR {Number(cl.claimedPrice).toLocaleString()}</td>
                        <td>
                          <PortalStatusPill
                            status={
                              cl.status === 'AutoApproved' || cl.status === 'AdminApproved'
                                ? 'Approved'
                                : cl.status === 'FlaggedForReview'
                                ? 'Rejected'
                                : 'Pending'
                            }
                            label={cl.status}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
