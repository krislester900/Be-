import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, uid, hashPassword, verifyPassword, createSession, getSessionUser, deleteSession } from './server/db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 4174);
const HOST = process.env.HOST || '127.0.0.1';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const db = openDb(DATA_DIR);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp',
};

function send(res, status, body, headers = {}) {
  const isStr = typeof body === 'string';
  const data = isStr ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': isStr ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || '',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
    ...headers,
  });
  res.end(data);
}
function json(res, status, obj, extraHeaders={}) { send(res, status, obj, extraHeaders); }

async function readBody(req) {
  let data = '';
  for await (const chunk of req) { data += chunk; if (data.length > 2_000_000) throw new Error('Body too large'); }
  return data ? JSON.parse(data) : {};
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  raw.split(';').forEach(p => { const i=p.indexOf('='); if(i>0) out[p.slice(0,i).trim()]=decodeURIComponent(p.slice(i+1).trim()); });
  return out;
}
function setSessionCookie(res, token, maxAgeDays=30) {
  const parts = [`ch_session=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeDays*86400}`];
  res.setHeader('Set-Cookie', parts.join('; '));
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'ch_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}
function authUser(req) {
  const cookies = parseCookies(req);
  return getSessionUser(db, cookies.ch_session);
}
function requireAuth(req, res) {
  const user = authUser(req);
  if (!user) { json(res, 401, { error: 'AUTH_REQUIRED', message: 'Connexion requise.' }); return null; }
  return user;
}

function safeEmail(v) { return String(v||'').trim().toLowerCase(); }
function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }

/* ---------- AUTH ---------- */
async function handleRegister(req, res) {
  const { email: rawEmail, password, name } = await readBody(req);
  const email = safeEmail(rawEmail);
  if (!validEmail(email)) return json(res, 400, { error: 'INVALID_EMAIL', message: 'Email invalide.' });
  if (typeof password !== 'string' || password.length < 6) return json(res, 400, { error: 'WEAK_PASSWORD', message: 'Mot de passe trop court (6 caractères min).' });
  const exists = db.prepare('SELECT id FROM users WHERE email=?').get(email);
  if (exists) return json(res, 409, { error: 'EMAIL_EXISTS', message: 'Un compte existe déjà avec cet email.' });
  const id = uid('usr');
  db.prepare('INSERT INTO users (id,email,name,password_hash,created_at) VALUES (?,?,?,?,?)')
    .run(id, email, String(name||'').trim().slice(0,80), hashPassword(password), new Date().toISOString());
  const sess = createSession(db, id);
  setSessionCookie(res, sess.token);
  return json(res, 200, { user: { id, email, name: String(name||'').trim().slice(0,80) } });
}

async function handleLogin(req, res) {
  const { email: rawEmail, password } = await readBody(req);
  const email = safeEmail(rawEmail);
  const row = db.prepare('SELECT id,email,name,password_hash FROM users WHERE email=?').get(email);
  if (!row || !verifyPassword(String(password||''), row.password_hash)) {
    return json(res, 401, { error: 'BAD_CREDENTIALS', message: 'Email ou mot de passe incorrect.' });
  }
  const sess = createSession(db, row.id);
  setSessionCookie(res, sess.token);
  return json(res, 200, { user: { id: row.id, email: row.email, name: row.name } });
}

async function handleLogout(req, res) {
  const cookies = parseCookies(req);
  deleteSession(db, cookies.ch_session);
  clearSessionCookie(res);
  return json(res, 200, { ok: true });
}

async function handleMe(req, res) {
  const user = authUser(req);
  return json(res, 200, { user: user || null });
}

