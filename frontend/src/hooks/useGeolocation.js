import { useState, useEffect } from 'react';

/**
 * Custom hook to get the user's GPS location with high accuracy.
 * Returns { lat, lng, address, loading, error, retry }
 */
export function useGeolocation() {
  const [state, setState] = useState({
    lat: null, lng: null, address: null,
    loading: true, error: null,
  });

  const detect = () => {
    setState(s => ({ ...s, loading: true, error: null }));
    if (!navigator.geolocation) {
      setState(s => ({ ...s, loading: false, error: 'Geolocation not supported' }));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        // Reverse geocode with Nominatim (free, no key needed)
        let address = null;
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
            { headers: { 'Accept-Language': 'en' } }
          );
          const data = await r.json();
          address = data.display_name || null;
        } catch {}
        setState({ lat, lng, address, loading: false, error: null });
      },
      (err) => {
        setState(s => ({
          ...s,
          loading: false,
          error: err.code === 1 ? 'Location permission denied' : 'Could not get location',
        }));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  useEffect(() => { detect(); }, []);

  return { ...state, retry: detect };
}
