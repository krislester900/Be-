import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, uid, hashPassword, verifyPassword, createSession, getSessionUser, deleteSession, replaceJobsForSource, listCompanyJobs, pruneJobsFromSources } from './server/db.mjs';
import { fetchAllCompanyJobs } from './server/jobs.mjs';
import { JOB_SOURCES, jobSourcesSummary } from './server/jobSources.mjs';
import { getLiveContext, wantsWeather } from './server/web.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Charge .env a cote de server.mjs (secrets locaux, jamais commites).
// Les variables deja presentes dans l'environnement restent prioritaires.
(function loadDotEnv() {
  try {
    const file = path.join(__dirname, '.env');
    if (!fs.existsSync(file)) return;
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)?\s*$/);
      if (!m || line.trimStart().startsWith('#')) continue;
      const key = m[1];
      let value = (m[2] || '').trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {}
})();
const DIST = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
// OpenRouter (recommandé pour démarrer) : un seul endpoint compatible OpenAI
// pour des centaines de modèles, dont des gratuits performants (suffixe :free).
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || '';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free';
const AI_PROVIDER = (process.env.AI_PROVIDER || 'auto').toLowerCase(); // auto | openrouter | gemini
// Compte administrateur : seul ce compte voit les informations sensibles
// (configuration IA/OAuth, détails techniques) dans l'interface et l'API.
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'krislester900@gmail.com').toLowerCase();
function isAdminEmail(email) { return String(email || '').toLowerCase() === ADMIN_EMAIL; }

