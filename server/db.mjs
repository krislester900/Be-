import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function openDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'caphorizon.db'));
  db.exec('PRAGMA journal_mode=WAL;');
  db.exec('PRAGMA foreign_keys=ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      password_hash TEXT,
      avatar_url TEXT,
      provider TEXT NOT NULL DEFAULT 'email',
      provider_id TEXT,
      access_token TEXT,
      refresh_token TEXT,
      token_expires_at TEXT,
      created_at TEXT NOT NULL
    );`);
  // Migration for existing databases created before OAuth columns existed
  const cols = db.prepare("PRAGMA table_info(users)").all().map(r => r.name);
  const addCol = (name, def) => { if (!cols.includes(name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${def}`); };
  addCol('avatar_url', 'TEXT');
  addCol('provider', "TEXT NOT NULL DEFAULT 'email'");
  addCol('provider_id', 'TEXT');
  addCol('access_token', 'TEXT');
  addCol('refresh_token', 'TEXT');
  addCol('token_expires_at', 'TEXT');
  db.exec(`CREATE INDEX IF NOT EXISTS idx_users_provider ON users(provider, provider_id);`);
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_state (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      profile_json TEXT NOT NULL DEFAULT '{}',
      goals_json TEXT NOT NULL DEFAULT '[]',
      applications_json TEXT NOT NULL DEFAULT '[]',
      cv_style_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      email TEXT,
      page TEXT,
      rating INTEGER,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS company_jobs (
      id TEXT PRIMARY KEY,
      company TEXT NOT NULL,
      title TEXT NOT NULL,
      location TEXT DEFAULT '',
      contract TEXT DEFAULT '',
      url TEXT NOT NULL,
      description TEXT DEFAULT '',
      posted_at TEXT DEFAULT '',
      source TEXT NOT NULL DEFAULT '',
      fetched_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_jobs_company ON company_jobs(company);
  `);
  // Migration : données lycée + historique du chat synchronisés (temps réel multi-appareils)
  const stateCols = db.prepare("PRAGMA table_info(user_state)").all().map(r => r.name);
  if (!stateCols.includes('lycee_json')) db.exec("ALTER TABLE user_state ADD COLUMN lycee_json TEXT DEFAULT '{}'");
  if (!stateCols.includes('chat_json')) db.exec("ALTER TABLE user_state ADD COLUMN chat_json TEXT DEFAULT '[]'");
  return db;
}

export function uid(prefix='id') { return `${prefix}_${crypto.randomBytes(12).toString('hex')}`; }

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored||'').split(':');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const out = crypto.scryptSync(password, salt, 64).toString('hex');
  try { return crypto.timingSafeEqual(Buffer.from(hash,'hex'), Buffer.from(out,'hex')); } catch { return false; }
}

export function createSession(db, userId, days=30) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const exp = new Date(now.getTime() + days*86400000);
  db.prepare('INSERT INTO sessions (token,user_id,created_at,expires_at) VALUES (?,?,?,?)')
    .run(token, userId, now.toISOString(), exp.toISOString());
  return { token, expiresAt: exp.toISOString() };
}

export function getSessionUser(db, token) {
  if (!token) return null;
  const row = db.prepare(`
    SELECT u.id, u.email, u.name, u.provider, u.avatar_url, s.expires_at
    FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?`).get(token);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token=?').run(token);
    return null;
  }
  return { id: row.id, email: row.email, name: row.name, provider: row.provider, avatar_url: row.avatar_url };
}

export function deleteSession(db, token) {
  if (token) db.prepare('DELETE FROM sessions WHERE token=?').run(token);
}

// --- Offres récupérées directement sur les sites carrières des entreprises ---
export function replaceJobsForSource(db, source, rows) {
  const now = new Date().toISOString();
  const ins = db.prepare(`INSERT OR REPLACE INTO company_jobs
    (id, company, title, location, contract, url, description, posted_at, source, fetched_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`);
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM company_jobs WHERE source=?').run(source);
    for (const r of rows) {
      ins.run(r.id, r.company, r.title, r.location || '', r.contract || '', r.url, r.description || '', r.postedAt || '', source, now);
    }
    db.exec('COMMIT');
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch {}
    throw e;
  }
  return rows.length;
}

export function pruneJobsFromSources(db, keepSources) {
  if (!keepSources || keepSources.length === 0) return 0;
  const marks = keepSources.map(() => '?').join(',');
  const info = db.prepare(`DELETE FROM company_jobs WHERE source NOT IN (${marks})`).run(...keepSources);
  return info.changes || 0;
}

export function listCompanyJobs(db) {
  return db.prepare('SELECT id, company, title, location, contract, url, description, posted_at, source, fetched_at FROM company_jobs ORDER BY company ASC, title ASC').all()
    .map(r => ({
      id: r.id, company: r.company, title: r.title, location: r.location, contract: r.contract,
      url: r.url, description: r.description, postedAt: r.posted_at, source: r.source, fetchedAt: r.fetched_at,
    }));
}
