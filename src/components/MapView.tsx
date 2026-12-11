import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl(new URL(workerUrl, window.location.href).href);
}

export type MapMarker = {
  id: string;
  lng: number;
  lat: number;
  color?: string;
  popup?: string;
  shape?: 'circle' | 'square';
};

function webglSupported(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function osmEmbedUrl(center: [number, number], radiusKm?: number) {
  const [lng, lat] = center;
  const r = Math.max(1, Math.min(radiusKm || 5, 20));
  const dLat = r / 110.574;
  const dLng = r / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const bbox = `${lng - dLng},${lat - dLat},${lng + dLng},${lat + dLat}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
}

export default function MapView({
  center,
  zoom = 11.5,
  markers = [],
  selectedId,
  onSelect,
  radiusKm,
  height = 340,
}: {
  center: [number, number]; // [lng, lat]
  zoom?: number;
  markers?: MapMarker[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  radiusKm?: number;
  height?: number;
}) {
  const mapRef = useRef<maplibregl.Map | null>(null);
  const el = useRef<HTMLDivElement | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  // MapLibre exige WebGL (absent de certains navigateurs/WebViews de téléphone).
  // Dans ce cas — ou si les tuiles ne chargent pas — on affiche la carte
  // OpenStreetMap classique, pour que l'utilisateur voie toujours une carte.
  const [fallback, setFallback] = useState<boolean>(() => !webglSupported());

  useEffect(() => {
    if (!el.current || mapRef.current || fallback) return;
    let map: maplibregl.Map | null = null;
    let loaded = false;
    const timer = window.setTimeout(() => {
      if (!loaded) { setFallback(true); }
    }, 10000);
    try {
      map = new maplibregl.Map({
        container: el.current,
        style: 'https://tiles.openfreemap.org/styles/liberty',
        center,
        zoom,
        attributionControl: {},
      });
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
      map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
      mapRef.current = map;
      map.on('error', () => { if (!loaded) setFallback(true); });
      map.on('load', () => {
        loaded = true;
        window.clearTimeout(timer);
        try { map?.resize(); } catch {}
        map?.addSource('radius', {
          type: 'geojson',
          data: circleGeoJSON(center, radiusKm || 0),
        });
        map?.addLayer({
          id: 'radius-fill',
          type: 'fill',
          source: 'radius',
          paint: { 'fill-color': '#0047FF', 'fill-opacity': 0.08 },
        });
        map?.addLayer({
          id: 'radius-line',
          type: 'line',
          source: 'radius',
          paint: { 'line-color': '#0047FF', 'line-width': 2, 'line-dasharray': [2, 2] },
        });
      });
    } catch {
      window.clearTimeout(timer);
      setFallback(true);
    }
    const onResize = () => { try { mapRef.current?.resize(); } catch {} };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(timer);
      try { map?.remove(); } catch {}
      mapRef.current = null;
    };
  }, [fallback]); // init once (unless fallback)

  // update center/radius
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fallback) return;
    map.easeTo({ center, zoom, duration: 600 });
    const src = map.getSource('radius') as maplibregl.GeoJSONSource | undefined;
    const data = circleGeoJSON(center, radiusKm || 0);
    if (src) src.setData(data as any);
    else if (map.isStyleLoaded()) {
      map.addSource('radius', { type: 'geojson', data: data as any });
      map.addLayer({ id: 'radius-fill', type: 'fill', source: 'radius', paint: { 'fill-color': '#0047FF', 'fill-opacity': 0.08 } });
      map.addLayer({ id: 'radius-line', type: 'line', source: 'radius', paint: { 'line-color': '#0047FF', 'line-width': 2, 'line-dasharray': [2, 2] } });
    }
  }, [center[0], center[1], zoom, radiusKm, fallback]);

  // markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fallback) return;
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];
    markers.forEach(mk => {
      const elMk = document.createElement('button');
      elMk.type = 'button';
      elMk.setAttribute('aria-label', mk.popup || 'Point sur la carte');
      const isSel = mk.id === selectedId;
      const size = isSel ? 20 : 16;
      elMk.style.width = `${size}px`;
      elMk.style.height = `${size}px`;
      elMk.style.borderRadius = mk.shape === 'square' ? '4px' : '50%';
      elMk.style.background = mk.color || '#FF5A5F';
      elMk.style.border = '3px solid #111';
      elMk.style.boxShadow = isSel ? '3px 3px 0 #111' : '2px 2px 0 #111';
      elMk.style.cursor = 'pointer';
      elMk.style.padding = '0';
      elMk.addEventListener('click', () => onSelect?.(mk.id));
      const marker = new maplibregl.Marker({ element: elMk }).setLngLat([mk.lng, mk.lat]);
      if (mk.popup) marker.setPopup(new maplibregl.Popup({ offset: 12 }).setHTML(mk.popup));
      marker.addTo(map);
      markersRef.current.push(marker);
    });
  }, [markers, selectedId, onSelect, fallback]);

  if (fallback) {
    return (
      <div className="mapview" style={{ width: '100%', background: '#E8E6DF' }}>
        <iframe
          title="Carte OpenStreetMap"
          src={osmEmbedUrl(center, radiusKm)}
          style={{ width: '100%', height, border: 0, display: 'block' }}
          loading="lazy"
        />
        <div style={{ padding: '8px 12px', fontSize: 12, color: '#434657', borderTop: '2px solid #111', background: '#fff', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>Carte interactive indisponible sur cet appareil : affichage OpenStreetMap. Les entreprises restent dans la liste ci-dessous.</span>
          <a href={osmEmbedUrl(center, radiusKm)} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', fontWeight: 700 }}>Ouvrir en plein écran</a>
        </div>
      </div>
    );
  }

  return <div ref={el} className="mapview" style={{ height, width: '100%', background: '#E8E6DF', position: 'relative', overflow: 'hidden' }} />;
}

function circleGeoJSON(center: [number, number], radiusKm: number) {
  if (!radiusKm || radiusKm <= 0) return { type: 'FeatureCollection', features: [] };
  const steps = 64;
  const coords: [number, number][] = [];
  const [lng, lat] = center;
  const latR = (radiusKm / 110.574);
  const lngR = (radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180) || 1));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    coords.push([lng + lngR * Math.cos(a), lat + latR * Math.sin(a)]);
  }
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } }],
  };
}