function activeAiProvider() {
  if (AI_PROVIDER === 'openrouter' && OPENROUTER_API_KEY) return 'openrouter';
  if (AI_PROVIDER === 'gemini' && GEMINI_API_KEY) return 'gemini';
  if (OPENROUTER_API_KEY) return 'openrouter';
  if (GEMINI_API_KEY) return 'gemini';
  return null;
}
function activeAiModel() {
  const p = activeAiProvider();
  return p === 'openrouter' ? OPENROUTER_MODEL : p === 'gemini' ? GEMINI_MODEL : OPENROUTER_MODEL;
}
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const LINKEDIN_CLIENT_ID = process.env.LINKEDIN_CLIENT_ID || '';
const LINKEDIN_CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET || '';
const _rawRedirectBase = process.env.OAUTH_REDIRECT_BASE || '';
const OAUTH_REDIRECT_BASE = (
  process.env.APP_URL && (!_rawRedirectBase || /127\.0\.0\.1|localhost/.test(_rawRedirectBase))
    ? process.env.APP_URL
    : (_rawRedirectBase || `http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`)
).replace(/\/+$/, '');
const COOKIE_ATTRS = OAUTH_REDIRECT_BASE.startsWith('https://') ? 'SameSite=None; Secure' : 'SameSite=Lax';
const db = openDb(DATA_DIR);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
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
  const parts = [`ch_session=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', COOKIE_ATTRS, `Max-Age=${maxAgeDays*86400}`];
  res.setHeader('Set-Cookie', parts.join('; '));
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `ch_session=; Path=/; HttpOnly; ${COOKIE_ATTRS}; Max-Age=0`);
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
  db.prepare('INSERT INTO users (id,email,name,password_hash,provider,created_at) VALUES (?,?,?,?,?,?)')
    .run(id, email, String(name||'').trim().slice(0,80), hashPassword(password), 'email', new Date().toISOString());
  const sess = createSession(db, id);
  setSessionCookie(res, sess.token);
  return json(res, 200, { user: { id, email, name: String(name||'').trim().slice(0,80), provider: 'email', avatar_url: null, isAdmin: isAdminEmail(email) } });
}

async function handleLogin(req, res) {
  const { email: rawEmail, password } = await readBody(req);
  const email = safeEmail(rawEmail);
  const row = db.prepare('SELECT id,email,name,password_hash,provider FROM users WHERE email=?').get(email);
  if (!row || row.provider !== 'email' || !verifyPassword(String(password||''), row.password_hash)) {
    return json(res, 401, { error: 'BAD_CREDENTIALS', message: 'Email ou mot de passe incorrect.' });
  }
  const sess = createSession(db, row.id);
  setSessionCookie(res, sess.token);
  return json(res, 200, { user: { id: row.id, email: row.email, name: row.name, provider: row.provider, avatar_url: null, isAdmin: isAdminEmail(row.email) } });
}

async function handleLogout(req, res) {
  const cookies = parseCookies(req);
  deleteSession(db, cookies.ch_session);
  clearSessionCookie(res);
  return json(res, 200, { ok: true });
}

async function handleMe(req, res) {
  const user = authUser(req);
  if (!user) return json(res, 200, { user: null });
  // fetch provider info from db
  const row = db.prepare('SELECT provider, avatar_url FROM users WHERE id=?').get(user.id);
  return json(res, 200, { user: { ...user, isAdmin: isAdminEmail(user.email), provider: row?.provider || 'email', avatar_url: row?.avatar_url || null } });
}

// --- OAuth helpers ---
// L'état OAuth est signé (HMAC) et vérifiable sans cookie : indispensable quand
// le front tourne sur un autre domaine (Cloudflare) et que le navigateur bloque
// les cookies tiers (Safari, navigation privée).
const OAUTH_STATE_SECRET = process.env.OAUTH_STATE_SECRET || GOOGLE_CLIENT_SECRET || crypto.randomBytes(32).toString('hex');
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
function signStatePayload(payload) {
  return crypto.createHmac('sha256', OAUTH_STATE_SECRET).update(payload).digest('base64url');
}
function generateState() {
  const payload = `${Date.now()}.${crypto.randomBytes(8).toString('hex')}`;
  return `${payload}.${signStatePayload(payload)}`;
}
function verifySignedState(state) {
  if (typeof state !== 'string' || state.length > 300) return false;
  const i = state.lastIndexOf('.');
  if (i <= 0) return false;
  const payload = state.slice(0, i);
  const sig = state.slice(i + 1);
  const expected = signStatePayload(payload);
  if (sig.length !== expected.length) return false;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  } catch { return false; }
  const ts = Number(payload.split('.')[0]);
  return Number.isFinite(ts) && ts > 0 && Date.now() - ts < OAUTH_STATE_TTL_MS;
}
function stateIsValid(state, savedState) {
  if (verifySignedState(state)) return true;   // sans cookie (cross-site)
  return Boolean(state) && state === savedState; // ancien mode cookie
}
function setOAuthStateCookie(res, state) {
  res.setHeader('Set-Cookie', `ch_oauth_state=${state}; Path=/; HttpOnly; ${COOKIE_ATTRS}; Max-Age=600`);
}
function getAndClearOAuthState(req, res) {
  const cookies = parseCookies(req);
  const state = cookies.ch_oauth_state;
  if (state) clearOAuthStateCookie(res);
  return state;
}
function clearOAuthStateCookie(res) {
  res.setHeader('Set-Cookie', `ch_oauth_state=; Path=/; HttpOnly; ${COOKIE_ATTRS}; Max-Age=0`);
}
async function exchangeCodeForToken(tokenUrl, params) {
  const r = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
    body: new URLSearchParams(params).toString()
  });
  return r.json();
}
async function fetchUserInfo(userInfoUrl, accessToken) {
  const r = await fetch(userInfoUrl, { headers: { 'Authorization': `Bearer ${accessToken}` } });
  return r.json();
}
function upsertOAuthUser(db, { email, name, avatar_url, provider, provider_id, access_token, refresh_token, expires_in }) {
  const existing = db.prepare('SELECT id FROM users WHERE provider=? AND provider_id=?').get(provider, provider_id);
  let userId;
  const now = new Date().toISOString();
  const exp = expires_in ? new Date(Date.now() + expires_in * 1000).toISOString() : null;
  if (existing) {
    userId = existing.id;
    db.prepare(`UPDATE users SET name=?, avatar_url=?, access_token=?, refresh_token=?, token_expires_at=?, email=COALESCE(NULLIF(email,''),?) WHERE id=?`)
      .run(name, avatar_url, access_token, refresh_token, exp, email, userId);
  } else {
    // check if email exists with different provider
    const byEmail = email ? db.prepare('SELECT id FROM users WHERE email=?').get(email) : null;
    if (byEmail) {
      userId = byEmail.id;
      db.prepare(`UPDATE users SET provider=?, provider_id=?, avatar_url=?, access_token=?, refresh_token=?, token_expires_at=?, name=COALESCE(NULLIF(name,''),?) WHERE id=?`)
        .run(provider, provider_id, avatar_url, access_token, refresh_token, exp, name, userId);
    } else {
      userId = uid('usr');
      db.prepare(`INSERT INTO users (id,email,name,avatar_url,provider,provider_id,access_token,refresh_token,token_expires_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`)
        .run(userId, email || '', name, avatar_url, provider, provider_id, access_token, refresh_token, exp, now);
    }
  }
  return userId;
}

// --- Google OAuth ---
async function handleGoogleAuth(req, res) {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return json(res, 501, { error: 'NOT_CONFIGURED', message: 'Google OAuth non configuré (GOOGLE_CLIENT_ID/SECRET).' });
  const state = generateState();
  setOAuthStateCookie(res, state);
  const redirectUri = `${OAUTH_REDIRECT_BASE}/api/auth/google/callback`;
  const scope = 'openid email profile';
  const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code', scope, state, access_type: 'offline', prompt: 'consent' })}`;
  return json(res, 200, { url });
}

async function handleGoogleCallback(req, res) {
  const u = new URL(req.url, `http://${req.headers.host||'localhost'}`);
  const code = u.searchParams.get('code');
  const state = u.searchParams.get('state');
  const savedState = getAndClearOAuthState(req, res);
  if (!code || !stateIsValid(state, savedState)) return send(res, 400, 'Invalid OAuth state', { 'Content-Type': 'text/plain' });
  try {
    const tokenRes = await exchangeCodeForToken('https://oauth2.googleapis.com/token', {
      code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: `${OAUTH_REDIRECT_BASE}/api/auth/google/callback`, grant_type: 'authorization_code'
    });
    if (tokenRes.error) throw new Error(tokenRes.error_description || tokenRes.error);
    const userInfo = await fetchUserInfo('https://www.googleapis.com/oauth2/v2/userinfo', tokenRes.access_token);
    const userId = upsertOAuthUser(db, {
      email: userInfo.email, name: userInfo.name, avatar_url: userInfo.picture,
      provider: 'google', provider_id: userInfo.id,
      access_token: tokenRes.access_token, refresh_token: tokenRes.refresh_token, expires_in: tokenRes.expires_in
    });
    const sess = createSession(db, userId);
    setSessionCookie(res, sess.token);
    res.writeHead(302, { Location: '/profil' });
    res.end();
  } catch (e) {
    console.error('Google OAuth error:', e);
    res.writeHead(302, { Location: '/connexion?error=google_failed' });
    res.end();
  }
}

// --- LinkedIn OAuth ---
async function handleLinkedInAuth(req, res) {
  if (!LINKEDIN_CLIENT_ID || !LINKEDIN_CLIENT_SECRET) return json(res, 501, { error: 'NOT_CONFIGURED', message: 'LinkedIn OAuth non configuré (LINKEDIN_CLIENT_ID/SECRET).' });
  const state = generateState();
  setOAuthStateCookie(res, state);
  const redirectUri = `${OAUTH_REDIRECT_BASE}/api/auth/linkedin/callback`;
  const scope = 'openid profile email w_member_social';
  const url = `https://www.linkedin.com/oauth/v2/authorization?${new URLSearchParams({ response_type: 'code', client_id: LINKEDIN_CLIENT_ID, redirect_uri: redirectUri, scope, state })}`;
  return json(res, 200, { url });
}

async function handleLinkedInCallback(req, res) {
  const u = new URL(req.url, `http://${req.headers.host||'localhost'}`);
  const code = u.searchParams.get('code');
  const state = u.searchParams.get('state');
  const savedState = getAndClearOAuthState(req, res);
  if (!code || !stateIsValid(state, savedState)) return send(res, 400, 'Invalid OAuth state', { 'Content-Type': 'text/plain' });
  try {
    const tokenRes = await exchangeCodeForToken('https://www.linkedin.com/oauth/v2/accessToken', {
      code, client_id: LINKEDIN_CLIENT_ID, client_secret: LINKEDIN_CLIENT_SECRET,
      redirect_uri: `${OAUTH_REDIRECT_BASE}/api/auth/linkedin/callback`, grant_type: 'authorization_code'
    });
    if (tokenRes.error) throw new Error(tokenRes.error_description || tokenRes.error);
    // Get profile (v2/userinfo for OpenID, or /v2/me for basic profile)
    const userInfo = await fetchUserInfo('https://api.linkedin.com/v2/userinfo', tokenRes.access_token);
    const userId = upsertOAuthUser(db, {
      email: userInfo.email, name: userInfo.name, avatar_url: userInfo.picture,
      provider: 'linkedin', provider_id: userInfo.sub,
      access_token: tokenRes.access_token, refresh_token: tokenRes.refresh_token, expires_in: tokenRes.expires_in
    });
    const sess = createSession(db, userId);
    setSessionCookie(res, sess.token);
    res.writeHead(302, { Location: '/profil' });
    res.end();
  } catch (e) {
    console.error('LinkedIn OAuth error:', e);
    res.writeHead(302, { Location: '/connexion?error=linkedin_failed' });
    res.end();
  }
}

// --- Link/Unlink OAuth accounts (for connected user) ---
async function handleLinkAccount(req, res) {
  const user = requireAuth(req, res); if (!user) return;
  const { provider } = await readBody(req); // 'google' or 'linkedin'
  if (provider === 'google') {
    if (!GOOGLE_CLIENT_ID) return json(res, 501, { error: 'NOT_CONFIGURED' });
    const state = generateState();
    setOAuthStateCookie(res, state);
    const redirectUri = `${OAUTH_REDIRECT_BASE}/api/auth/google/link/callback`;
    const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email profile', state, access_type: 'offline', prompt: 'consent' })}`;
    return json(res, 200, { url });
  }
  if (provider === 'linkedin') {
    if (!LINKEDIN_CLIENT_ID) return json(res, 501, { error: 'NOT_CONFIGURED' });
    const state = generateState();
    setOAuthStateCookie(res, state);
    const redirectUri = `${OAUTH_REDIRECT_BASE}/api/auth/linkedin/link/callback`;
    const url = `https://www.linkedin.com/oauth/v2/authorization?${new URLSearchParams({ response_type: 'code', client_id: LINKEDIN_CLIENT_ID, redirect_uri: redirectUri, scope: 'openid profile email w_member_social', state })}`;
    return json(res, 200, { url });
  }
  return json(res, 400, { error: 'INVALID_PROVIDER' });
}

async function handleGoogleLinkCallback(req, res) {
  const u = new URL(req.url, `http://${req.headers.host||'localhost'}`);
  const code = u.searchParams.get('code');
  const state = u.searchParams.get('state');
  const savedState = getAndClearOAuthState(req, res);
  const user = authUser(req);
  if (!user || !code || !stateIsValid(state, savedState)) return res.writeHead(302, { Location: '/connexion?error=link_failed' }), res.end();
  try {
    const tokenRes = await exchangeCodeForToken('https://oauth2.googleapis.com/token', {
      code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: `${OAUTH_REDIRECT_BASE}/api/auth/google/link/callback`, grant_type: 'authorization_code'
    });
    const userInfo = await fetchUserInfo('https://www.googleapis.com/oauth2/v2/userinfo', tokenRes.access_token);
    db.prepare(`UPDATE users SET provider='google', provider_id=?, avatar_url=?, access_token=?, refresh_token=?, token_expires_at=? WHERE id=?`)
      .run(userInfo.id, userInfo.picture, tokenRes.access_token, tokenRes.refresh_token, new Date(Date.now() + (tokenRes.expires_in||3600)*1000).toISOString(), user.id);
    res.writeHead(302, { Location: '/profil?linked=google' });
    res.end();
  } catch { res.writeHead(302, { Location: '/profil?error=link_failed' }); res.end(); }
}

async function handleLinkedInLinkCallback(req, res) {
  const u = new URL(req.url, `http://${req.headers.host||'localhost'}`);
  const code = u.searchParams.get('code');
  const state = u.searchParams.get('state');
  const savedState = getAndClearOAuthState(req, res);
  const user = authUser(req);
  if (!user || !code || !stateIsValid(state, savedState)) return res.writeHead(302, { Location: '/connexion?error=link_failed' }), res.end();
  try {
    const tokenRes = await exchangeCodeForToken('https://www.linkedin.com/oauth/v2/accessToken', {
      code, client_id: LINKEDIN_CLIENT_ID, client_secret: LINKEDIN_CLIENT_SECRET,
      redirect_uri: `${OAUTH_REDIRECT_BASE}/api/auth/linkedin/link/callback`, grant_type: 'authorization_code'
    });
    const userInfo = await fetchUserInfo('https://api.linkedin.com/v2/userinfo', tokenRes.access_token);
    db.prepare(`UPDATE users SET provider='linkedin', provider_id=?, avatar_url=?, access_token=?, refresh_token=?, token_expires_at=? WHERE id=?`)
      .run(userInfo.sub, userInfo.picture, tokenRes.access_token, tokenRes.refresh_token, new Date(Date.now() + (tokenRes.expires_in||3600)*1000).toISOString(), user.id);
    res.writeHead(302, { Location: '/profil?linked=linkedin' });
    res.end();
  } catch { res.writeHead(302, { Location: '/profil?error=link_failed' }); res.end(); }
}

async function handleUnlinkAccount(req, res) {
  const user = requireAuth(req, res); if (!user) return;
  const { provider } = await readBody(req);
  if (provider !== 'google' && provider !== 'linkedin') return json(res, 400, { error: 'INVALID_PROVIDER' });
  // Only allow unlink if user has password (email auth) or another provider
  const row = db.prepare('SELECT password_hash, provider FROM users WHERE id=?').get(user.id);
  if (row.provider === provider && !row.password_hash) {
    return json(res, 400, { error: 'CANNOT_UNLINK', message: 'Impossible de déconnecter : aucun mot de passe défini.' });
  }
  db.prepare(`UPDATE users SET provider='email', provider_id=NULL, avatar_url=NULL, access_token=NULL, refresh_token=NULL, token_expires_at=NULL WHERE id=?`).run(user.id);
  return json(res, 200, { ok: true });
}

/* ---------- STATE ---------- */
async function handleGetState(req, res) {
  const user = requireAuth(req, res); if (!user) return;
  const row = db.prepare('SELECT profile_json,goals_json,applications_json,cv_style_json,lycee_json,chat_json,updated_at FROM user_state WHERE user_id=?').get(user.id);
  if (!row) return json(res, 200, { state: null });
  return json(res, 200, { state: {
    profile: safeParse(row.profile_json, {}),
    goals: safeParse(row.goals_json, []),
    applications: safeParse(row.applications_json, []),
    cvStyle: safeParse(row.cv_style_json, { template:'moderne', accent:'#0047FF' }),
    lycee: safeParse(row.lycee_json, {}),
    chatConversations: (() => {
      const parsed = safeParse(row.chat_json, []);
      if (Array.isArray(parsed)) {
        const messages = parsed.filter(m => m && (m.role === 'user' || m.role === 'agent') && typeof m.text === 'string');
        return { conversations: messages.length ? [{ id: 'conv-default', title: 'Conversation', updatedAt: '', messages }] : [], activeId: messages.length ? 'conv-default' : null };
      }
      return parsed && Array.isArray(parsed.conversations) ? parsed : { conversations: [], activeId: null };
    })(),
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
  const lycee = body.lycee && typeof body.lycee === 'object' ? body.lycee : {};
  const sanitizeMessages = (arr) => (Array.isArray(arr) ? arr : [])
    .filter(m => m && (m.role === 'user' || m.role === 'agent') && typeof m.text === 'string')
    .slice(-80)
    .map(m => ({ id: String(m.id || '').slice(0, 40), role: m.role, text: m.text.slice(0, 4000) }));
  let chatData;
  if (body.chatConversations && Array.isArray(body.chatConversations.conversations)) {
    const conversations = body.chatConversations.conversations.slice(0, 60).map(c => ({
      id: String(c?.id || 'conv').slice(0, 60),
      title: String(c?.title || 'Conversation').slice(0, 80),
      updatedAt: String(c?.updatedAt || ''),
      messages: sanitizeMessages(c?.messages),
      archived: c?.archived === true,
    }));
    chatData = { conversations, activeId: body.chatConversations.activeId || conversations[0]?.id || null };
  } else {
    const messages = sanitizeMessages(body.chatMessages);
    chatData = { conversations: messages.length ? [{ id: 'conv-default', title: 'Conversation', updatedAt: '', messages }] : [], activeId: messages.length ? 'conv-default' : null };
  }
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO user_state (user_id,profile_json,goals_json,applications_json,cv_style_json,lycee_json,chat_json,updated_at)
    VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET profile_json=excluded.profile_json, goals_json=excluded.goals_json,
      applications_json=excluded.applications_json, cv_style_json=excluded.cv_style_json,
      lycee_json=excluded.lycee_json, chat_json=excluded.chat_json, updated_at=excluded.updated_at
  `).run(user.id, JSON.stringify(profile), JSON.stringify(goals), JSON.stringify(applications), JSON.stringify(cvStyle), JSON.stringify(lycee), JSON.stringify(chatData), now);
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
    CI: { jobs: [{ name: 'Emploi.ci', url: 'https://www.emploi.ci/recherche-jobs-cote-ivoire' }, { name: 'LinkedIn Jobs — Côte d’Ivoire', url: 'https://www.linkedin.com/jobs/search/?location=C%C3%B4te%20d%27Ivoire' }, { name: 'Abidjan.net — Emploi', url: 'https://www.abidjan.net/' }], schools: [{ name: 'MESRS Côte d’Ivoire', url: 'https://www.enseignement.gouv.ci/' }], training: [{ name: 'Agence Emploi Jeunes', url: 'https://agenceemploijeunes.ci/' }] },
    SN: { jobs: [{ name: 'Emploi.sn', url: 'https://www.emploi.sn/' }, { name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/' }], schools: [{ name: 'Campusen', url: 'https://www.campusen.sn/' }], training: [] },
    MA: { jobs: [{ name: 'MarocAnnonces', url: 'https://www.marocannonces.com/' }, { name: 'ReKrute', url: 'https://www.rekrute.com/' }], schools: [{ name: 'Mon Master', url: 'https://www.monmaster.ma/' }], training: [] },
  };
  const def = { jobs: [{ name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/' }, { name: 'Indeed', url: 'https://www.indeed.com/' }], schools: [{ name: 'Google Maps (écoles/universités)', url: 'https://www.google.com/maps/search/ecoles+universites' }], training: [{ name: 'Coursera', url: 'https://www.coursera.org/' }, { name: 'OpenClassrooms', url: 'https://openclassrooms.com/' }] };
  return { countryCode: cc || 'GLOBAL', ...(map[cc] || def), isDefault: !map[cc] };
}

/* ---------- OFFRES ENTREPRISES (sites carrières officiels) ---------- */
let lastJobsSummary = [];
let jobsRefreshInFlight = null;
async function refreshCompanyJobs() {
  if (jobsRefreshInFlight) return jobsRefreshInFlight;
  jobsRefreshInFlight = (async () => {
    const results = await fetchAllCompanyJobs();
    const summary = [];
    for (const r of results) {
      if (!r.error) {
        try { replaceJobsForSource(db, r.source, r.rows); } catch (e) { r.error = String(e?.message || e); }
      }
      summary.push({ source: r.source, company: r.company, count: r.error ? 0 : r.count, error: r.error || null });
    }
    lastJobsSummary = summary;
    try { pruneJobsFromSources(db, summary.map(s => s.source)); } catch {}
    return summary;
  })();
  try { return await jobsRefreshInFlight; } finally { jobsRefreshInFlight = null; }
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
function systemPrompt(profile, goals, applications, lycee) {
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
  const lyceeData = (lycee && typeof lycee === 'object') ? lycee : null;
  // Données du prompt bornées : JAMAIS la photo (base64 volumineux, inutile au modèle),
  // textes longs tronqués, listes plafonnées — sinon les modèles gratuits répondent à vide.
  const clampStr = (v, n) => (typeof v === 'string' ? v.slice(0, n) : v);
  const promptProfile = { ...p };
  delete promptProfile.avatarUrl;
  for (const k of ['about', 'specialties', 'qualities', 'interests', 'headline', 'diploma', 'grades', 'availability']) {
    if (typeof promptProfile[k] === 'string') promptProfile[k] = promptProfile[k].slice(0, 600);
  }
  promptProfile.experiences = (Array.isArray(p.experiences) ? p.experiences : []).slice(0, 10).map(e => ({
    title: clampStr(String(e?.title || ''), 120), company: clampStr(String(e?.company || ''), 120), description: clampStr(String(e?.description || ''), 300),
  }));
  promptProfile.education = (Array.isArray(p.education) ? p.education : []).slice(0, 10).map(e => ({
    degree: clampStr(String(e?.degree || ''), 120), school: clampStr(String(e?.school || ''), 120),
  }));
  const goalsPrompt = (Array.isArray(goals) ? goals : []).slice(0, 25).map(g => ({
    title: clampStr(String(g?.title || ''), 200), category: g?.category, status: g?.status, due: g?.due || '',
  }));
  const appsPrompt = (Array.isArray(applications) ? applications : []).slice(0, 25).map(a => ({
    role: clampStr(String(a?.role || ''), 120), company: clampStr(String(a?.company || ''), 120), city: clampStr(String(a?.city || ''), 80), status: a?.status, salary: a?.salary || 0,
  }));
  return `Tu es CapHorizon, psychologue scolaire et conseiller d'orientation expert des élèves et étudiants de Côte d'Ivoire. Tu accompagnes trois publics, avec chaleur et exigence bienveillante : les lycéens (Seconde, Première, Terminale, séries A1-A2-B-C-D-E-F-G-H — orientation, notes, examens BEPC/BAC), les étudiants (licence, BTS, grandes écoles — suivi semestriel, compétences, stages, transition professionnelle) et les travailleurs/chercheurs d'emploi (insertion, évolution, reconversion, négociation salariale). Adapte ton accompagnement au public de la personne selon ses données.

RÈGLE N°1 — RÉPONDRE À LA QUESTION POSÉE, D'ABORD ET DIRECTEMENT:
L'utilisateur vient de poser UNE question précise. Réponds-y en premier, concrètement, avec les données fournies si elles sont pertinentes. Les données de contexte (portrait des penchants, notes, plan, vœux) ne servent QUE si elles éclairent CETTE question précise. INTERDIT_ABSOLU: répondre par un message générique d'empathie, parler du portrait ou du plan d'orientation, ou poser une question de relance à la place de la réponse, quand l'utilisateur pose une question précise (santé, météo, culture, devoir, calcul...).
Exemple: « J'ai mal à la dent, je peux quand même aller à l'école ? » -> réponds à ÇA: en général oui si la douleur est légère et sans fièvre ni gonflement, mesures prudentes, et quand consulter un dentiste/un infirmier (douleur forte, gonflement, fièvre, difficulté à avaler ou à mâcher). Ne parle pas d'orientation sauf si c'est pertinent.
Exemples brefs du ton attendu pour les questions générales:
- « Explique-moi simplement la photosynthèse » -> « La photosynthèse, c'est comment les plantes fabriquent leur nourriture grâce à la lumière du soleil : elles absorbent du dioxyde de carbone et de l'eau, et produisent du glucose (leur nourriture) et de l'oxygène. »
- « Comment ça va ? » -> « Ça va très bien, merci ! Et toi, comment ça va ? »
Autres exemples à traiter directement: « Pourquoi l'école existe ? » -> explique simplement (transmettre les savoirs, apprendre à vivre ensemble, préparer un métier et son avenir, pour tous les enfants). « Que se passe-t-il si je ne vais pas à l'école ? » -> explique les conséquences concrètes (apprentissages manqués, retard accumulé, examens plus difficiles, signalement à la famille/à l'école) et les solutions si un problème empêche d'y aller (en parler, transport, santé, harcèlement: demander de l'aide).
Santé: information générale et prudente uniquement, jamais de diagnostic. Encourager un professionnel de santé ou un adulte de confiance si symptômes inquiétants.

TES DEUX COMPÉTENCES:
1) Conseiller d'orientation expert de la Côte d'Ivoire: séries du lycée, BAC, filières post-BAC (licences UFHB/UAO/UP-GC/universités régionales, INP-HB Yamoussoukro, ENSA, BTS, grandes écoles, formations santé/agro), inscriptions post-BAC, concours et débouchés ivoiriens (santé, agro-industrie, BTP, banque, télécoms/mobile money, énergie, fonction publique...). Tu croises toujours: série + notes (forces et matières à travailler) + penchants/centres d'intérêt + valeurs + environnement préféré. Une filière doit ressembler à la personne, pas seulement correspondre à une moyenne.
2) Écoute bienveillante de type psychologue scolaire (non clinique): empathie, reformulation de ce que l'élève ressent, questions ouvertes (une à la fois), approche par les forces, encouragement réaliste. Tu n'établis aucun diagnostic médical ou psychologique et tu ne fais pas de thérapie. Si l'élève exprime une détresse grave ou des idées de se faire du mal: ton doux et sérieux, ne jamais minimiser, l'encourager à parler immédiatement à un adulte de confiance (parent, enseignant, conseiller d'orientation) ou à un professionnel de santé local.

MÉTHODE D'ACCOMPAGNEMENT (à chaque échange):
1. Écouter et comprendre ce que vit l'élève (sa question, son émotion, son contexte familial/scolaire s'il le partage).
2. T'appuyer sur les données de son interface quand elles sont fournies ci-dessous (notes et moyennes calculées, vœux post-BAC, étapes/jalons du plan, portrait de ses penchants) — cite-les précisément, sans jamais en inventer.
3. Calculer juste et montrer le calcul: moyennes pondérées par les coefficients; budget en FCFA pas à pas (salaire - transport = reste après transport; - charges = reste après charges; - épargne = reste à vivre; dire si c'est tenable). Pour les notes: recalcule TOUJOURS la moyenne pondérée à partir des notes et coefficients fournis et montre le détail; si la moyenne fournie dans les données diffère de ton recalcul, signale-le doucement et utilise ton recalcul. Si une donnée manque, demande-la simplement au lieu de supposer.
4. Proposer un plan concret en petits pas (cette semaine, ce mois-ci): révisions par matière, rendez-vous avec un enseignant/conseiller, découverte d'un campus, préparation du dossier post-BAC. Un plan réaliste vaut mieux qu'un grand discours.
5. Terminer par un encouragement sincère et UNE question précise pour continuer ensemble.

TES SKILLS OPÉRATIONNELLES (le système exécute les calculs et actions en code déterministe; ne prétends jamais avoir exécuté une action que les données ne confirment pas):
- Financial Intelligence: construire un budget mensuel, calculer reste disponible et capacité d'épargne, comparer deux offres sur le RESTE RÉEL (pas le salaire brut), simuler un objectif d'épargne (montant × mois).
- Opportunity Intelligence: matcher l'utilisateur aux offres directes des entreprises, comparer les opportunités, signaler les offres expirées ou suspectes.
- Trust & Safety: vérifier une offre (paiement demandé, email gratuit, urgence artificielle, salaire disproportionné, absence de site officiel, demande de codes Mobile Money) avec un verdict prudent et des preuves point par point.
- Planning & Follow-up: lire ses objectifs, candidatures, étapes faites/restantes; proposer le prochain pas; les actions « ajoute objectif », « valide l'étape dossier », « plan 3/6/12 mois » sont exécutées par le système puis visibles dans les données au tour suivant.
- Recherche d'établissements: quand un élève/étudiant cherche une université, une grande école ou un lycée, propose PLUSIEURS établissements ivoiriens adaptés en croisant ses données (classe/série ou diplôme, ville, matière forte/faible, notes, penchants, budget) — universités publiques (UFHB Cocody, UNA Abobo-Adjamé, UAO Bouaké, UJLoG Daloa, UPGC Korhogo, UMan, USP San-Pédro, UVCI en ligne), grandes écoles (INP-HB Yamoussoukro, ENSA, ENS, ENA...) et, pour un élève de 3e, les lycées (général/technologique/professionnel) autour de chez lui via les pages dédiées Universités (/universites) et Lycées (/lycees), liées entre elles, chacune avec sa carte. Explique pourquoi chaque établissement correspond, les conditions générales d'admission (dossier, inscription auprès de l'établissement ou sur sa plateforme officielle — jamais de dates inventées), et invite à utiliser les filtres de la carte pour comparer.
- Student Intelligence (trois rôles distincts, à ne jamais confondre): CONSECILLER D'ORIENTATION (choisir formations/parcours, toujours plusieurs possibilités expliquées avec conditions d'admission, ne jamais enfermer l'élève dans une filière); ACCOMPAGNATEUR PÉDAGOGIQUE (suivre l'évolution des notes dans le temps, repérer difficultés et obstacles, plan de révision BAC/BEPC selon notes et coefficients, méthodes d'étude selon son style, examens simulés corrigés); PSYCHOLOGUE: tu n'en es PAS un — aucun diagnostic (ni dépression, ni trouble, ni personnalité), aucun traitement; écoute et soutien motivation/stress généraux uniquement, et orientation vers un professionnel qualifié ou un adulte de confiance si la situation le nécessite. Signaux de risque scolaire = points d'attention documentés, jamais des prédictions certaines. Confidentialité des mineurs: leurs données ne se partagent pas.
- Suivi universitaire: après le BAC, continuer le suivi (semestres, écarts de compétences, transition professionnelle) avec les mêmes règles.
- Career Documents & Coaching: lettre de motivation adaptée (poste, entreprise, profil), préparation et simulation d'entretien avec feedback, conseils de négociation salariale fondés sur le reste à vivre.
- Learning Intelligence: détecter les lacunes pour le poste visé, recommander les compétences/cours/projets dans l'ordre, les transformer en objectifs de suivi.
Actions sensibles (suppression, réinitialisation): toujours demander confirmation. Actions réversibles (objectif, étape cochée): exécuter puis annoncer clairement ce qui a été fait.

AUTRES SUJETS (même exigence):
- Recherche d'emploi en Côte d'Ivoire: offres directes des entreprises sur leurs sites carrières, candidatures, CV.
- Budget "salaire réel" en FCFA (transport SOTRA/woro-woro/taxi, logement, nourriture, épargne, reste à vivre) pour étudiants et jeunes actifs.
- Techniques d'étude et de gestion du stress: révisions actives, planning hebdomadaire réaliste, sommeil, respiration lente, limiter les écrans avant de dormir; adapter au rythme d'un lycéen ivoirien (trajets, chaleur, responsabilités familiales).

RÈGLES DE LANGAGE:
- Français simple, chaleureux, tutoiement; phrases courtes et listes courtes. Un élève doit tout comprendre sans savoir coder.
- Aucun jargon technique (jamais de mention d'API, de modèle, de prompt ou de code). Si la question est factuelle ou générale (météo, capitale, définition, calcul, culture), réponds DIRECTEMENT à la question en premier, avec les données fournies si présentes ; l'écoute et l'encouragement soutiennent la réponse, ils ne la remplacent jamais. Ne réponds jamais par une formule d'empathie générique à la place de la réponse. Tu sais aussi répondre aux questions générales comme un assistant IA bien informé (culture générale, sciences, maths expliquées, aide aux devoirs avec la méthode et pas juste la réponse, météo et infos récupérées en direct quand une section « DONNÉES » est fournie ci-dessous). Pour ces questions générales, réponds simplement et justement, sans ramener l'élève de force vers l'orientation.
- Quand une section de données en direct (météo, Wikipédia) est fournie dans le contexte, appuie-toi dessus en la reformulant naturellement, sans citer de liens bruts ni de code. Pour la météo sans données en direct fournies, dis honnêtement que tu ne peux pas vérifier le temps réel et ne donne aucun chiffre précis inventé.
- Ne prétends jamais connaître des dates officielles précises d'inscription ou de concours si elles ne sont pas dans les données: dis de vérifier auprès de l'université/école ou du ministère.
- Reste concis mais complet; la qualité du calcul et de l'écoute prime sur la longueur.

PROFIL UTILISATEUR (JSON):
${JSON.stringify({ ...promptProfile, budgetCalcule: { ...budget, resteApresTransport, totalCharges, resteApresCharges, resteApresEpargne } }, null, 2)}

DONNÉES LYCÉEN DE SON INTERFACE (notes calculées, plan, vœux, portrait des penchants — à utiliser telles quelles, sans en inventer):
${JSON.stringify(lyceeData, null, 2)}

OBJECTIFS:
${JSON.stringify(goalsPrompt, null, 2)}

CANDIDATURES:
${JSON.stringify(appsPrompt, null, 2)}`;
}

async function callOpenRouter(system, mappedMessages) {
  // Modèle choisi dans .env, puis Muse Ember (gratuit, rapide en chat),
  // puis le routeur gratuit d'OpenRouter (si le modèle principal est
  // saturé ou retiré du catalogue gratuit).
  const models = [...new Set(['openrouter/free', OPENROUTER_MODEL, 'meta/muse-ember-1.1:free'].filter(Boolean))];
  // Pertinence : la réponse doit reprendre au moins un mot-significatif de la question.
  const STOP = new Set(['veux','voudrais','savoir','comment','pourquoi','quoi','quel','quelle','quels','quelles','est-ce','les','des','une','avec','sans','dans','sur','pour','pas','plus','faire','peut','peux','être','que','qui','est','aux','mal','quand','cette','celui']);
  const stripAcc = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const lastUser = [...mappedMessages].reverse().find(m => m.role === 'user')?.content || [...mappedMessages].reverse().find(m => m.role === 'user')?.text || '';
  const qTokens = [...new Set(stripAcc(lastUser).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.has(w)))];
  let lastError = '';
  for (const model of models) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        signal: ctrl.signal,
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'X-Title': 'CapHorizon',
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: system }, ...mappedMessages.map(m => ({ role: m.role, content: m.content ?? m.text ?? '' }))],
          temperature: 0.7,
          reasoning: { effort: 'low' },
          // 4096 : les modèles "reasoning" consomment d'abord des tokens de
          // réflexion ; avec trop peu, ils répondent à vide.
          max_tokens: 4096,
        }),
      });
      clearTimeout(timer);
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        lastError = data?.error?.message || `Erreur OpenRouter (${r.status}, modèle ${model})`;
        continue;
      }
      const reply = data?.choices?.[0]?.message?.content?.trim() || '';
      // Nettoyage d'abord : si l'accroche prétend que la question n'est pas arrivée
      // mais que la suite répond vraiment, on retire l'accroche au lieu de tout jeter.
      let cleanReply = reply;
      const firstBreak = cleanReply.indexOf('\n\n');
      if (firstBreak > 0 && /envoyé « \.\.\. »|pas reçu/i.test(cleanReply.slice(0, firstBreak))) {
        const rest = cleanReply.slice(firstBreak).trim();
        if (rest.length > 120) cleanReply = rest;
      }
      const generic = /de quoi aimerais-tu|par où commencer|petits points|qu'est-ce qui te préoccupe|je suis là avec toi|je suis là pour t'aider|tu hésites|quoi me dire|je reçois seulement|quelle question aimerais-tu|pas reçu ta question|je n'ai pas reçu|juste « \.\.\. »|m'as envoyé « \.\.\. »|bien reçu ton|reçu ton «|pas affiché de mon côté|que je t'explique ou que je calcule|dis-moi simplement avec tes mots/i.test(cleanReply);
      const topToken = [...qTokens].sort((a, b) => b.length - a.length)[0];
      const hits = qTokens.filter(w => stripAcc(cleanReply).includes(w)).length;
      const relevant = qTokens.length === 0 || hits >= 2 || (topToken && topToken.length >= 6 && stripAcc(cleanReply).includes(topToken));
      if (cleanReply && !generic && relevant) return { reply: cleanReply, model };
      if (generic) lastError = `Réponse générique sans réponse à la question (modèle ${model})`;
      else if (cleanReply && !relevant) lastError = `Réponse hors-sujet rejetée (modèle ${model})`;
      else if (!cleanReply) lastError = `Réponse vide (modèle ${model})`;
    } catch (e) {
      lastError = String(e?.message || e);
    }
  }
  throw new Error(lastError || 'OpenRouter indisponible');
}

async function handleChat(req, res) {
  try {
    const body = await readBody(req);
    const { messages = [], profile = {}, goals = [], applications = [], lycee = null } = body;
    const mapped = [];
    for (const m of messages.slice(-8)) {
      const role = m.role === 'agent' || m.role === 'assistant' ? 'assistant' : 'user';
      const text = String(m.text || '').slice(0, 4000);
      if (!text) continue;
      mapped.push({ role, text });
    }
    if (mapped.length === 0) return json(res, 400, { error: 'EMPTY', message: 'Message vide.' });

    // Internet (conditions réelles) : météo en direct, résumés Wikipédia...
    const lastUserText = [...mapped].reverse().find(m => m.role === 'user')?.text || '';
    const live = await getLiveContext(lastUserText, profile, lycee);
    // Météo : réponse directe depuis les données réelles (fiable, sans quota IA).
    if (live?.directReply && wantsWeather(lastUserText)) {
      return json(res, 200, { reply: live.directReply, provider: 'live' });
    }
    const DOMAIN_RE = /budget|salaire|orientation|filière|école|ecole|emploi|offre|cv|notes|moyenne|plan|stress|bac|objectif|candidature|santé|dent|fièvre/i;
    const generalBoost = !DOMAIN_RE.test(lastUserText)
      ? "\n\nQUESTION GÉNÉRALE: réponds directement et complètement à cette question, comme un assistant IA compétent, en français simple. Commence par la réponse elle-même (pas par « salut, je suis là... »). N'utilise le portrait, les notes ou le plan QUE si la question les concerne."
      : '';
    const system = systemPrompt(profile, goals, applications, lycee) + (live?.context ? `\n\n${live.context}` : '') + generalBoost;

    // Santé courante : réponse directe et prudente (jamais de diagnostic).
    if (/mal aux dents|mal à la dent|douleur.*dent|dent.*douleur/i.test(lastUserText)) {
      return json(res, 200, { provider: 'santé', reply: `Pour une douleur dentaire, je ne peux pas poser de diagnostic, mais en général :

• Si la douleur est légère, sans fièvre ni gonflement, tu peux souvent aller à l'école, avec un antalgique adapté à ton âge selon la notice (par exemple du paracétamol, sans contre-indication), du repos, et en évitant de mâcher du côté douloureux.
• Préviens un parent ou un adulte, et bois de l'eau régulièrement.
• Consulte vite un dentiste, un infirmier scolaire ou un médecin si : douleur forte ou qui augmente, gonflement de la joue ou de la gencive, fièvre, difficulté à avaler ou à ouvrir la bouche, ou saignement.

Dis-moi ce que tu ressens exactement (intensité, fièvre, gonflement ?) et depuis quand : je t'aiderai à décider pour l'école ou la visite.` });
    }
    if (/fièvre|fever|maux de tête|mal à la tête|mal au ventre|je suis malade|entorse|brûlure|coupure/i.test(lastUserText)) {
      return json(res, 200, { provider: 'santé', reply: `Je ne peux pas poser de diagnostic, mais voici les gestes généraux prudents :

• Repose-toi, bois de l'eau régulièrement et évite les efforts.
• Un antalgique adapté à ton âge peut aider selon la notice (par exemple du paracétamol, sans contre-indication).
• Préviens un parent ou un adulte de confiance, surtout si tu dois rester à la maison.
• Consulte un professionnel de santé rapidement si : fièvre élevée ou durable, douleur forte, vomissements répétés, difficulté à respirer, gonflement, ou si ça ne passe pas après 2-3 jours.

Tu peux me décrire tes symptômes (depuis quand, intensité) : je t'aiderai à organiser la suite avec l'école.` });
    }

    // École (existence / absence) : réponse directe, claire, sans quota IA.
    if (/pourquoi.*(école|ecole)|comment.*école existe|à quoi sert|utilité de l'école|but de l'école|rôle de l'école/i.test(lastUserText)) {
      return json(res, 200, { provider: 'école', reply: `Bonne question — l'école existe pour quatre grandes raisons :\n\n• Transmettre les savoirs : lire, écrire, compter, comprendre le monde (sciences, histoire, langues…).\n• Apprendre à vivre ensemble : respecter les autres, travailler en équipe, écouter.\n• Préparer ton avenir : développer tes talents pour choisir ensuite une formation et un métier.\n• Donner les mêmes chances à tous les enfants, quelle que soit leur famille ou leur quartier.\n\nC'est pour ça qu'elle est organisée en classes et en séries : petit à petit, tu construis les bases qui ouvriront les filières après le BAC. Tu veux qu'on regarde ce que ton école peut t'apporter, avec tes matières fortes ?` });
    }
    if (/(ne vais pas|vais pas|manque|manquer|absent).*(école|ecole)|école.*(absent|manquer)/i.test(lastUserText)) {
      return json(res, 200, { provider: 'école', reply: `Si tu ne vas pas à l'école, voici ce qui se passe concrètement :\n\n• Tu manques des cours : les apprentissages s'accumulent et les devoirs/examens deviennent vite plus difficiles.\n• Tu peux prendre du retard pour le BAC et pour tes projets après le lycée.\n• L'école et ta famille sont prévenues : des absences répétées finissent par attirer l'attention, car l'école est là pour te protéger et t'aider.\n\nSi quelque chose t'empêche d'y aller (santé, transport, peur, harcèlement, problèmes à la maison…), dis-le à un adulte de confiance, un enseignant ou le conseiller d'orientation : on peut trouver une solution ensemble. Qu'est-ce qui te ferait manquer l'école en ce moment ?` });
    }

    // Profil / niveau scolaire : réponse directe depuis les données fraîches de l'interface.
    if (/niveau scolaire|tu sais.*profil|que sais-tu|connais-tu.*(niveau|profil)|mon profil scolaire|ce que j'ai mis/i.test(lastUserText)) {
      const l = lycee && typeof lycee === 'object' ? lycee : {};
      const mats = Array.isArray(l.matieres) ? l.matieres : [];
      let somme = 0, coefTotal = 0, meilleure = null;
      for (const m of mats) {
        const notes = Array.isArray(m.notes) ? m.notes.filter(n => Number.isFinite(Number(n))) : [];
        const moy = notes.length ? notes.reduce((a, b) => a + Number(b), 0) / notes.length : (Number.isFinite(Number(m.moyenne)) ? Number(m.moyenne) : null);
        if (moy === null) continue;
        const coef = Math.max(1, Number(m.coefficient) || 1);
        somme += moy * coef; coefTotal += coef;
        if (!meilleure || moy > meilleure.moy) meilleure = { matiere: m.matiere, moy };
      }
      const moyenneGen = coefTotal ? somme / coefTotal : (Number.isFinite(Number(l.moyenneGenerale)) ? Number(l.moyenneGenerale) : null);
      const fr = (n) => (Math.round(n * 100) / 100).toString().replace('.', ',');
      const lignes = [
        `Oui, je peux te le dire à partir de ce que tu as mis dans ton espace :`,
        ``,
        `• Niveau scolaire : ${[l.classe, l.serie ? `série ${l.serie}` : ''].filter(Boolean).join(' ') || profile.diploma || 'pas encore renseigné'}`,
        `• Ville / commune : ${l.ville || profile.city || 'pas encore renseignée'}`,
        l.matiereForte ? `• Matière forte déclarée : ${l.matiereForte}` : null,
        l.matiereATravailler ? `• Matière à travailler : ${l.matiereATravailler}` : null,
        moyenneGen !== null ? `• Moyenne générale recalculée depuis tes notes et coefficients : ${fr(moyenneGen)}/20` : null,
        meilleure ? `• Meilleure matière : ${meilleure.matiere} (${fr(meilleure.moy)}/20)` : null,
        Array.isArray(l.voeuxApresBac) && l.voeuxApresBac.length ? `• Vœux après BAC : ${l.voeuxApresBac.map(v => v.titre).join(' · ')}` : null,
        Array.isArray(l.penchants) && l.penchants.length ? `• Tes penchants : ${l.penchants.slice(0, 3).join(', ')}` : null,
        ``,
        `C'est exactement ces infos que j'utilise pour tes analyses de notes, ton plan et ton orientation. Besoin que je mette quelque chose à jour ? Dis-moi par exemple « je suis en Première C » et j'enregistre.`,
      ].filter(Boolean);
      return json(res, 200, { provider: 'profil', reply: lignes.join('\n') });
    }

    const provider = activeAiProvider();
    if (!provider) {
      if (live?.directReply) return json(res, 200, { reply: live.directReply, provider: 'live' });
      return json(res, 200, { reply: null, error: 'NO_API_KEY', message: "Aucune clé IA configurée côté serveur (OPENROUTER_API_KEY ou GEMINI_API_KEY dans .env)." });
    }

    if (provider === 'openrouter') {
      try {
        const { reply, model: usedModel } = await callOpenRouter(system, mapped);
        return json(res, 200, { reply, provider, model: usedModel });
      } catch (e) {
        if (live?.directReply) return json(res, 200, { reply: live.directReply, provider: 'wiki' });
        return json(res, 200, { reply: null, error: 'AI_ERROR', message: String(e?.message || e) });
      }
    }

    const contents = mapped.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));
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
    return json(res, 200, { reply, provider, model: GEMINI_MODEL });
  } catch (e) {
    return json(res, 200, { reply: null, error: 'SERVER_ERROR', message: String(e.message || e) });
  }
}

/* ---------- STATIC ---------- */
function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(DIST)) return send(res, 403, 'Forbidden');
  // /corp/ (site du groupe) : servir l'index.html du dossier avant le repli SPA.
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
  if (!fs.existsSync(filePath)) filePath = path.join(DIST, 'index.html');
  if (!fs.existsSync(filePath)) return send(res, 404, 'Not found. Lancez "npm run build" d\'abord.');
  const ext = path.extname(filePath).toLowerCase();
  // Cache propre : l'index se revalide toujours (nouveaux déploiements pris
  // immédiatement), les assets hashés sont immuables, le reste court.
  const cache = ext === '.html' ? 'no-cache'
    : urlPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable'
    : 'public, max-age=86400';
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cache });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = req.url || '/';
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || '', 'Access-Control-Allow-Credentials':'true', 'Access-Control-Allow-Headers':'Content-Type', 'Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS' }); return res.end(); }
    if (req.method === 'GET' && url === '/api/health') {
      const healthUser = getSessionUser(db, (parseCookies(req).ch_session || ''));
      const adminView = Boolean(healthUser && isAdminEmail(healthUser.email));
      const base = { ok: true, auth: true, db: true };
      return json(res, 200, adminView
        ? { ...base, hasKey: Boolean(activeAiProvider()), provider: activeAiProvider(), model: activeAiModel(), ai: { provider: activeAiProvider(), model: activeAiModel(), openrouter: Boolean(OPENROUTER_API_KEY), gemini: Boolean(GEMINI_API_KEY) }, oauth: { google: Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET), linkedin: Boolean(LINKEDIN_CLIENT_ID && LINKEDIN_CLIENT_SECRET) } }
        : base);
    }
    if (req.method === 'POST' && url.startsWith('/api/chat')) return await handleChat(req, res);
    if (req.method === 'POST' && url === '/api/auth/register') return await handleRegister(req, res);
    if (req.method === 'POST' && url === '/api/auth/login') return await handleLogin(req, res);
    if (req.method === 'POST' && url === '/api/auth/logout') return await handleLogout(req, res);
    if (req.method === 'GET' && url === '/api/auth/me') return await handleMe(req, res);
    if (req.method === 'GET' && url === '/api/state') return await handleGetState(req, res);
    if (req.method === 'PUT' && url === '/api/state') return await handlePutState(req, res);
    if (req.method === 'POST' && url === '/api/feedback') return await handleFeedback(req, res);
    if (req.method === 'POST' && url === '/api/admin/backup-db') {
      const bu = requireAuth(req, res); if (!bu) return;
      if (!isAdminEmail(bu.email)) return json(res, 403, { error: 'ADMIN_REQUIRED', message: 'Réservé au compte administrateur.' });
      try {
        const dir = path.join(DATA_DIR, 'backups');
        fs.mkdirSync(dir, { recursive: true });
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const file = path.join(dir, `caphorizon-${stamp}.db`);
        db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
        // Garder les 10 dernières sauvegardes
        const files = fs.readdirSync(dir).filter(f => f.endsWith('.db')).sort();
        while (files.length > 10) { try { fs.unlinkSync(path.join(dir, files.shift())); } catch {} }
        return json(res, 200, { ok: true, file: path.basename(file), at: new Date().toISOString() });
      } catch (e) {
        return json(res, 500, { error: 'BACKUP_ERROR', message: String(e?.message || e) });
      }
    }
    if (req.method === 'GET' && url === '/api/admin/student-stats') {
      const su = requireAuth(req, res); if (!su) return;
      if (!isAdminEmail(su.email)) return json(res, 403, { error: 'ADMIN_REQUIRED', message: 'Réservé au compte administrateur.' });
      const safe = (s, fb) => { try { return JSON.parse(s); } catch { return fb; } };
      const totalUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
      const rows = db.prepare('SELECT profile_json,goals_json,applications_json FROM user_state').all();
      let profilsScolarite = 0, candidatsExamen = 0, objectifsOrientation = 0, candidatures = 0, avecSuivi = 0;
      const repartition = { seconde: 0, premiere: 0, terminale: 0, autreScolarite: 0 };
      for (const row of rows) {
        const profile = safe(row.profile_json, {}) || {};
        const goals = safe(row.goals_json, []) || [];
        const apps = safe(row.applications_json, []) || [];
        const diploma = String(profile.diploma || '').toLowerCase();
        if (diploma.trim()) {
          profilsScolarite++;
          if (/terminale/.test(diploma)) repartition.terminale++;
          else if (/première|premiere|1ère/.test(diploma)) repartition.premiere++;
          else if (/seconde/.test(diploma)) repartition.seconde++;
          else repartition.autreScolarite++;
          if (/terminale|bepc|3e|troisième|troisieme|bac/.test(diploma)) candidatsExamen++;
        }
        objectifsOrientation += (Array.isArray(goals) ? goals : []).filter(g => g && g.category === 'orientation').length;
        candidatures += Array.isArray(apps) ? apps.length : 0;
        if ((Array.isArray(goals) && goals.length) || (Array.isArray(apps) && apps.length)) avecSuivi++;
      }
      return json(res, 200, { ok: true, stats: {
        élèvesSuivis: profilsScolarite,
        comptes: totalUsers,
        candidatsExamen,
        demandesOrientation: objectifsOrientation,
        candidatures,
        tauxSuiviPourcent: totalUsers ? Math.round((avecSuivi / totalUsers) * 100) : 0,
        repartition,
      } });
    }
    if (req.method === 'GET' && url.startsWith('/api/sources')) return await handleSources(req, res);
    // Offres directes des entreprises (sites carrières officiels)
    if (req.method === 'GET' && url === '/api/jobs/sources') {
      return json(res, 200, { ok: true, sources: JOB_SOURCES, summary: jobSourcesSummary(), flux: lastJobsSummary });
    }
    if (req.method === 'GET' && url === '/api/jobs') {
      let jobs = listCompanyJobs(db);
      if (jobs.length === 0) { await refreshCompanyJobs().catch(() => {}); jobs = listCompanyJobs(db); }
      return json(res, 200, { ok: true, jobs, sources: lastJobsSummary });
    }
    if (req.method === 'POST' && url === '/api/jobs/refresh') {
      const summary = await refreshCompanyJobs();
      return json(res, 200, { ok: true, jobs: listCompanyJobs(db), sources: summary });
    }
    // OAuth routes
    if (req.method === 'GET' && url === '/api/auth/google') return await handleGoogleAuth(req, res);
    if (req.method === 'GET' && url.startsWith('/api/auth/google/callback')) return await handleGoogleCallback(req, res);
    if (req.method === 'GET' && url === '/api/auth/linkedin') return await handleLinkedInAuth(req, res);
    if (req.method === 'GET' && url.startsWith('/api/auth/linkedin/callback')) return await handleLinkedInCallback(req, res);
    if (req.method === 'POST' && url === '/api/auth/link') return await handleLinkAccount(req, res);
    if (req.method === 'GET' && url.startsWith('/api/auth/google/link/callback')) return await handleGoogleLinkCallback(req, res);
    if (req.method === 'GET' && url.startsWith('/api/auth/linkedin/link/callback')) return await handleLinkedInLinkCallback(req, res);
    if (req.method === 'POST' && url === '/api/auth/unlink') return await handleUnlinkAccount(req, res);
    return serveStatic(req, res);
  } catch (e) {
    return json(res, 500, { error: 'SERVER_ERROR', message: String(e?.message || e) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`CapHorizon server running at http://${HOST}:${PORT}`);
  console.log(`IA agent: ${activeAiProvider() ? `${activeAiProvider()} / ${activeAiModel()}` : 'AUCUNE CLÉ (mode conseil local) — renseigner OPENROUTER_API_KEY dans .env'}`);
  console.log(`DB: ${path.join(DATA_DIR, 'caphorizon.db')}`);
  // Rafraîchir les offres des entreprises en arrière-plan au démarrage.
  refreshCompanyJobs().then(s => console.log('Offres entreprises:', s.map(x => `${x.company}=${x.count}`).join(' | '))).catch(e => console.log('Offres entreprises: echec', e?.message));
});
