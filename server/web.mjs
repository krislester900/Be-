// Outils Internet gratuits (sans clé) pour l'agent :
//  - Météo en direct via Open-Meteo (géocodage + prévision)
//  - Résumés Wikipédia (fr) pour les questions générales
// L'agent reçoit ces données dans son contexte et les reformule humainement.

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const UA = 'CapHorizon/1.0 (agent conversationnel, usage éducatif)';
const execFileAsync = promisify(execFile);

// Dernier recours réseau : curl (parfois plus fiable que fetch dans certains environnements).
async function fetchJsonCurl(url) {
  const { stdout } = await execFileAsync('curl', ['-s', '-m', '20', '-H', `User-Agent: ${UA}`, '-H', 'Accept: application/json', url], { timeout: 25000, maxBuffer: 2 * 1024 * 1024 });
  return JSON.parse(stdout);
}

async function fetchJson(url, timeoutMs = 20000, attempts = 2) {
  let lastError = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' }, signal: ctrl.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      lastError = e;
    } finally {
      clearTimeout(timer);
    }
    await new Promise(r => setTimeout(r, 600));
  }
  try { return await fetchJsonCurl(url); } catch {}
  throw lastError || new Error('Réseau indisponible');
}

const KNOWN_PLACES = [
  'Abidjan', 'Cocody', 'Yopougon', 'Marcory', 'Treichville', 'Adjamé', 'Koumassi', 'Port-Bouët',
  'Bingerville', 'Grand-Bassam', 'Bouaké', 'Yamoussoukro', 'Korhogo', 'San Pedro', 'Daloa',
  'Man', 'Odienné', 'Bondoukou', 'Abengourou', 'Gagnoa', 'Soubré', 'Grand Lahou', 'Divo', 'Agboville',
  'Paris', 'Lyon', 'Marseille', 'Dakar', 'Bamako', 'Ouagadougou', 'Conakry', 'Accra', 'Lagos',
];

