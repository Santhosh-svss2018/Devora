import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STORAGE_DIR = path.resolve(process.env.STORAGE_DIR || path.join(__dirname, 'storage'));
export const REPOS_DIR = path.join(STORAGE_DIR, 'repos');
export const DB_PATH = path.join(STORAGE_DIR, 'devora.db');

fs.mkdirSync(STORAGE_DIR, { recursive: true });
fs.mkdirSync(REPOS_DIR, { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Schema initialization (mirrors PostgreSQL DDL for easy swap later)
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL COLLATE NOCASE,
    email TEXT UNIQUE NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    bio TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS repositories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL,
    name TEXT NOT NULL COLLATE NOCASE,
    description TEXT DEFAULT '',
    visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public', 'private')),
    default_branch TEXT NOT NULL DEFAULT 'main',
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(owner_id, name),
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS issues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    repo_id INTEGER NOT NULL,
    number INTEGER,
    author_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    body TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'closed')),
    priority TEXT NOT NULL DEFAULT 'Medium',
    labels TEXT NOT NULL DEFAULT '[]',
    created_at TEXT DEFAULT (datetime('now')),
    closed_at TEXT,
    FOREIGN KEY (repo_id) REFERENCES repositories(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS issue_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    issue_id INTEGER NOT NULL,
    author_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS collaborators (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    repo_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL DEFAULT 'read' CHECK(role IN ('read', 'write', 'admin')),
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(repo_id, user_id),
    FOREIGN KEY (repo_id) REFERENCES repositories(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS pull_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    repo_id INTEGER NOT NULL,
    number INTEGER,
    author_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    body TEXT DEFAULT '',
    source_branch TEXT NOT NULL,
    target_branch TEXT NOT NULL DEFAULT 'main',
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'closed', 'draft', 'merged')),
    merge_commit_hash TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    merged_at TEXT,
    FOREIGN KEY (repo_id) REFERENCES repositories(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Safe forward migrations for existing SQLite databases
const issueColumns = new Set(db.prepare('PRAGMA table_info(issues)').all().map((c) => c.name));
if (!issueColumns.has('number')) {
  db.exec('ALTER TABLE issues ADD COLUMN number INTEGER');
  db.exec('UPDATE issues SET number = id WHERE number IS NULL');
}
if (!issueColumns.has('labels')) {
  db.exec("ALTER TABLE issues ADD COLUMN labels TEXT NOT NULL DEFAULT '[]'");
}
if (!issueColumns.has('closed_at')) {
  db.exec('ALTER TABLE issues ADD COLUMN closed_at TEXT');
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_issues_repo_number ON issues(repo_id, number)');

const prColumns = new Set(db.prepare('PRAGMA table_info(pull_requests)').all().map((c) => c.name));
if (!prColumns.has('number')) {
  db.exec('ALTER TABLE pull_requests ADD COLUMN number INTEGER');
  db.exec('UPDATE pull_requests SET number = id WHERE number IS NULL');
}
if (!prColumns.has('description')) {
  db.exec("ALTER TABLE pull_requests ADD COLUMN description TEXT DEFAULT ''");
  db.exec("UPDATE pull_requests SET description = COALESCE(body, '') WHERE description = ''");
}
if (!prColumns.has('merge_commit_hash')) {
  db.exec('ALTER TABLE pull_requests ADD COLUMN merge_commit_hash TEXT');
}
if (!prColumns.has('merged_at')) {
  db.exec('ALTER TABLE pull_requests ADD COLUMN merged_at TEXT');
}
db.exec(
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_pull_requests_repo_number ON pull_requests(repo_id, number)'
);

export function ensureSeedUser() {
  const existing = db.prepare('SELECT * FROM users WHERE username = ?').get('elena-vance');
  if (existing) return existing;

  const hash = bcrypt.hashSync('devora1234', 10);
  const info = db
    .prepare('INSERT INTO users (username, email, password_hash, bio) VALUES (?, ?, ?, ?)')
    .run(
      'elena-vance',
      'elena@helixdb.dev',
      hash,
      'VP Engineering at HelixDB. Building distributed Devora packfile storage and developer tooling.'
    );

  return db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
}

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    bio: row.bio || '',
    created_at: row.created_at,
  };
}
