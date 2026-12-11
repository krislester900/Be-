export type Place = {
  id: string;
  name: string;
  kind: 'entreprise' | 'ecole' | 'universite' | 'formation';
  category: string;
  lat: number;
  lng: number;
  address?: string;
  city?: string;
  website?: string;
  phone?: string;
  opening_hours?: string;
  distanceKm?: number;
};

export type GeoPoint = { lat: number; lng: number; label?: string };

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const NOMINATIM = 'https://nominatim.openstreetmap.org';

function toRad(v: number) { return (v * Math.PI) / 180; }
export function distanceKm(a: GeoPoint, b: GeoPoint) {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s1 = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s1)));
}

export async function geocodeCity(query: string): Promise<GeoPoint | null> {
  const q = query.trim();
  if (!q) return null;
  const url = `${NOMINATIM}/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`;
  const r = await fetch(url, { headers: { 'Accept': 'application/json' } });
  if (!r.ok) return null;
  const data = await r.json();
  if (!Array.isArray(data) || !data[0]) return null;
  return { lat: Number(data[0].lat), lng: Number(data[0].lon), label: data[0].display_name };
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const url = `${NOMINATIM}/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;
    const r = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!r.ok) return '';
    const data = await r.json();
    const a = data.address || {};
    return a.city || a.town || a.village || a.municipality || a.county || data.name || '';
  } catch { return ''; }
}

function esc(s: string) { return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

function normalizePlace(el: any, center: GeoPoint): Place | null {
  const tags = el.tags || {};
  const name = tags.name || tags['name:fr'] || tags.brand || tags.operator || '';
  if (!name) return null;
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  const addrParts = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  const city = tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || '';
  const website = tags.website || tags['contact:website'] || tags.url || '';
  const phone = tags.phone || tags['contact:phone'] || '';

  let kind: Place['kind'] = 'entreprise';
  let category = 'Entreprise';
  if (tags.amenity === 'university' || tags.building === 'university') { kind = 'universite'; category = 'Université'; }
  else if (tags.amenity === 'college') { kind = 'ecole'; category = 'Établissement supérieur'; }
  else if (tags.amenity === 'school') { kind = 'ecole'; category = 'École / Lycée'; }
  else if (tags.amenity === 'training' || tags.training) { kind = 'formation'; category = 'Formation'; }
  else if (tags.office) { kind = 'entreprise'; category = `Bureau (${tags.office})`; }
  else if (tags.industrial) { kind = 'entreprise'; category = 'Site industriel'; }
  else if (tags.shop) { kind = 'entreprise'; category = `Commerce (${tags.shop})`; }
  else if (tags.craft) { kind = 'entreprise'; category = `Artisanat (${tags.craft})`; }

  return {
    id: `${el.type}/${el.id}`,
    name,
    kind,
    category,
    lat, lng,
    address: addrParts || undefined,
    city: city || undefined,
    website: website || undefined,
    phone: phone || undefined,
    opening_hours: tags.opening_hours || undefined,
    distanceKm: Math.round(distanceKm(center, { lat, lng }) * 10) / 10,
  };
}

async function overpass(query: string): Promise<any[]> {
  const r = await fetch(OVERPASS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!r.ok) throw new Error(`Overpass ${r.status}`);
  const data = await r.json();
  return Array.isArray(data.elements) ? data.elements : [];
}

export async function fetchNearbyPlaces(center: GeoPoint, radiusM: number, kinds: Array<'entreprise'|'ecole'|'universite'>): Promise<Place[]> {
  const around = `around:${Math.max(200, Math.min(radiusM, 20000))},${center.lat},${center.lng}`;
  const blocks: string[] = [];
  if (kinds.includes('entreprise')) {
    blocks.push(`nwr["office"]["name"](${around});`);
    blocks.push(`nwr["industrial"]["name"](${around});`);
    blocks.push(`nwr["craft"]["name"](${around});`);
  }
  if (kinds.includes('ecole')) {
    blocks.push(`nwr["amenity"="school"]["name"](${around});`);
    blocks.push(`nwr["amenity"="college"]["name"](${around});`);
    blocks.push(`nwr["amenity"="training"]["name"](${around});`);
  }
  if (kinds.includes('universite')) {
    blocks.push(`nwr["amenity"="university"]["name"](${around});`);
  }
  if (blocks.length === 0) return [];
  const q = `[out:json][timeout:25];(${blocks.join('')});out center 80;`;
  const elements = await overpass(q);
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const el of elements) {
    const p = normalizePlace(el, center);
    if (!p) continue;
    if (seen.has(p.id)) continue;
    // filter by requested kinds (college may come with ecole)
    if (p.kind === 'universite' && !kinds.includes('universite')) continue;
    if ((p.kind === 'ecole' || p.kind === 'formation') && !kinds.includes('ecole') && !(kinds.includes('universite') && p.kind === 'ecole')) continue;
    if (p.kind === 'entreprise' && !kinds.includes('entreprise')) continue;
    seen.add(p.id);
    out.push(p);
  }
  out.sort((a,b) => (a.distanceKm||0) - (b.distanceKm||0));
  return out.slice(0, 80);
}

export function placePopup(p: Place): string {
  const lines = [
    `<strong>${esc(p.name)}</strong>`,
    `${esc(p.category)}`,
    p.address ? esc(p.address) : '',
    p.city ? esc(p.city) : '',
    typeof p.distanceKm === 'number' ? `${p.distanceKm} km` : '',
  ].filter(Boolean);
  return lines.join('<br/>');
}

export function mapsSearchUrl(name: string, city?: string) {
  const q = [name, city].filter(Boolean).join(' ');
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(q)}`;
}

export function jobsSearchUrl(role: string, city: string) {
  const q = [role, city, 'Côte d’Ivoire'].filter(Boolean).join(' ');
  return `https://www.google.com/search?q=${encodeURIComponent(q + ' offre emploi')}`;
}
