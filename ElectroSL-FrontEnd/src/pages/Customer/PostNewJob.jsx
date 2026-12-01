import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LocationPicker from '../../components/maps/LocationPicker';
import ImageUploader from '../../components/media/ImageUploader';
import AudioRecorder from '../../components/media/AudioRecorder';
import PortalPageHeader, { PortalStarRating, PortalStatusPill } from '../../components/portal/PortalPageHeader';
import { fetchWithAuth } from '../../services/api';
import { getAuthSession } from '../../services/authService';

export default function PostNewJob() {
  const navigate = useNavigate();
  const session = getAuthSession();
  const savedProfile = session?.user || {};

  const [formData, setFormData] = useState({
    title: '',
    category: '',
    jobType: 'Maintenance',
    description: '',
    date: '',
    time: '',
  });

  const [dispatchMode, setDispatchMode] = useState('open'); // 'open' | 'direct'
  const [availableElectricians, setAvailableElectricians] = useState([]);
  const [selectedElectricianId, setSelectedElectricianId] = useState('');
  const [loadingTechs, setLoadingTechs] = useState(true);

  const [location, setLocation] = useState(null);
  const [locationSource, setLocationSource] = useState(''); // 'live' | 'permanent' | 'map'
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  const [, setImage] = useState(null);
  const [, setAudio] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadAvailableElectricians = useCallback(async () => {
    setLoadingTechs(true);
    try {
      const list = await fetchWithAuth('/Electrician/available');
      setAvailableElectricians(Array.isArray(list) ? list : []);
    } catch {
      setAvailableElectricians([]);
    } finally {
      setLoadingTechs(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAvailableElectricians();
    });
    return () => { active = false; };
  }, [loadAvailableElectricians]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleMapLocationSelect = (coords) => {
    setLocation(coords);
    setLocationSource('map');
    setLocationError('');
    setError('');
  };

  const handleUsePermanentPin = () => {
    if (savedProfile.permanentLocation) {
      setLocation(savedProfile.permanentLocation);
      setLocationSource('permanent');
      setLocationError('');
      setError('');
    }
  };

  const handleUseLiveLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Your browser does not support Live GPS Location. Please select your location on the map.');
      return;
    }

    setIsLocating(true);
    setLocationError('');
    setError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));

        setLocation({ lat, lng });
        setLocationSource('live');
        setIsLocating(false);
      },
      (geoError) => {
        setIsLocating(false);
        if (geoError.code === 1) {
          setLocationError('Location permission denied. Please allow Location access in your browser settings or pin on the map.');
        } else if (geoError.code === 3) {
          setLocationError('GPS request timed out. Please move to an open area or pin your location manually on the map.');
        } else {
          setLocationError('Unable to detect your live location. Please check device GPS/internet or pin on the map.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');

    const currentSession = getAuthSession();
    if (!currentSession?.token || !currentSession?.user?.userId) {
      navigate('/signup?redirect=%2Fcustomer%2Fdispatch', { replace: true });
      return;
    }

    if (dispatchMode === 'direct' && !selectedElectricianId) {
      setError('Please select an online accredited electrician for direct dispatch, or switch to Open Dispatch.');
      return;
    }

    if (!location) {
      setError('Please select the job location on the map or use your Live GPS Location.');
      return;
    }

    const locationLat = location.lat ?? location.latitude;
    const locationLng = location.lng ?? location.longitude;

    setLoading(true);
    try {
      const payload = {
        customerId: currentSession.user.userId,
        title: formData.title.trim(),
        category: formData.category,
        jobType: formData.jobType,
        description: `${formData.title.trim()} (${formData.category}) - ${formData.description.trim()} | Preferred Schedule: ${formData.date} ${formData.time}`,
        locationLat,
        locationLng,
        preferredDate: formData.date,
        preferredTime: formData.time,
        isEmergency: false,
        preferredElectricianId:
          dispatchMode === 'direct' && selectedElectricianId
            ? Number(selectedElectricianId)
            : null,
      };

      const createdJob = await fetchWithAuth('/job/create', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setMessage(
        createdJob?.message ||
          'Request posted! A 6-digit Start PIN has been generated. Redirecting to live tracking...'
      );

      setTimeout(() => {
        navigate('/customer/jobs', {
          state: { jobId: createdJob?.jobId || createdJob?.id },
        });
      }, 1000);
    } catch (err) {
      setError(err.message || 'Failed to submit job. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const pinnedLat = location ? (location.lat ?? location.latitude) : null;
  const pinnedLng = location ? (location.lng ?? location.longitude) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '960px' }}>
      <PortalPageHeader
        backTo="/customer/dashboard"
        backLabel="Back"
        title="Request Electrician Dispatch"
        status="Open"
        statusLabel={dispatchMode === 'direct' ? 'DIRECT DISPATCH' : 'OPEN BROADCAST'}
        subtitle="Broadcast to nearby online electricians or directly dispatch an accredited technician."
      />

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <section className="portal-card">
          <div className="portal-card-header">
            <h2 className="portal-card-title">1. Job Information</h2>
          </div>

          <div className="portal-form-group">
            <label className="portal-label">Job Title</label>
            <input
              className="portal-input"
              type="text"
              name="title"
              placeholder="e.g. Replace distribution board RCCB breaker"
              value={formData.title}
              onChange={handleChange}
              required
            />
          </div>

          <div className="portal-grid-2">
            <div className="portal-form-group">
              <label className="portal-label">Job Type</label>
              <select
                className="portal-select"
                name="jobType"
                value={formData.jobType}
                onChange={handleChange}
                required
              >
                <option value="Maintenance">Maintenance</option>
                <option value="NewConstruction">New Construction</option>
              </select>
            </div>

            <div className="portal-form-group">
              <label className="portal-label">Service Category</label>
              <select
                className="portal-select"
                name="category"
                value={formData.category}
                onChange={handleChange}
                required
              >
                <option value="">Select a category</option>
                <option value="Wiring">Electrical Wiring</option>
                <option value="Repair">Electrical Repair</option>
                <option value="Installation">Installation</option>
                <option value="Lighting">Lighting</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="portal-form-group" style={{ marginBottom: 0 }}>
            <label className="portal-label">Problem Description</label>
            <textarea
              className="portal-textarea"
              name="description"
              placeholder="Describe your electrical issue, panel type, or access instructions..."
              value={formData.description}
              onChange={handleChange}
              rows="4"
              required
            />
          </div>
        </section>

        {/* Dispatch Mode: Open vs Optional Direct Electrician Selection */}
        <section className="portal-card">
          <div className="portal-card-header">
            <div>
              <h2 className="portal-card-title">2. Dispatch Mode (Open or Direct Electrician Selection)</h2>
              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.78rem', color: '#0b2545' }}>
                Broadcast openly or assign directly to an online, admin-approved technician.
              </p>
            </div>
            <button
              type="button"
              onClick={loadAvailableElectricians}
              className="portal-btn portal-btn-secondary portal-btn-sm"
              disabled={loadingTechs}
            >
              {loadingTechs ? 'Checking...' : `Refresh Online (${availableElectricians.length})`}
            </button>
          </div>

          <div className="portal-grid-2" style={{ marginBottom: '1rem' }}>
            <label
              style={{
                display: 'flex',
                gap: '0.65rem',
                padding: '0.85rem',
                borderRadius: '6px',
                border: dispatchMode === 'open' ? '2px solid #0A192F' : '1px solid #CBD5E1',
                background: dispatchMode === 'open' ? '#F8FAFC' : '#FFFFFF',
                cursor: 'pointer',
              }}
            >
              <input
                type="radio"
                name="dispatchMode"
                value="open"
                checked={dispatchMode === 'open'}
                onChange={() => {
                  setDispatchMode('open');
                  setSelectedElectricianId('');
                }}
                style={{ marginTop: '3px', accentColor: '#0A192F' }}
              />
              <div>
                <strong style={{ color: '#000000' }}>Open Dispatch (Broadcast)</strong>
                <div style={{ fontSize: '0.78rem', color: '#0b2545' }}>
                  Notifies all nearby online accredited technicians to accept your request.
                </div>
              </div>
            </label>

            <label
              style={{
                display: 'flex',
                gap: '0.65rem',
                padding: '0.85rem',
                borderRadius: '6px',
                border: dispatchMode === 'direct' ? '2px solid #0A192F' : '1px solid #CBD5E1',
                background: dispatchMode === 'direct' ? '#F8FAFC' : '#FFFFFF',
                cursor: 'pointer',
              }}
            >
              <input
                type="radio"
                name="dispatchMode"
                value="direct"
                checked={dispatchMode === 'direct'}
                onChange={() => setDispatchMode('direct')}
                style={{ marginTop: '3px', accentColor: '#0A192F' }}
              />
              <div>
                <strong style={{ color: '#000000' }}>Direct Dispatch ({availableElectricians.length} Online)</strong>
                <div style={{ fontSize: '0.78rem', color: '#0b2545' }}>
                  Select a specific online accredited electrician to assign immediately.
                </div>
              </div>
            </label>
          </div>

          {dispatchMode === 'direct' && (
            <div>
              {loadingTechs ? (
                <p style={{ margin: 0, color: '#0b2545' }}>Loading online approved electricians...</p>
              ) : availableElectricians.length === 0 ? (
                <div className="portal-banner portal-banner-alert">
                  <span>
                    No accredited electricians are currently Online. Switch to Open Dispatch so the next technician who comes online can accept your job.
                  </span>
                </div>
              ) : (
                <div className="portal-grid-2">
                  {availableElectricians.map((tech) => {
                    const isSelected = Number(selectedElectricianId) === Number(tech.userId);
                    return (
                      <div
                        key={tech.userId}
                        onClick={() => setSelectedElectricianId(String(tech.userId))}
                        style={{
                          padding: '0.9rem',
                          borderRadius: '6px',
                          border: isSelected ? '2px solid #0A192F' : '1px solid #CBD5E1',
                          background: isSelected ? '#F8FAFC' : '#FFFFFF',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                          <strong style={{ color: '#000000' }}>{tech.name}</strong>
                          <PortalStatusPill status="Online" label="ONLINE" />
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#0b2545', marginBottom: '0.25rem' }}>
                          <strong>Specialization:</strong> {tech.specialization}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#060b14', marginBottom: '0.35rem' }}>
                          Phone: {tech.phone || 'Verified Technician'}
                          {tech.permanentDistrict ? ` • ${tech.permanentDistrict}` : ''}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.76rem' }}>
                          <PortalStarRating rating={tech.technicalSkillRating || Math.round(tech.averageCustomerRating || 0)} />
                          <span>
                            {tech.technicalSkillRating ? `Skill ${tech.technicalSkillRating}/5` : 'Certified'}
                            {tech.customerReviewsCount > 0 ? ` • ${tech.averageCustomerRating}★ (${tech.customerReviewsCount} reviews)` : ''}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="portal-card">
          <div className="portal-card-header" style={{ flexWrap: 'wrap', gap: '0.65rem' }}>
            <div>
              <h2 className="portal-card-title">3. Job Location</h2>
              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.78rem', color: '#0b2545' }}>
                Use your current GPS location or select the exact site on the map.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={handleUseLiveLocation}
                disabled={isLocating}
                className="portal-btn portal-btn-primary portal-btn-sm"
              >
                {isLocating ? '📡 Detecting GPS...' : '📍 Use My Live Location'}
              </button>

              {savedProfile.permanentLocation && (
                <button
                  type="button"
                  onClick={handleUsePermanentPin}
                  className="portal-btn portal-btn-secondary portal-btn-sm"
                >
                  Use Permanent Map Pin
                </button>
              )}
            </div>
          </div>

          {(savedProfile.permanentAddress || savedProfile.permanentDistrict) && (
            <div style={{ marginBottom: '0.85rem', padding: '0.75rem 1rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '0.82rem', color: '#060b14' }}>
              <strong>Saved Profile Address:</strong>{' '}
              {[savedProfile.permanentAddress, savedProfile.permanentDistrict].filter(Boolean).join(', ')}
            </div>
          )}

          {locationError && (
            <div className="portal-banner portal-banner-alert" style={{ marginBottom: '0.85rem' }}>
              <span>{locationError}</span>
            </div>
          )}

          <LocationPicker
            selectedLocation={location}
            onLocationSelect={handleMapLocationSelect}
          />

          {location && pinnedLat != null && pinnedLng != null && (
            <div
              style={{
                marginTop: '0.75rem',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.6rem 0.85rem',
                background: '#F0F9FF',
                border: '1px solid #BAE6FD',
                borderRadius: '6px',
                fontSize: '0.82rem',
                color: '#0C4A6E',
              }}
            >
              <span className="portal-badge portal-badge-navy">
                {locationSource === 'live'
                  ? 'Live GPS Pinned'
                  : locationSource === 'permanent'
                  ? 'Permanent Pin Selected'
                  : 'Location Pinned'}
              </span>
              <span>
                <strong>Lat:</strong> {Number(pinnedLat).toFixed(6)}, <strong>Lng:</strong> {Number(pinnedLng).toFixed(6)}
              </span>
            </div>
          )}
        </section>

        <section className="portal-card">
          <div className="portal-card-header">
            <h2 className="portal-card-title">4. Problem Photo &amp; Voice Note (Optional)</h2>
          </div>
          <div className="portal-grid-2">
            <div>
              <label className="portal-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
                Upload Problem Image
              </label>
              <ImageUploader onImageUpload={setImage} />
            </div>
            <div>
              <label className="portal-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
                Voice Description (max 30s)
              </label>
              <AudioRecorder onAudioReady={setAudio} />
            </div>
          </div>
        </section>

        <section className="portal-card">
          <div className="portal-card-header">
            <h2 className="portal-card-title">5. Preferred Schedule</h2>
          </div>
          <div className="portal-grid-2">
            <div className="portal-form-group" style={{ marginBottom: 0 }}>
              <label className="portal-label">Preferred Date</label>
              <input
                className="portal-input"
                type="date"
                name="date"
                min={new Date().toISOString().split('T')[0]}
                value={formData.date}
                onChange={handleChange}
                required
              />
            </div>

            <div className="portal-form-group" style={{ marginBottom: 0 }}>
              <label className="portal-label">Preferred Time</label>
              <input
                className="portal-input"
                type="time"
                name="time"
                value={formData.time}
                onChange={handleChange}
                required
              />
            </div>
          </div>
        </section>

        {error && (
          <div className="portal-banner portal-banner-alert">
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="portal-banner portal-banner-navy">
            <span>{message}</span>
          </div>
        )}

        <div>
          <button
            type="submit"
            disabled={loading}
            className="portal-btn portal-btn-primary portal-btn-lg"
          >
            {loading
              ? 'Dispatching Request...'
              : dispatchMode === 'direct'
              ? 'Send Direct Dispatch & Notify Electrician'
              : 'Post Job & Notify Electricians'}
          </button>
        </div>
      </form>
    </div>
  );
}