function stripAccents(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function detectCity(text, profile, lycee) {
  const hay = stripAccents(text);
  for (const place of KNOWN_PLACES) {
    if (hay.includes(stripAccents(place))) return place;
  }
  const fromProfile = (profile?.city || '').replace(/\(.*\)/, '').trim();
  if (fromProfile) return fromProfile;
  const fromLycee = (lycee?.ville || '').replace(/\(.*\)/, '').trim();
  if (fromLycee) return fromLycee;
  return 'Abidjan';
}

async function getWeatherWttr(cityQuery) {
  const d = await fetchJson(`https://wttr.in/${encodeURIComponent(cityQuery)}?format=j1`, 12000, 1);
  const cur = d?.current_condition?.[0];
  if (!cur) throw new Error('Météo wttr.in indisponible');
  const area = d?.nearest_area?.[0] || {};
  const name = area.areaName?.[0]?.value || cityQuery;
  const country = area.country?.[0]?.value || '';
  const descRaw = cur.lang_fr?.[0]?.value || cur.weatherDesc?.[0]?.value || '';
  const DESC_FR = {
    'sunny': 'ensoleillé', 'clear': 'dégagé', 'partly cloudy': 'partiellement nuageux',
    'cloudy': 'nuageux', 'overcast': 'couvert', 'mist': 'brume', 'fog': 'brouillard',
    'patchy rain nearby': 'pluie passagère à proximité', 'light rain': 'pluie légère',
    'light rain shower': 'averses légères', 'moderate rain': 'pluie modérée',
    'heavy rain': 'pluie forte', 'thundery outbreaks possible': 'orages possibles',
    'patchy light rain': 'pluie légère par endroits',
  };
  const descFr = DESC_FR[descRaw.toLowerCase()] || descRaw;
  const today = d?.weather?.[0] || {};
  const temp = Number(cur.temp_C);
  const hum = Number(cur.humidity);
  const wind = Number(cur.windspeedKmph);
  const tmax = Number(today.tempMaxC); const tmin = Number(today.tempMinC);
  const text = `Météo en direct à ${name}${country ? ` (${country})` : ''} : ${Number.isFinite(temp) ? `${temp}°C` : 'température inconnue'}${descFr ? `, ${descFr.toLowerCase()}` : ''}${Number.isFinite(hum) ? `, humidité ${hum}%` : ''}${Number.isFinite(wind) ? `, vent ${wind} km/h` : ''}.` +
    `${Number.isFinite(tmax) && Number.isFinite(tmin) ? ` Aujourd'hui : min ${tmin}°C, max ${tmax}°C.` : ''}`;
  return {
    context: `DONNÉES MÉTÉO EN DIRECT (wttr.in, récupérées maintenant) : ${text} Réponds en utilisant ces chiffres, en une ou deux phrases naturelles.`,
    directReply: `Il fait ${Number.isFinite(temp) ? `${temp}°C` : '—'} à ${name}${descFr ? ` (${descFr.toLowerCase()})` : ''}${Number.isFinite(hum) ? `, avec ${hum}% d'humidité` : ''}${Number.isFinite(wind) ? ` et du vent à ${wind} km/h` : ''}.${Number.isFinite(tmax) && Number.isFinite(tmin) ? ` Aujourd'hui : entre ${tmin}°C et ${tmax}°C.` : ''}`,
  };
}

const WEATHER_LABELS = {
  0: 'ciel dégagé', 1: 'plutôt dégagé', 2: 'partiellement nuageux', 3: 'couvert',
  45: 'brouillard', 48: 'brouillard givrant',
  51: 'légère bruine', 53: 'bruine', 55: 'bruine dense',
  61: 'pluie faible', 63: 'pluie modérée', 65: 'pluie forte',
  66: 'pluie verglaçante', 67: 'pluie verglaçante',
  71: 'neige faible', 73: 'neige', 75: 'neige forte',
  80: 'averses légères', 81: 'averses', 82: 'averses fortes',
  95: 'orages', 96: 'orages avec grêle', 99: 'orages avec grêle',
};

async function getWeatherOpenMeteo(cityQuery) {
  const geo = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery)}&count=1&language=fr&format=json`, 12000, 1);
  const place = geo?.results?.[0];
  if (!place) return null;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&forecast_days=2&timezone=auto`;
  const fc = await fetchJson(url, 12000, 1);
  const cur = fc?.current || {};
  const today = fc?.daily || {};
  const label = WEATHER_LABELS[cur.weather_code] || 'temps variable';
  const temp = typeof cur.temperature_2m === 'number' ? Math.round(cur.temperature_2m) : null;
  const hum = typeof cur.relative_humidity_2m === 'number' ? Math.round(cur.relative_humidity_2m) : null;
  const wind = typeof cur.wind_speed_10m === 'number' ? Math.round(cur.wind_speed_10m) : null;
  const tmax = Array.isArray(today.temperature_2m_max) ? today.temperature_2m_max[0] : null;
  const tmin = Array.isArray(today.temperature_2m_min) ? today.temperature_2m_min[0] : null;
  const rain = Array.isArray(today.precipitation_probability_max) ? today.precipitation_probability_max[0] : null;
  const cityName = place.name || cityQuery;
  const country = place.country ? ` (${place.country})` : '';
  const text = `Météo en direct à ${cityName}${country} : ${temp !== null ? `${temp}°C` : 'température inconnue'}, ${label}` +
    `${hum !== null ? `, humidité ${hum}%` : ''}${wind !== null ? `, vent ${wind} km/h` : ''}.` +
    `${tmax !== null && tmin !== null ? ` Aujourd'hui : min ${Math.round(tmin)}°C, max ${Math.round(tmax)}°C.` : ''}` +
    `${rain !== null ? ` Probabilité de pluie : ${rain}%.` : ''}`;
  return {
    context: `DONNÉES MÉTÉO EN DIRECT (Open-Meteo, récupérées maintenant) : ${text} Réponds en utilisant ces chiffres, en une ou deux phrases naturelles.`,
    directReply: `Il fait ${temp !== null ? `${temp}°C` : '—'} à ${cityName} (${label})${hum !== null ? `, avec ${hum}% d'humidité` : ''}${wind !== null ? ` et du vent à ${wind} km/h` : ''}.${tmax !== null && tmin !== null ? ` Aujourd'hui : entre ${Math.round(tmin)}°C et ${Math.round(tmax)}°C.` : ''}${rain !== null ? ` Probabilité de pluie : ${rain}%.` : ''}`,
  };
}

