import { useEffect, useState } from 'react';
import LeafletMap from './LeafletMap';

const DEFAULT_COORDS = [6.9271, 79.8612];

function extractLatLng(loc) {
  if (!loc) return null;
  if (Array.isArray(loc) && loc.length >= 2) {
    return [Number(loc[0]), Number(loc[1])];
  }
  const lat = loc.lat ?? loc.latitude;
  const lng = loc.lng ?? loc.longitude;
  if (lat != null && lng != null && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng))) {
    return [Number(lat), Number(lng)];
  }
  return null;
}

const LocationPicker = ({ selectedLocation, onLocationSelect }) => {
  const [currentLocation, setCurrentLocation] = useState(
    () => extractLatLng(selectedLocation) || DEFAULT_COORDS
  );
  const [zoomLevel, setZoomLevel] = useState(13);
  const [mapResetKey, setMapResetKey] = useState(0);

  // Sync map center & marker when Live GPS Location or Permanent Pin is selected
  useEffect(() => {
    const incoming = extractLatLng(selectedLocation);
    if (!incoming) return;

    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setCurrentLocation((prev) => {
        const isSame =
          Math.abs(prev[0] - incoming[0]) < 0.000001 &&
          Math.abs(prev[1] - incoming[1]) < 0.000001;
        if (isSame) return prev;

        setZoomLevel(16);
        setMapResetKey((k) => k + 1);
        return incoming;
      });
    });

    return () => {
      active = false;
    };
  }, [selectedLocation]);

  const handleConfirm = () => {
    if (onLocationSelect) {
      onLocationSelect({
        lat: currentLocation[0],
        lng: currentLocation[1],
        latitude: currentLocation[0],
        longitude: currentLocation[1]
      });
    }

    alert('Job location selected successfully!');
  };

  return (
    <div className="location-picker">
      <h3 className="location-title">Select Job Location</h3>

      <p className="location-instruction">
        Click "Use My Live Location" above, or move the map and click on the location where you need
        electrical service. The marker will show your selected location.
      </p>

      <LeafletMap
        key={mapResetKey}
        center={currentLocation}
        position={currentLocation}
        zoom={zoomLevel}
        onPositionChange={setCurrentLocation}
      />

      <div className="coordinates-box">
        <strong>Selected Coordinates</strong>
        <p>Latitude: {currentLocation[0].toFixed(6)}</p>
        <p>Longitude: {currentLocation[1].toFixed(6)}</p>
      </div>

      <button
        type="button"
        className="primary-button"
        onClick={handleConfirm}
      >
        Confirm Location
      </button>
    </div>
  );
};

export default LocationPicker;