/* ---------- STATE ---------- */
async function handleGetState(req, res) {
  const user = requireAuth(req, res); if (!user) return;
  const row = db.prepare('SELECT profile_json,goals_json,applications_json,cv_style_json,updated_at FROM user_state WHERE user_id=?').get(user.id);
  if (!row) return json(res, 200, { state: null });
  return json(res, 200, { state: {
    profile: safeParse(row.profile_json, {}),
    goals: safeParse(row.goals_json, []),
    applications: safeParse(row.applications_json, []),
    cvStyle: safeParse(row.cv_style_json, { template:'moderne', accent:'#0047FF' }),
    updatedAt: row.updated_at,
  }});
}
function safeParse(s, fallback) { try { return JSON.parse(s); } catch { return fallback; } }

async function handlePutState(req, res) {
  const user = requireAuth(req, res); if (!user) return;
  const body = await readBody(req);
  const profile = body.profile && typeof body.profile === 'object' ? body.profile : {};
  const goals = Array.isArray(body.goals) ? body.goals : [];
  const applications = Array.isArray(body.applications) ? body.applications : [];
  const cvStyle = body.cvStyle && typeof body.cvStyle === 'object' ? body.cvStyle : { template:'moderne', accent:'#0047FF' };
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO user_state (user_id,profile_json,goals_json,applications_json,cv_style_json,updated_at)
    VALUES (?,?,?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET profile_json=excluded.profile_json, goals_json=excluded.goals_json,
      applications_json=excluded.applications_json, cv_style_json=excluded.cv_style_json, updated_at=excluded.updated_at
  `).run(user.id, JSON.stringify(profile), JSON.stringify(goals), JSON.stringify(applications), JSON.stringify(cvStyle), now);
  return json(res, 200, { ok: true, updatedAt: now });
}

/* ---------- FEEDBACK ---------- */
async function handleFeedback(req, res) {
  const body = await readBody(req);
  const message = String(body.message || '').trim().slice(0, 4000);
  if (!message) return json(res, 400, { error: 'EMPTY', message: 'Message requis.' });
  const user = authUser(req);
  db.prepare('INSERT INTO feedback (id,user_id,email,page,rating,message,created_at) VALUES (?,?,?,?,?,?,?)')
    .run(uid('fb'), user?.id || null, String(body.email||user?.email||'').slice(0,200), String(body.page||'').slice(0,200),
      Number.isFinite(Number(body.rating)) ? Number(body.rating) : null, message, new Date().toISOString());
  return json(res, 200, { ok: true });
}

/* ---------- AUTO SOURCE (position -> sources) ---------- */
function sourceForCountry(countryCode) {
  const cc = String(countryCode||'').toUpperCase();
  const map = {
    FR: { jobs: [{ name: 'France Travail', url: 'https://candidat.francetravail.fr/offres/recherche' }, { name: 'Welcome to the Jungle', url: 'https://www.welcometothejungle.com/fr/jobs' }, { name: 'Indeed France', url: 'https://fr.indeed.com/' }], schools: [{ name: 'Onisep / Parcoursup', url: 'https://www.parcoursup.gouv.fr/' }, { name: 'Onisep', url: 'https://www.onisep.fr/' }], training: [{ name: 'Mon Compte Formation', url: 'https://www.moncompteformation.gouv.fr/' }] },
    CI: { jobs: [{ name: 'Emploi.ci', url: 'https://www.emploi.ci/recherche-jobs-cote-ivoire' }, { name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/' }], schools: [{ name: 'MESRS Côte d’Ivoire', url: 'https://www.enseignement.gouv.ci/' }], training: [{ name: 'Agence Emploi Jeunes', url: 'https://agenceemploijeunes.ci/' }] },
    SN: { jobs: [{ name: 'Emploi.sn', url: 'https://www.emploi.sn/' }, { name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/' }], schools: [{ name: 'Campusen', url: 'https://www.campusen.sn/' }], training: [] },
    MA: { jobs: [{ name: 'MarocAnnonces', url: 'https://www.marocannonces.com/' }, { name: 'ReKrute', url: 'https://www.rekrute.com/' }], schools: [{ name: 'Mon Master', url: 'https://www.monmaster.ma/' }], training: [] },
  };
  const def = { jobs: [{ name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/' }, { name: 'Indeed', url: 'https://www.indeed.com/' }], schools: [{ name: 'Google Maps (écoles/universités)', url: 'https://www.google.com/maps/search/ecoles+universites' }], training: [{ name: 'Coursera', url: 'https://www.coursera.org/' }, { name: 'OpenClassrooms', url: 'https://openclassrooms.com/' }] };
  return { countryCode: cc || 'GLOBAL', ...(map[cc] || def), isDefault: !map[cc] };
}

async function handleSources(req, res) {
  const u = new URL(req.url, `http://${req.headers.host||'localhost'}`);
  const lat = Number(u.searchParams.get('lat'));
  const lng = Number(u.searchParams.get('lng'));
  const countryQ = (u.searchParams.get('country') || '').toUpperCase();
  let countryCode = countryQ;
  let city = '', country = '';
  if ((!countryCode || countryCode.length !== 2) && Number.isFinite(lat) && Number.isFinite(lng)) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {
        headers: { 'Accept': 'application/json', 'User-Agent': 'CapHorizon/1.0' }
      });
      if (r.ok) {
        const d = await r.json();
        const a = d.address || {};
        countryCode = (a.country_code || '').toUpperCase();
        city = a.city || a.town || a.village || a.municipality || '';
        country = a.country || '';
      }
    } catch (e) {
      // fallback: use a simple mapping based on lat/lng for major regions
      if (lat > 41 && lat < 51 && lng > -5 && lng < 10) countryCode = 'FR';
      else if (lat > 4 && lat < 11 && lng > -8 && lng < -2) countryCode = 'CI';
      else if (lat > 12 && lat < 17 && lng > -18 && lng < -11) countryCode = 'SN';
      else if (lat > 27 && lat < 36 && lng > -13 && lng < -1) countryCode = 'MA';
    }
  }
  const sources = sourceForCountry(countryCode);
  return json(res, 200, { ok: true, location: { lat: Number.isFinite(lat)?lat:null, lng: Number.isFinite(lng)?lng:null, city, country, countryCode: sources.countryCode }, sources });
}

