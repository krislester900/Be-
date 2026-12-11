import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 4174);
const HOST = process.env.HOST || '127.0.0.1';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function send(res, status, body, headers = {}) {
  const data = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', ...headers });
  res.end(data);
}

async function readBody(req) {
  let data = '';
  for await (const chunk of req) { data += chunk; if (data.length > 1_000_000) throw new Error('Body too large'); }
  return data ? JSON.parse(data) : {};
}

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
      return send(res, 200, { reply: null, error: 'NO_API_KEY', message: "Aucune clé GEMINI_API_KEY configurée côté serveur." });
    }
    const system = systemPrompt(profile, goals, applications);
    // Gemini contents: map roles user/assistant
    const contents = [];
    // prepend system as first user+model? better use systemInstruction
    for (const m of messages.slice(-20)) {
      const role = m.role === 'agent' || m.role === 'assistant' ? 'model' : 'user';
      const text = String(m.text || '').slice(0, 4000);
      if (!text) continue;
      contents.push({ role, parts: [{ text }] });
    }
    if (contents.length === 0) return send(res, 400, { error: 'EMPTY', message: 'Message vide.' });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const payload = {
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { temperature: 0.7, maxOutputTokens: 800 },
    };
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = data?.error?.message || `Erreur Gemini (${r.status})`;
      return send(res, 200, { reply: null, error: 'GEMINI_ERROR', message: msg });
    }
    const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join('\n') || '';
    if (!reply) return send(res, 200, { reply: null, error: 'EMPTY_REPLY', message: 'Réponse vide du modèle.' });
    return send(res, 200, { reply });
  } catch (e) {
    return send(res, 200, { reply: null, error: 'SERVER_ERROR', message: String(e.message || e) });
  }
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(DIST)) return send(res, 403, 'Forbidden');
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST, 'index.html');
  }
  if (!fs.existsSync(filePath)) return send(res, 404, 'Not found. Lancez "npm run build" d\'abord.');
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url?.startsWith('/api/chat')) return handleChat(req, res);
  if (req.method === 'GET' && req.url === '/api/health') return send(res, 200, { ok: true, hasKey: Boolean(GEMINI_API_KEY), model: GEMINI_MODEL });
  return serveStatic(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`CapHorizon server running at http://${HOST}:${PORT}`);
  console.log(`Gemini key: ${GEMINI_API_KEY ? 'configurée' : 'MANQUANTE (GEMINI_API_KEY)'}`);
  console.log(`Model: ${GEMINI_MODEL}`);
});
