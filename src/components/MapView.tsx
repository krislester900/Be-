import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

export type MapMarker = {
  id: string;
  lng: number;
  lat: number;
  color?: string;
  popup?: string;
  shape?: 'circle' | 'square';
};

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

  useEffect(() => {
    if (!el.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: el.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center,
      zoom,
      attributionControl: {},
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    mapRef.current = map;
    map.on('load', () => {
      map.addSource('radius', {
        type: 'geojson',
        data: circleGeoJSON(center, radiusKm || 0),
      });
      map.addLayer({
        id: 'radius-fill',
        type: 'fill',
        source: 'radius',
        paint: { 'fill-color': '#0047FF', 'fill-opacity': 0.08 },
      });
      map.addLayer({
        id: 'radius-line',
        type: 'line',
        source: 'radius',
        paint: { 'line-color': '#0047FF', 'line-width': 2, 'line-dasharray': [2, 2] },
      });
    });
    return () => { map.remove(); mapRef.current = null; };
  }, []); // init once

  // update center/radius
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ center, zoom, duration: 600 });
    const src = map.getSource('radius') as maplibregl.GeoJSONSource | undefined;
    const data = circleGeoJSON(center, radiusKm || 0);
    if (src) src.setData(data as any);
    else if (map.isStyleLoaded()) {
      map.addSource('radius', { type: 'geojson', data: data as any });
      map.addLayer({ id: 'radius-fill', type: 'fill', source: 'radius', paint: { 'fill-color': '#0047FF', 'fill-opacity': 0.08 } });
      map.addLayer({ id: 'radius-line', type: 'line', source: 'radius', paint: { 'line-color': '#0047FF', 'line-width': 2, 'line-dasharray': [2, 2] } });
    }
  }, [center[0], center[1], zoom, radiusKm]);

  // markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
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
  }, [markers, selectedId, onSelect]);

  return <div ref={el} className="mapview" style={{ height, width: '100%', background: '#E8E6DF' }} />;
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