/* ---------- CHAT (Gemini) ---------- */
function systemPrompt(profile, goals, applications) {
  const p = profile || {};
  const budget = {
    salaireVise: p.targetSalary || 0,
    transportMensuel: p.transportMonthly || 0,
    logementMensuel: p.housingMonthly || 0,
    nourritureMensuel: p.foodMonthly || 0,
    autresChargesMensuel: p.otherMonthly || 0,
    epargneVisee: p.savingsGoal || 0,
  };
  const resteApresTransport = budget.salaireVise - budget.transportMensuel;
  const totalCharges = budget.logementMensuel + budget.nourritureMensuel + budget.autresChargesMensuel;
  const resteApresCharges = resteApresTransport - totalCharges;
  const resteApresEpargne = resteApresCharges - budget.epargneVisee;
  return `Tu es CapHorizon, un conseiller bienveillant, concret et franc pour les étudiants et chercheurs d'emploi.
Tu aides sur 3 sujets: (1) orientation (filières/métiers/écoles selon la personne, pas seulement les notes), (2) recherche d'emploi (offres adaptées, candidature, CV), (3) budget "salaire réel" (transport, charges, épargne, reste à vivre).
Règles:
- Réponds en français, de façon claire et structurée (listes courtes, étapes concrètes).
- Pose des questions précises si une info manque avant de conclure.
- Personnalise selon le profil fourni. Ne fais pas de suppositions non justifiées.
- Pour le budget, calcule explicitement: salaire - transport = reste après transport; puis - charges = reste après charges; puis - épargne = reste à vivre. Dis si c'est tenable.
- Si l'offre n'est pas tenable, propose des leviers (négocier, se rapprocher, télétravail, formation pour viser plus).
- Ne promets pas de "scanner tout internet"; propose des actions réalistes.
- Reste concis mais utile.

PROFIL UTILISATEUR (JSON):
${JSON.stringify({ ...p, budgetCalcule: { ...budget, resteApresTransport, totalCharges, resteApresCharges, resteApresEpargne } }, null, 2)}

OBJECTIFS:
${JSON.stringify(goals || [], null, 2)}

CANDIDATURES:
${JSON.stringify(applications || [], null, 2)}`;
}

