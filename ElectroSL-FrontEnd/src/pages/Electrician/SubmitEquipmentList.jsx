import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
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

  useEffect(() => {
    const loadData = async () => {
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
    };
    loadData();
  }, [loadExistingClaims, selectedJobId]);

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
    <div className="equipment-page">
      <Link to="/electrician/dashboard" className="back-link">← Back to Dashboard</Link>
      <h1>Submit Equipment List</h1>
      <p>Log catalog materials used for an active customer job. Prices are verified against ElectroSL catalog benchmarks.</p>

      {loading ? (
        <p>Loading catalog and active jobs...</p>
      ) : jobs.length === 0 ? (
        <div className="equipment-card">
          <p>No active assigned jobs found to log equipment against.</p>
          <Link to="/electrician/jobs" className="primary-button">Browse Job Requests</Link>
        </div>
      ) : (
        <div className="equipment-card">
          <h2>Job Information</h2>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>Select Job</label>
            <select
              value={selectedJobId || ''}
              onChange={(e) => {
                const id = Number(e.target.value);
                setSelectedJobId(id);
                setMessage(null);
                loadExistingClaims(id);
              }}
              style={{ width: '100%', padding: '0.55rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            >
              {jobs.map((j) => (
                <option key={j.jobId} value={j.jobId}>
                  Job #{j.jobId} — {j.customerName || `Customer #${j.customerId}`} ({j.status})
                </option>
              ))}
            </select>
          </div>

          <div className="equipment-inputs">
            <label>Select Catalog Item</label>
            <select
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

            <label>Quantity</label>
            <input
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

            <label>Total Claimed Price (LKR)</label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={claimedTotalPrice}
              onChange={(e) => setClaimedTotalPrice(e.target.value)}
              placeholder="Total claimed cost in LKR"
            />

            <button type="button" onClick={addEquipment}>
              + Add Equipment
            </button>
          </div>

          <h2>Equipment Summary</h2>

          {equipment.length === 0 ? (
            <p>No new equipment added yet.</p>
          ) : (
            <div className="equipment-list">
              {equipment.map((item, index) => (
                <div className="equipment-row" key={item.catalogItemId}>
                  <div>
                    <strong>{item.name}</strong>
                    <p>
                      Qty {item.quantity} • Benchmark LKR {item.benchmarkTotal.toLocaleString()}
                    </p>
                  </div>

                  <div>
                    <strong>LKR {Number(item.claimedPrice).toLocaleString()}</strong>
                    <button type="button" onClick={() => removeEquipment(index)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <h3>Total: LKR {total.toLocaleString()}</h3>

          <button
            className="equipment-submit"
            onClick={handleSubmit}
            disabled={equipment.length === 0 || submitting}
          >
            {submitting ? 'Submitting Claims...' : 'Submit Equipment List'}
          </button>

          {message && (
            <p className={message.type === 'success' ? 'equipment-success' : 'otp-error'} style={{ marginTop: '0.75rem' }}>
              {message.text}
            </p>
          )}

          {existingClaims.length > 0 && (
            <div style={{ marginTop: '1.5rem', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
              <h3>Previously Logged Claims for Job #{selectedJobId}</h3>
              {existingClaims.map((cl) => (
                <div key={cl.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0', fontSize: '0.88rem', borderBottom: '1px solid #f1f5f9' }}>
                  <span>{cl.itemName} (Qty {cl.quantity}) — LKR {Number(cl.claimedPrice).toLocaleString()}</span>
                  <strong>{cl.status}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