export async function getWeather(cityQuery) {
  // Les deux fournisseurs en parallèle : le premier qui répond gagne
  // (réseau parfois capricieux selon l'hébergeur).
  return Promise.any([getWeatherWttr(cityQuery), getWeatherOpenMeteo(cityQuery)]);
}

function cleanWikiQuery(q) {
  return String(q || '')
    .replace(/[?¿!]+$/g, '')
    .replace(/^(dis-moi|dis nous|peux-tu|pourrais-tu|tu peux|explique(-moi)?|raconte(-moi)?|parle(-moi)? de|c'est quoi|qu'est-ce que|qu'est ce que|qui est|où se trouve|ou se trouve|que signifie|c'est qui)\s+/i, '')
    .replace(/^(la|le|les|l'|un|une|des|du|de)\s+/i, '')
    .replace(/\s+(se trouve|est situé|est situee?)\s+(où|ou)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function getWikiSummary(question) {
  const query = cleanWikiQuery(question);
  if (query.length < 3) return null;
  const url = `https://fr.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&redirects=1&format=json&titles=${encodeURIComponent(query)}`;
  const d = await fetchJson(url, 10000, 1);
  const pages = d?.query?.pages || {};
  const page = Object.values(pages)[0];
  const extract = String(page?.extract || '').replace(/\s+/g, ' ').trim();
  if (!extract) return null;
  const title = page.title || query;
  const snippet = extract.slice(0, 900);
  return {
    context: `RÉSUMÉ WIKIPÉDIA FR (« ${title} », source externe récupérée maintenant) : ${snippet} Reformule avec tes mots, simplement, pour un élève ; ne cite pas de code ni de lien brut.`,
    directReply: `${title} — ${snippet.slice(0, 600)}${extract.length > 600 ? '…' : ''}`,
    title,
  };
}

const WEATHER_RE = /météo|meteo|quel temps|temps qu'il fait|il fait combien|température|pluie|humidité|vent fort/i;
const DOMAIN_RE = /budget|salaire|orientation|filière|ecole|école|emploi|offre|cv|notes|moyenne|plan|stress|bac|objectif|candidature/i;

export function wantsWeather(text) { return WEATHER_RE.test(text || ''); }

export function wantsWiki(text) {
  const q = String(text || '');
  if (WEATHER_RE.test(q)) return false;
  if (/c'est quoi|qu'est-ce|qui est|c'est qui|où se trouve|capitale|définition|definition|que signifie|explique|raconte/i.test(q)) return true;
  if (q.trim().endsWith('?') && !DOMAIN_RE.test(q)) return true;
  return false;
}

/**
 * Contexte Internet éventuel pour la dernière question de l'utilisateur.
 * Retourne null si rien de pertinent (l'agent répond alors normalement).
 */
export async function getLiveContext(lastUserText, profile, lycee) {
  try {
    if (wantsWeather(lastUserText)) {
      const city = detectCity(lastUserText, profile, lycee);
      let w = null;
      for (let i = 0; i < 1 && !w; i++) {
        try { w = await getWeather(city); } catch { w = null; }
      }
      if (w) return w;
    }
    if (wantsWiki(lastUserText)) {
      const w = await getWikiSummary(lastUserText);
      if (w) return w;
    }
  } catch { /* Internet optionnel : l'agent répond sans, jamais d'erreur visible */ }
  return null;
}
