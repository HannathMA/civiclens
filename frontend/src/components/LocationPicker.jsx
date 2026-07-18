import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default marker icons broken by Webpack/Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

/**
 * Simple map component using Leaflet + OpenStreetMap (no API key needed).
 * Props:
 *   defaultLat, defaultLng  — initial center
 *   onChange(lat, lng, address) — called when user clicks/drags marker
 *   markers — array of { lat, lng, popup, color } for authority dashboard
 *   readOnly — if true, no pin dragging
 *   height — CSS height string (default '250px')
 */
export default function LocationPicker({
  defaultLat = 8.5241,
  defaultLng = 76.9366,
  onChange,
  markers = [],
  readOnly = false,
  height = '250px',
}) {
  const containerRef = useRef(null);
  const mapRef       = useRef(null);
  const markerRef    = useRef(null);

  useEffect(() => {
    if (mapRef.current) return; // already initialised

    const map = L.map(containerRef.current, {
      center: [defaultLat, defaultLng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    // Draggable marker for location picker mode
    if (!readOnly) {
      const marker = L.marker([defaultLat, defaultLng], { draggable: true }).addTo(map);
      markerRef.current = marker;

      const notifyChange = async (latlng) => {
        let address = null;
        try {
          const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latlng.lat}&lon=${latlng.lng}&format=json`);
          const d = await r.json();
          address = d.display_name || null;
        } catch {}
        onChange?.(latlng.lat, latlng.lng, address);
      };

      marker.on('dragend', () => notifyChange(marker.getLatLng()));
      map.on('click', (e) => {
        marker.setLatLng(e.latlng);
        notifyChange(e.latlng);
      });
    }

    // Static markers for dashboard
    markers.forEach(m => {
      const pin = L.circleMarker([m.lat, m.lng], {
        radius: 8,
        fillColor: m.color || '#3b82f6',
        color: '#fff',
        weight: 2,
        fillOpacity: 0.9,
      }).addTo(map);
      if (m.popup) pin.bindPopup(m.popup);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update markers when data changes
  useEffect(() => {
    if (!mapRef.current || !readOnly || !markers.length) return;
    // Clear existing circle markers and re-add
    mapRef.current.eachLayer(layer => {
      if (layer instanceof L.CircleMarker) mapRef.current.removeLayer(layer);
    });
    markers.forEach(m => {
      const pin = L.circleMarker([m.lat, m.lng], {
        radius: 8,
        fillColor: m.color || '#3b82f6',
        color: '#fff',
        weight: 2,
        fillOpacity: 0.9,
      }).addTo(mapRef.current);
      if (m.popup) pin.bindPopup(m.popup);
    });
  }, [markers, readOnly]);

  return (
    <div
      ref={containerRef}
      className="map-container w-full"
      style={{ height }}
    />
  );
}
