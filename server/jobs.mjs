// Agrégateur d'offres : récupération DIRECTE sur les sites carrières
// officiels des entreprises (pas de sites concurrents type Emploi.ci/LinkedIn).
// Sources v1 (Côte d'Ivoire) :
//  - Wave : API publique Greenhouse (board wavemm1), filtrée Côte d'Ivoire.
//
// Pour ajouter une entreprise : ajouter une entrée dans SOURCES ci-dessous.
// Types supportés : 'greenhouse' (token) et 'jsonld' (page carrières avec
// offres structurées schema.org JobPosting).
// Les entreprises dont le portail n'expose pas de flux exploitable sont
// renvoyées vers leur site carrières officiel par l'interface (liens directs),
// voir CI_COMPANIES dans src/lib/ci.ts.

const UA = 'CapHorizon/1.0 (contact: caphorizon)';

const SOURCES = [
  {
    type: 'greenhouse',
    company: 'Wave',
    token: 'wavemm1',
    source: 'Site carrières Wave',
    filterCI: true,
  },
  // Tentatives JSON-LD sur portails officiels : si la page expose des offres
  // structurées JobPosting, elles sont récupérées ; sinon la source reste
  // affichée en mode portail avec 0 offre en flux (honnête, jamais inventé).
  { type: 'jsonld', company: 'MTN Côte d’Ivoire', careersUrl: 'https://www.mtn.ci/careers/', source: 'Site carrières MTN CI', filterCI: false },
  { type: 'jsonld', company: 'Orange Côte d’Ivoire', careersUrl: 'https://orange.jobs/gb/en/africa-middle-east/cote-ivoire', source: 'Portail carrières Orange', filterCI: false },
];

const CI_RE = /ivoire|abidjan|bouak|yamoussoukro|korhogo|san\s*pedro|daloa|mbatto|abengourou|bondoukou|gagnoa|soubr/i;

function stripHtml(html) {
  // Le contenu Greenhouse arrive en HTML échappé (&lt;div&gt;…) : on décode
  // d'abord les entités, PUIS on retire les balises — sinon le code reste visible.
  let t = String(html || '');
  for (let i = 0; i < 3; i++) {
    const d = t
      .replace(/&nbsp;/gi, ' ')
      .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
      .replace(/&amp;/gi, '&');
    if (d === t) break;
    t = d;
  }
  return t
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectContract(text) {
  const t = String(text || '');
  if (/alternance|apprenti/i.test(t)) return 'Alternance';
  if (/\bstage\b|internship|\bintern\b/i.test(t)) return 'Stage';
  if (/freelance|contractor|consultant indépendant/i.test(t)) return 'Freelance';
  if (/intérim|interim|temporary|temporaire/i.test(t)) return 'Intérim';
  if (/cdi|permanent|permanente/i.test(t)) return 'CDI';
  if (/cdd|fixed[- ]term|contrat à durée déterminée/i.test(t)) return 'CDD';
  return '';
}

async function fetchJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} sur ${url}`);
  return r.json();
}

async function fetchGreenhouse(src) {
  const data = await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(src.token)}/jobs?content=true`);
  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  const rows = [];
  for (const j of jobs) {
    const location = j?.location?.name || '';
    const title = String(j?.title || '').trim();
    const url = j?.absolute_url || '';
    if (!title || !url) continue;
    if (src.filterCI && !CI_RE.test(`${location} ${title}`)) continue;
    const description = stripHtml(j?.content || '').slice(0, 700);
    rows.push({
      id: `greenhouse:${src.token}:${j.id}`,
      company: src.company,
      title,
      location,
      contract: detectContract(`${title} ${description}`),
      url,
      description,
      postedAt: j?.updated_at || '',
    });
  }
  return rows;
}

function collectJobPostings(node, out) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach(n => collectJobPostings(n, out)); return; }
  if (node['@type'] === 'JobPosting') out.push(node);
  for (const v of Object.values(node)) collectJobPostings(v, out);
}

async function fetchJsonLd(src) {
  const r = await fetch(src.careersUrl, { headers: { 'User-Agent': UA, 'Accept': 'text/html' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} sur ${src.careersUrl}`);
  const html = await r.text();
  const postings = [];
  for (const m of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { collectJobPostings(JSON.parse(m[1]), postings); } catch {}
  }
  const rows = [];
  for (const p of postings) {
    const title = String(p.title || '').trim();
    const url = p.url || p['@id'] || src.careersUrl;
    if (!title) continue;
    const loc = p.jobLocation;
    const location = typeof loc === 'string' ? loc
      : `${loc?.address?.addressLocality || ''} ${loc?.address?.addressCountry || ''}`.trim();
    if (src.filterCI && location && !CI_RE.test(location)) continue;
    rows.push({
      id: `jsonld:${src.company}:${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      company: src.company,
      title,
      location,
      contract: detectContract(`${title} ${p.employmentType || ''} ${p.description || ''}`),
      url,
      description: stripHtml(p.description || '').slice(0, 700),
      postedAt: p.datePosted || '',
    });
  }
  return rows;
}

export async function fetchAllCompanyJobs() {
  const results = [];
  for (const src of SOURCES) {
    try {
      const rows = src.type === 'greenhouse' ? await fetchGreenhouse(src) : await fetchJsonLd(src);
      results.push({ source: src.source, company: src.company, count: rows.length, rows, error: null });
    } catch (e) {
      results.push({ source: src.source, company: src.company, count: 0, rows: [], error: e?.message || 'Erreur de récupération' });
    }
  }
  return results;
}
