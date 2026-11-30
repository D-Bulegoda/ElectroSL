import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PortalPageHeader from '../../components/portal/PortalPageHeader';
import LocationPicker from '../../components/maps/LocationPicker';
import { fetchWithAuth } from '../../services/api';
import {
  getAuthSession,
  syncElectricianBrowserLocation,
  updateElectricianLocation,
} from '../../services/authService';

export default function ToggleAvailability() {
  const navigate = useNavigate();
  const session = getAuthSession();
  const userId = session?.user?.userId;

  const [isOnline, setIsOnline] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState('');
  const [currentCoords, setCurrentCoords] = useState(
    session?.user?.currentLocation || null
  );
  const [showMapPicker, setShowMapPicker] = useState(false);

  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [updatingLocation, setUpdatingLocation] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadStatus = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const data = await fetchWithAuth(`/electrician/${userId}/status`);
      setIsOnline(Boolean(data.isOnline));
      setVerificationStatus(data.verificationStatus || '');

      if (
        data.currentLat != null &&
        data.currentLng != null &&
        (data.currentLat !== 0 || data.currentLng !== 0)
      ) {
        setCurrentCoords({ lat: data.currentLat, lng: data.currentLng });
      }
    } catch (err) {
      setError(err.message || 'Could not load availability status.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!session?.token || !userId) {
      navigate('/login', { replace: true });
      return;
    }

    let active = true;
    Promise.resolve().then(() => {
      if (active) loadStatus();
    });
    return () => { active = false; };
  }, [loadStatus, navigate, session?.token, userId]);

  const handleToggle = async () => {
    if (!userId) return;
    setError('');
    setMessage('');
    setToggling(true);

    const nextState = !isOnline;

    try {
      const res = await fetchWithAuth(`/electrician/${userId}/toggle-status`, {
        method: 'POST',
        body: JSON.stringify(nextState),
      });

      setIsOnline(Boolean(res.isOnline));
      window.dispatchEvent(new Event('electrosl-electrician-status-change'));
      setMessage(
        res.message ||
          (nextState
            ? 'You are now Online and visible for nearby jobs.'
            : 'You are now Offline.')
      );

      if (nextState) {
        const freshCoords = await syncElectricianBrowserLocation(userId);
        if (freshCoords) {
          setCurrentCoords(freshCoords);
        }
      }
    } catch (err) {
      setError(err.message || 'Unable to update availability status.');
    } finally {
      setToggling(false);
    }
  };

  const handleRefreshGps = async () => {
    if (!userId) return;
    setError('');
    setMessage('');
    setUpdatingLocation(true);

    try {
      const coords = await syncElectricianBrowserLocation(userId);
      if (coords) {
        setCurrentCoords(coords);
        setMessage(
          `Live GPS location updated (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}).`
        );
      } else {
        setError(
          'Browser location permission denied or unavailable. Pin your location on the map below instead.'
        );
      }
    } finally {
      setUpdatingLocation(false);
    }
  };

  const handleMapLocationSelect = async (loc) => {
    if (!userId || !loc) return;
    const lat = loc.lat ?? loc.latitude;
    const lng = loc.lng ?? loc.longitude;
    if (lat == null || lng == null) return;

    setError('');
    setMessage('');
    setUpdatingLocation(true);

    try {
      const saved = await updateElectricianLocation(userId, lat, lng);
      if (saved) {
        setCurrentCoords(saved);
        setShowMapPicker(false);
        setMessage(
          `Service location updated to ${lat.toFixed(4)}, ${lng.toFixed(4)}.`
        );
      }
    } catch (err) {
      setError(err.message || 'Failed to save pinned location.');
    } finally {
      setUpdatingLocation(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '880px' }}>
      <PortalPageHeader
        backTo="/electrician/dashboard"
        backLabel="Back"
        title="Availability & Live Service GPS"
        status={isOnline ? 'Online' : 'Offline'}
        subtitle="Go Online to receive customer dispatch alerts within 10 km of your active coordinates."
      />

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

      <section className="portal-card">
        <div className="portal-card-header">
          <h2 className="portal-card-title">
            {loading ? 'Checking dispatch status...' : isOnline ? 'You are Currently Online' : 'You are Currently Offline'}
          </h2>
        </div>

        {verificationStatus && verificationStatus !== 'Approved' && (
          <div className="portal-banner portal-banner-alert" style={{ marginBottom: '1rem' }}>
            <span>
              Verification Status: <strong>{verificationStatus}</strong> (Admin approval is required before switching Online)
            </span>
          </div>
        )}

        <p style={{ margin: '0 0 1rem 0', color: '#0b2545' }}>
          {isOnline
            ? 'Your profile is active for incoming dispatch requests near your live service coordinates.'
            : 'You will not receive new job notifications while offline.'}
        </p>

        <button
          type="button"
          className={`portal-btn ${isOnline ? 'portal-btn-secondary' : 'portal-btn-primary'} portal-btn-lg`}
          onClick={handleToggle}
          disabled={loading || toggling}
        >
          {toggling ? 'Updating...' : isOnline ? 'Switch to Offline' : 'Go Online'}
        </button>
      </section>

      <section className="portal-card">
        <div className="portal-card-header">
          <h2 className="portal-card-title">Current Service Location</h2>
        </div>

        <p style={{ margin: '0 0 0.85rem 0', color: '#0b2545' }}>
          Keep your location updated whenever you relocate so customer requests match accurately.
        </p>

        <div style={{ padding: '0.85rem 1rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.84rem' }}>
          {currentCoords ? (
            <span>
              <strong>Active Coordinates:</strong> {currentCoords.lat.toFixed(5)}, {currentCoords.lng.toFixed(5)}
            </span>
          ) : (
            <span>No active GPS coordinates saved yet.</span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
          <button
            type="button"
            className="portal-btn portal-btn-primary"
            onClick={handleRefreshGps}
            disabled={updatingLocation}
          >
            {updatingLocation ? 'Updating Location...' : 'Update via Live GPS'}
          </button>

          <button
            type="button"
            className="portal-btn portal-btn-secondary"
            onClick={() => setShowMapPicker((prev) => !prev)}
          >
            {showMapPicker ? 'Hide Map Picker' : 'Pin Location on Map'}
          </button>
        </div>

        {showMapPicker && (
          <div style={{ marginTop: '1rem' }}>
            <LocationPicker onLocationSelect={handleMapLocationSelect} />
          </div>
        )}
      </section>
    </div>
  );
}