async function handleChat(req, res) {
  try {
    const body = await readBody(req);
    const { messages = [], profile = {}, goals = [], applications = [] } = body;
    if (!GEMINI_API_KEY) {
      return json(res, 200, { reply: null, error: 'NO_API_KEY', message: "Aucune clé GEMINI_API_KEY configurée côté serveur." });
    }
    const system = systemPrompt(profile, goals, applications);
    const contents = [];
    for (const m of messages.slice(-20)) {
      const role = m.role === 'agent' || m.role === 'assistant' ? 'model' : 'user';
      const text = String(m.text || '').slice(0, 4000);
      if (!text) continue;
      contents.push({ role, parts: [{ text }] });
    }
    if (contents.length === 0) return json(res, 400, { error: 'EMPTY', message: 'Message vide.' });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const payload = { systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.7, maxOutputTokens: 800 } };
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = data?.error?.message || `Erreur Gemini (${r.status})`;
      return json(res, 200, { reply: null, error: 'GEMINI_ERROR', message: msg });
    }
    const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join('\n') || '';
    if (!reply) return json(res, 200, { reply: null, error: 'EMPTY_REPLY', message: 'Réponse vide du modèle.' });
    return json(res, 200, { reply });
  } catch (e) {
    return json(res, 200, { reply: null, error: 'SERVER_ERROR', message: String(e.message || e) });
  }
}

/* ---------- STATIC ---------- */
function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(DIST)) return send(res, 403, 'Forbidden');
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) filePath = path.join(DIST, 'index.html');
  if (!fs.existsSync(filePath)) return send(res, 404, 'Not found. Lancez "npm run build" d\'abord.');
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = req.url || '/';
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || '', 'Access-Control-Allow-Credentials':'true', 'Access-Control-Allow-Headers':'Content-Type', 'Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS' }); return res.end(); }
    if (req.method === 'GET' && url === '/api/health') return json(res, 200, { ok: true, hasKey: Boolean(GEMINI_API_KEY), model: GEMINI_MODEL, auth: true, db: true });
    if (req.method === 'POST' && url.startsWith('/api/chat')) return await handleChat(req, res);
    if (req.method === 'POST' && url === '/api/auth/register') return await handleRegister(req, res);
    if (req.method === 'POST' && url === '/api/auth/login') return await handleLogin(req, res);
    if (req.method === 'POST' && url === '/api/auth/logout') return await handleLogout(req, res);
    if (req.method === 'GET' && url === '/api/auth/me') return await handleMe(req, res);
    if (req.method === 'GET' && url === '/api/state') return await handleGetState(req, res);
    if (req.method === 'PUT' && url === '/api/state') return await handlePutState(req, res);
    if (req.method === 'POST' && url === '/api/feedback') return await handleFeedback(req, res);
    if (req.method === 'GET' && url.startsWith('/api/sources')) return await handleSources(req, res);
    return serveStatic(req, res);
  } catch (e) {
    return json(res, 500, { error: 'SERVER_ERROR', message: String(e?.message || e) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`CapHorizon server running at http://${HOST}:${PORT}`);
  console.log(`Gemini key: ${GEMINI_API_KEY ? 'configurée' : 'MANQUANTE (GEMINI_API_KEY)'}`);
  console.log(`DB: ${path.join(DATA_DIR, 'caphorizon.db')}`);
});
