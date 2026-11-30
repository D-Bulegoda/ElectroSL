import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LocationPicker from '../../components/maps/LocationPicker';
import PortalPageHeader from '../../components/portal/PortalPageHeader';
import { AlertTriangleIcon } from '../../components/portal/PortalIcons';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession } from '../../services/authService';

export default function EmergencySOS() {
  const navigate = useNavigate();
  const session = getAuthSession();

  const [emergencyType, setEmergencyType] = useState('');
  const [description, setDescription] = useState('');
  const [contactNumber, setContactNumber] = useState(session?.user?.phone || '');
  const [location, setLocation] = useState(null);
  const [message, setMessage] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!location) {
      setConfirmed(false);
      setMessage('Please select your emergency location.');
      return;
    }

    const lat = Number(location.lat ?? location.latitude ?? 0);
    const lng = Number(location.lng ?? location.longitude ?? 0);

    setSubmitting(true);
    setMessage('');

    try {
      const created = await fetchWithAuth('/job/create', {
        method: 'POST',
        body: JSON.stringify({
          customerId: session?.user?.userId || 0,
          title: `EMERGENCY: ${emergencyType}`,
          category: emergencyType,
          jobType: 'Maintenance',
          description: `[EMERGENCY - ${emergencyType}] ${description.trim()}${contactNumber ? ` (Contact: ${contactNumber.trim()})` : ''}`,
          locationLat: lat,
          locationLng: lng,
          isEmergency: true,
        }),
      });

      setConfirmed(true);
      const pinNote = created?.job?.startOTP ? ` (Start PIN: ${created.job.startOTP})` : '';
      setMessage(`Emergency SOS Job #${created.jobId} created${pinNote}! Online electricians notified.`);
      setTimeout(() => {
        navigate(`/customer/jobs?jobId=${created.jobId}`, { state: { jobId: created.jobId } });
      }, 900);
    } catch (err) {
      setConfirmed(false);
      setMessage(err.message || 'Unable to dispatch emergency SOS request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '920px' }}>
      <PortalPageHeader
        backTo="/customer/dashboard"
        backLabel="Back"
        title="Emergency SOS Dispatch"
        status="Emergency"
        statusLabel="URGENT PRIORITY"
        subtitle="Submit an urgent electrical fault alert for immediate dispatch to nearby online electricians."
      />

      <div className="portal-banner portal-banner-alert">
        <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
          <AlertTriangleIcon size={18} color="#000000" />
          <div>
            <strong style={{ display: 'block', marginBottom: '0.2rem' }}>Safety Notice</strong>
            <span style={{ fontSize: '0.82rem' }}>
              If there is active electrical fire or electrocution danger, stay clear of the hazard, isolate the main breaker if safe, and call emergency responders immediately.
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <section className="portal-card">
          <div className="portal-card-header">
            <h2 className="portal-card-title">1. Incident Details &amp; Contact</h2>
          </div>

          <div className="portal-grid-2">
            <div className="portal-form-group">
              <label className="portal-label">Emergency Type</label>
              <select
                className="portal-select"
                value={emergencyType}
                onChange={(e) => setEmergencyType(e.target.value)}
                required
              >
                <option value="">Choose emergency type</option>
                <option value="Power Failure">Complete Power Failure</option>
                <option value="Electrical Fire">Electrical Fire / Burning Smell</option>
                <option value="Electric Shock">Electric Shock Risk</option>
                <option value="Exposed Wiring">Exposed Electrical Wiring</option>
                <option value="Other">Other Emergency</option>
              </select>
            </div>

            <div className="portal-form-group">
              <label className="portal-label">Contact Number (+94)</label>
              <input
                className="portal-input"
                type="tel"
                placeholder="+94 7X XXX XXXX"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="portal-form-group" style={{ marginBottom: 0 }}>
            <label className="portal-label">Emergency Description</label>
            <textarea
              className="portal-textarea"
              rows="4"
              placeholder="Explain what happened and any immediate hazards..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>
        </section>

        <section className="portal-card">
          <div className="portal-card-header">
            <h2 className="portal-card-title">2. Emergency Site Pin</h2>
          </div>
          <LocationPicker onLocationSelect={setLocation} />
          {location && (
            <div style={{ marginTop: '0.75rem' }}>
              <span className="portal-badge portal-badge-navy">Emergency Location Selected</span>
            </div>
          )}
        </section>

        {message && (
          <div className={`portal-banner ${confirmed ? 'portal-banner-navy' : 'portal-banner-alert'}`}>
            <span>{message}</span>
          </div>
        )}

        <div>
          <button type="submit" className="portal-btn portal-btn-dark portal-btn-lg" disabled={submitting}>
            <AlertTriangleIcon size={15} color="#FFFFFF" />
            <span>{submitting ? 'Dispatching Emergency SOS...' : 'Dispatch Emergency Electrician'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
