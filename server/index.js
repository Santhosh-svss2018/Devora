import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, ensureSeedUser, publicUser, STORAGE_DIR } from './db.js';
import { canAccessRepo } from './access.js';
import gitHttpRouter, { HAS_CUSTOM_JWT_SECRET, JWT_SECRET } from './gitHttp.js';
import {
  branchExists,
  commitFileEdit,
  createBranch,
  deleteBareRepo,
  getBlob,
  getBranchDiff,
  getBranches,
  getCommits,
  getTree,
  initBareRepo,
  mergeBranches,
  sanitizeSegment,
} from './gitService.js';

const PORT = Number(process.env.PORT) || 4000;
const PUBLIC_URL = String(process.env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const RAW_CORS_ORIGIN = String(process.env.CORS_ORIGIN || '').trim();
const ALLOWED_ORIGINS = RAW_CORS_ORIGIN
  ? RAW_CORS_ORIGIN.split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  : [];

if (process.env.NODE_ENV === 'production' && !HAS_CUSTOM_JWT_SECRET) {
  console.warn(
    '⚠️  [DEVORA WARNING] JWT_SECRET is not set in production! Falling back to the default dev secret. Set JWT_SECRET in your environment immediately.'
  );
}

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (curl, dev CLI, Git Smart HTTP) with no Origin header
      if (!origin || ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes('*')) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (ALLOWED_ORIGINS.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true,
  })
);

// Mount Git Smart HTTP BEFORE express.json() so raw binary packfile streams stay intact
app.use('/git', gitHttpRouter);

app.use(express.json({ limit: '2mb' }));

// Helper: JWT auth middleware
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }
  try {
    const payload = jwt.verify(header.slice(7).trim(), JWT_SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
    if (!user) return res.status(401).json({ error: 'User no longer exists' });
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function optionalAuth(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice(7).trim(), JWT_SECRET);
    return db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id) || null;
  } catch {
    return null;
  }
}

function signToken(user) {
  return jwt.sign({ id: user.id, username: user.username, email: user.email }, JWT_SECRET, {
    expiresIn: '7d',
  });
}

function parseLabels(raw, fallbackPriority) {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore malformed json
  }
  return fallbackPriority ? [fallbackPriority] : [];
}

function formatIssueRow(i) {
  const number = i.number || i.id;
  const labels = parseLabels(i.labels, i.priority);
  return {
    id: number,
    dbId: i.id,
    number,
    title: i.title,
    body: i.body || '',
    description: i.body || '',
    status: i.status,
    author: i.author_username || i.author,
    assignee: i.author_username || i.author,
    priority: i.priority || 'Medium',
    labels,
    commentCount: Number(i.comment_count || 0),
    milestone: 'v1.0',
    openedAt: i.created_at,
    createdAt: i.created_at,
    closedAt: i.closed_at || null,
    timeline: [
      { id: `iss-${i.id}`, author: i.author_username || i.author, time: i.created_at, text: 'opened this issue' },
    ],
  };
}

function formatPrRow(p) {
  const number = p.number || p.id;
  const description = p.description || p.body || '';
  return {
    id: number,
    dbId: p.id,
    number,
    title: p.title,
    description,
    status: p.status === 'merged' ? 'closed' : p.status,
    merged: p.status === 'merged',
    author: p.author_username || p.author,
    sourceBranch: p.source_branch,
    targetBranch: p.target_branch,
    mergeCommitHash: p.merge_commit_hash || null,
    openedAt: p.created_at,
    mergedAt: p.merged_at || null,
    commentsCount: 0,
    commitsCount: 1,
    filesChangedCount: 0,
    additions: 0,
    deletions: 0,
    hasConflict: false,
    checksStatus: 'passing',
    checksPassed: 1,
    checksTotal: 1,
    reviewers: [],
    timeline: [],
    reviewFiles: [],
  };
}

function formatRepoRow(row) {
  const branches = getBranches(row.owner_username, row.name, row.default_branch);
  const commits = getCommits(row.owner_username, row.name, row.default_branch, 20);
  const issuesRows = db
    .prepare(
      `SELECT i.*, u.username AS author_username,
              (SELECT COUNT(*) FROM issue_comments ic WHERE ic.issue_id = i.id) AS comment_count
       FROM issues i
       JOIN users u ON u.id = i.author_id
       WHERE i.repo_id = ?
       ORDER BY COALESCE(i.number, i.id) DESC`
    )
    .all(row.id);
  const prRows = db
    .prepare(
      `SELECT p.*, u.username AS author_username
       FROM pull_requests p
       JOIN users u ON u.id = p.author_id
       WHERE p.repo_id = ?
       ORDER BY COALESCE(p.number, p.id) DESC`
    )
    .all(row.id);

  return {
    id: `db-repo-${row.id}`,
    dbId: row.id,
    owner: row.owner_username,
    name: row.name,
    description: row.description || 'Cloud-hosted repository on DEVORA.',
    visibility: row.visibility,
    defaultBranch: row.default_branch || 'main',
    createdAt: row.created_at,
    language: 'JavaScript',
    languageColor: '#F1E05A',
    stars: 1,
    forks: 0,
    watchers: 1,
    starred: false,
    watching: true,
    tagsCount: 0,
    license: 'MIT',
    release: 'v0.1.0',
    updated: commits[0]?.timestamp || 'just now',
    totalCommits: commits.length,
    pinned: true,
    contributors: [row.owner_username],
    topics: ['devora', 'git', 'dev-cli'],
    cloneUrl: `${PUBLIC_URL}/git/${row.owner_username}/${row.name}.git`,
    branches,
    commits,
    issues: issuesRows.map(formatIssueRow),
    pullRequests: prRows.map(formatPrRow),
    protection: {
      requireReviews: false,
      requireStatusChecks: false,
      requireSignedCommits: false,
      blockForcePushes: false,
    },
    webhooks: [],
  };
}

function seedDemoData() {
  const user = ensureSeedUser();
  const demo = db
    .prepare('SELECT * FROM repositories WHERE owner_id = ? AND name = ?')
    .get(user.id, 'devora-demo');

  if (!demo) {
    db.prepare(
      'INSERT INTO repositories (owner_id, name, description, visibility, default_branch) VALUES (?, ?, ?, ?, ?)'
    ).run(
      user.id,
      'devora-demo',
      'Live bare Git repository seeded by the DEVORA Express backend.',
      'public',
      'main'
    );
  }

  initBareRepo(user.username, 'devora-demo', {
    initReadme: true,
    description: 'Live bare Git repository seeded by the DEVORA Express backend.',
    defaultBranch: 'main',
    authorName: 'Elena Vance',
    authorEmail: user.email,
    seedFiles: {
      'README.md': `# devora-demo

Live bare Git repository hosted by the **DEVORA** backend server (\`${STORAGE_DIR}/repos/elena-vance/devora-demo.git\`).

## Try the \`dev\` CLI

\`\`\`bash
dev clone ${PUBLIC_URL}/git/elena-vance/devora-demo.git
cd devora-demo
dev checkout -b feat/hello
dev commit -m "feat: update demo"
dev push feat/hello
\`\`\`
`,
      'src/index.js': `export function greet(name = 'DEVORA') {
  return \`Hello from \${name} — powered by bare Git + the dev CLI!\`;
}

console.log(greet());
`,
    },
  });
}

seedDemoData();

// ─── Health ────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    storageDir: STORAGE_DIR,
    service: 'devora-server',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// ─── Auth ──────────────────────────────────────────────────
app.post('/api/auth/register', (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const bio = String(req.body?.bio || '').trim();

  if (!username || !email || password.length < 6) {
    return res.status(400).json({
      error: 'Username, email, and a password (min 6 chars) are required.',
    });
  }
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return res.status(400).json({
      error: 'Username may only contain letters, numbers, dots, underscores, and hyphens.',
    });
  }

  const exists = db
    .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
    .get(username, email);
  if (exists) {
    return res.status(409).json({ error: 'Username or email is already registered.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (username, email, password_hash, bio) VALUES (?, ?, ?, ?)')
    .run(username, email, passwordHash, bio);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  const token = signToken(user);
  return res.status(201).json({ token, user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const identifier = String(req.body?.username || req.body?.email || '').trim();
  const password = String(req.body?.password || '');

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Username/email and password are required.' });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE username = ? OR email = ?')
    .get(identifier, identifier);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const token = signToken(user);
  return res.json({ token, user: publicUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// ─── Repositories ──────────────────────────────────────────
app.get('/api/repos', (req, res) => {
  const user = optionalAuth(req);
  const rows = db
    .prepare(
      `SELECT DISTINCT r.*, u.username AS owner_username
       FROM repositories r
       JOIN users u ON u.id = r.owner_id
       LEFT JOIN collaborators c ON c.repo_id = r.id AND c.user_id = ?
       WHERE r.visibility = 'public' OR r.owner_id = ? OR c.user_id IS NOT NULL
       ORDER BY r.id DESC`
    )
    .all(user ? user.id : -1, user ? user.id : -1);

  res.json({ repos: rows.map(formatRepoRow) });
});

app.post('/api/repos', requireAuth, (req, res) => {
  const rawName = String(req.body?.name || '').trim();
  const name = rawName
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const description = String(req.body?.description || '').trim();
  const visibility = req.body?.visibility === 'private' ? 'private' : 'public';
  const initReadme = Boolean(req.body?.initReadme ?? req.body?.readme ?? false);
  const defaultBranch = String(req.body?.defaultBranch || 'main').trim() || 'main';

  if (!name) {
    return res.status(400).json({ error: 'A valid repository name is required.' });
  }

  const existing = db
    .prepare('SELECT id FROM repositories WHERE owner_id = ? AND name = ?')
    .get(req.user.id, name);
  if (existing) {
    return res.status(409).json({ error: `Repository ${req.user.username}/${name} already exists.` });
  }

  const info = db
    .prepare(
      'INSERT INTO repositories (owner_id, name, description, visibility, default_branch) VALUES (?, ?, ?, ?, ?)'
    )
    .run(req.user.id, name, description, visibility, defaultBranch);

  initBareRepo(req.user.username, name, {
    initReadme,
    description,
    defaultBranch,
    authorName: req.user.username,
    authorEmail: req.user.email,
  });

  const row = db
    .prepare(
      `SELECT r.*, u.username AS owner_username
       FROM repositories r
       JOIN users u ON u.id = r.owner_id
       WHERE r.id = ?`
    )
    .get(info.lastInsertRowid);

  res.status(201).json({ repo: formatRepoRow(row) });
});

function findRepoRow(owner, repo) {
  return db
    .prepare(
      `SELECT r.*, u.username AS owner_username
       FROM repositories r
       JOIN users u ON u.id = r.owner_id
       WHERE u.username = ? AND r.name = ?`
    )
    .get(sanitizeSegment(owner), sanitizeSegment(repo));
}

function requireRepoAccess(req, res, requiredRole = 'read') {
  const row = findRepoRow(req.params.owner, req.params.repo);
  if (!row) {
    res.status(404).json({ error: 'Repository not found' });
    return null;
  }
  const user = req.user || optionalAuth(req);
  if (!canAccessRepo(row, user, requiredRole)) {
    if (!user) {
      res.status(401).json({ error: 'Authentication required to access this repository.' });
    } else {
      res.status(403).json({ error: `You do not have ${requiredRole} access to this repository.` });
    }
    return null;
  }
  return row;
}

function requireRepoWrite(req, res) {
  return requireRepoAccess(req, res, 'write');
}

function requireRepoAdmin(req, res) {
  return requireRepoAccess(req, res, 'admin');
}

app.get('/api/repos/:owner/:repo', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  res.json({ repo: formatRepoRow(row) });
});

app.patch('/api/repos/:owner/:repo', requireAuth, (req, res) => {
  const row = requireRepoAdmin(req, res);
  if (!row) return;
  const visibility =
    req.body?.visibility === 'private' || req.body?.visibility === 'public'
      ? req.body.visibility
      : row.visibility;
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : row.description;
  const defaultBranch =
    typeof req.body?.defaultBranch === 'string' && req.body.defaultBranch.trim()
      ? req.body.defaultBranch.trim()
      : row.default_branch;

  db.prepare(
    'UPDATE repositories SET visibility = ?, description = ?, default_branch = ? WHERE id = ?'
  ).run(visibility, description, defaultBranch, row.id);

  const updated = findRepoRow(row.owner_username, row.name);
  res.json({ repo: formatRepoRow(updated) });
});

app.delete('/api/repos/:owner/:repo', requireAuth, (req, res) => {
  const row = requireRepoAdmin(req, res);
  if (!row) return;
  db.prepare('DELETE FROM repositories WHERE id = ?').run(row.id);
  deleteBareRepo(row.owner_username, row.name);
  res.json({ deleted: true });
});

// ─── Collaborators ─────────────────────────────────────────
app.get('/api/repos/:owner/:repo/collaborators', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  const collaborators = db
    .prepare(
      `SELECT c.id, c.role, c.created_at, u.id AS user_id, u.username, u.email
       FROM collaborators c
       JOIN users u ON u.id = c.user_id
       WHERE c.repo_id = ?
       ORDER BY c.id ASC`
    )
    .all(row.id);
  res.json({ owner: row.owner_username, collaborators });
});

app.post('/api/repos/:owner/:repo/collaborators', requireAuth, (req, res) => {
  const row = requireRepoAdmin(req, res);
  if (!row) return;
  const username = String(req.body?.username || '').trim().replace(/^@/, '').toLowerCase();
  const role = ['read', 'write', 'admin'].includes(req.body?.role) ? req.body.role : 'read';
  if (!username) return res.status(400).json({ error: 'Username is required' });

  const targetUser = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username);
  if (!targetUser) {
    return res.status(404).json({ error: `User "@${username}" was not found.` });
  }
  if (Number(targetUser.id) === Number(row.owner_id)) {
    return res.status(400).json({ error: 'Repository owner already has full admin access.' });
  }

  db.prepare(
    `INSERT INTO collaborators (repo_id, user_id, role)
     VALUES (?, ?, ?)
     ON CONFLICT(repo_id, user_id) DO UPDATE SET role = excluded.role`
  ).run(row.id, targetUser.id, role);

  const collaborators = db
    .prepare(
      `SELECT c.id, c.role, c.created_at, u.id AS user_id, u.username, u.email
       FROM collaborators c JOIN users u ON u.id = c.user_id
       WHERE c.repo_id = ? ORDER BY c.id ASC`
    )
    .all(row.id);
  res.status(201).json({ collaborators });
});

app.delete('/api/repos/:owner/:repo/collaborators/:username', requireAuth, (req, res) => {
  const row = requireRepoAdmin(req, res);
  if (!row) return;
  const username = String(req.params.username || '').trim().replace(/^@/, '').toLowerCase();
  const targetUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (!targetUser) return res.status(404).json({ error: `User "@${username}" not found` });

  db.prepare('DELETE FROM collaborators WHERE repo_id = ? AND user_id = ?').run(row.id, targetUser.id);
  const collaborators = db
    .prepare(
      `SELECT c.id, c.role, c.created_at, u.id AS user_id, u.username, u.email
       FROM collaborators c JOIN users u ON u.id = c.user_id
       WHERE c.repo_id = ? ORDER BY c.id ASC`
    )
    .all(row.id);
  res.json({ collaborators });
});

// ─── Real Git Inspection Endpoints ─────────────────────────
app.get('/api/repos/:owner/:repo/tree', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  try {
    const ref = String(req.query.ref || row.default_branch || 'main');
    const data = getTree(row.owner_username, row.name, ref);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/repos/:owner/:repo/blob', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  const filePath = String(req.query.path || '');
  if (!filePath) return res.status(400).json({ error: 'Query param `path` is required' });
  try {
    const ref = String(req.query.ref || row.default_branch || 'main');
    const data = getBlob(row.owner_username, row.name, filePath, ref);
    res.json(data);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

app.get('/api/repos/:owner/:repo/commits', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  try {
    const ref = String(req.query.ref || row.default_branch || 'main');
    const commits = getCommits(row.owner_username, row.name, ref);
    res.json({ commits });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/repos/:owner/:repo/branches', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  try {
    const branches = getBranches(row.owner_username, row.name, row.default_branch);
    res.json({ branches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/repos/:owner/:repo/branches', requireAuth, (req, res) => {
  const row = requireRepoWrite(req, res);
  if (!row) return;
  const branchName = String(req.body?.name || '').trim();
  const fromBranch = String(req.body?.fromBranch || row.default_branch || 'main').trim();
  if (!branchName) return res.status(400).json({ error: 'Branch name is required' });
  try {
    const result = createBranch(row.owner_username, row.name, branchName, fromBranch);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── Browser File Editor / Commit Endpoint ─────────────────
app.put('/api/repos/:owner/:repo/files', requireAuth, (req, res) => {
  const row = requireRepoWrite(req, res);
  if (!row) return;
  const branch = String(req.body?.branch || row.default_branch || 'main').trim();
  const filePath = String(req.body?.path || '').trim();
  const content = req.body?.content ?? '';
  const message = String(req.body?.message || '').trim();

  if (!filePath) return res.status(400).json({ error: 'File path is required' });

  try {
    const result = commitFileEdit(row.owner_username, row.name, {
      branch,
      filePath,
      content: String(content),
      message: message || `Update ${filePath}`,
      authorName: req.user.username,
      authorEmail: req.user.email,
    });
    res.status(200).json({ commit: result });
  } catch (err) {
    const status = /does not exist|invalid|no changes|required/i.test(err.message) ? 400 : 500;
    res.status(status).json({ error: err.message });
  }
});

// ─── Issues & Comments ─────────────────────────────────────
function findIssueRow(repoId, numParam) {
  const num = Number(numParam);
  if (!Number.isFinite(num)) return null;
  return db
    .prepare(
      `SELECT i.*, u.username AS author_username,
              (SELECT COUNT(*) FROM issue_comments ic WHERE ic.issue_id = i.id) AS comment_count
       FROM issues i JOIN users u ON u.id = i.author_id
       WHERE i.repo_id = ? AND (i.number = ? OR i.id = ?)
       ORDER BY CASE WHEN i.number = ? THEN 0 ELSE 1 END
       LIMIT 1`
    )
    .get(repoId, num, num, num);
}

app.get('/api/repos/:owner/:repo/issues', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  const issues = db
    .prepare(
      `SELECT i.*, u.username AS author_username,
              (SELECT COUNT(*) FROM issue_comments ic WHERE ic.issue_id = i.id) AS comment_count
       FROM issues i JOIN users u ON u.id = i.author_id
       WHERE i.repo_id = ? ORDER BY COALESCE(i.number, i.id) DESC`
    )
    .all(row.id);
  res.json({ issues: issues.map(formatIssueRow) });
});

app.post('/api/repos/:owner/:repo/issues', requireAuth, (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  const title = String(req.body?.title || '').trim();
  if (!title) return res.status(400).json({ error: 'Issue title is required' });
  const body = String(req.body?.body ?? req.body?.description ?? '').trim();
  const priority = String(req.body?.priority || 'Medium');
  const labelsArr = Array.isArray(req.body?.labels)
    ? req.body.labels.map((l) => String(l).trim()).filter(Boolean)
    : [priority];
  const nextNumRow = db
    .prepare('SELECT COALESCE(MAX(number), 0) + 1 AS next_num FROM issues WHERE repo_id = ?')
    .get(row.id);
  const number = nextNumRow.next_num;

  const info = db
    .prepare(
      'INSERT INTO issues (repo_id, number, author_id, title, body, priority, labels) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(row.id, number, req.user.id, title, body, priority, JSON.stringify(labelsArr));
  const issue = findIssueRow(row.id, number) || db.prepare('SELECT * FROM issues WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ issue: formatIssueRow({ ...issue, author_username: req.user.username }) });
});

app.patch('/api/repos/:owner/:repo/issues/:number', requireAuth, (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  const issue = findIssueRow(row.id, req.params.number);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });

  const isAuthor = Number(issue.author_id) === Number(req.user.id);
  if (!isAuthor && !canAccessRepo(row, req.user, 'write')) {
    return res.status(403).json({ error: 'Only the issue author or repo writers can update this issue.' });
  }

  const nextTitle = typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : issue.title;
  const nextBody = typeof req.body?.body === 'string' ? req.body.body : issue.body;
  const nextStatus =
    req.body?.status === 'open' || req.body?.status === 'closed' ? req.body.status : issue.status;
  const nextLabels = Array.isArray(req.body?.labels)
    ? JSON.stringify(req.body.labels.map((l) => String(l).trim()).filter(Boolean))
    : issue.labels;
  const closedAt = nextStatus === 'closed' ? issue.closed_at || new Date().toISOString() : null;

  db.prepare(
    'UPDATE issues SET title = ?, body = ?, status = ?, labels = ?, closed_at = ? WHERE id = ?'
  ).run(nextTitle, nextBody, nextStatus, nextLabels, closedAt, issue.id);

  const updated = findIssueRow(row.id, issue.number || issue.id);
  res.json({ issue: formatIssueRow(updated) });
});

app.get('/api/repos/:owner/:repo/issues/:number/comments', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  const issue = findIssueRow(row.id, req.params.number);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });

  const comments = db
    .prepare(
      `SELECT ic.id, ic.body, ic.created_at, u.username AS author
       FROM issue_comments ic JOIN users u ON u.id = ic.author_id
       WHERE ic.issue_id = ? ORDER BY ic.id ASC`
    )
    .all(issue.id);
  res.json({ comments });
});

app.post('/api/repos/:owner/:repo/issues/:number/comments', requireAuth, (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  const issue = findIssueRow(row.id, req.params.number);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });

  const body = String(req.body?.body || '').trim();
  if (!body) return res.status(400).json({ error: 'Comment body is required' });

  const info = db
    .prepare('INSERT INTO issue_comments (issue_id, author_id, body) VALUES (?, ?, ?)')
    .run(issue.id, req.user.id, body);
  const comment = db
    .prepare(
      `SELECT ic.id, ic.body, ic.created_at, u.username AS author
       FROM issue_comments ic JOIN users u ON u.id = ic.author_id
       WHERE ic.id = ?`
    )
    .get(info.lastInsertRowid);
  res.status(201).json({ comment });
});

// ─── Pull Requests ─────────────────────────────────────────
function findPullRequestRow(repoId, numParam) {
  const num = Number(numParam);
  if (!Number.isFinite(num)) return null;
  return db
    .prepare(
      `SELECT p.*, u.username AS author_username
       FROM pull_requests p
       JOIN users u ON u.id = p.author_id
       WHERE p.repo_id = ? AND (p.number = ? OR p.id = ?)
       ORDER BY CASE WHEN p.number = ? THEN 0 ELSE 1 END
       LIMIT 1`
    )
    .get(repoId, num, num, num);
}

app.get('/api/repos/:owner/:repo/pulls', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  const pulls = db
    .prepare(
      `SELECT p.*, u.username AS author_username
       FROM pull_requests p JOIN users u ON u.id = p.author_id
       WHERE p.repo_id = ? ORDER BY COALESCE(p.number, p.id) DESC`
    )
    .all(row.id);
  res.json({ pullRequests: pulls.map(formatPrRow) });
});

app.post('/api/repos/:owner/:repo/pulls', requireAuth, (req, res) => {
  const row = requireRepoWrite(req, res);
  if (!row) return;
  const title = String(req.body?.title || '').trim();
  const sourceBranch = String(req.body?.sourceBranch || req.body?.source_branch || '').trim();
  const targetBranch = String(
    req.body?.targetBranch || req.body?.target_branch || row.default_branch
  ).trim();
  if (!title || !sourceBranch || !targetBranch) {
    return res.status(400).json({ error: 'Title, sourceBranch, and targetBranch are required' });
  }
  if (sourceBranch === targetBranch) {
    return res.status(400).json({ error: 'Source and target branches must be different' });
  }
  if (!branchExists(row.owner_username, row.name, sourceBranch)) {
    return res.status(400).json({ error: `Source branch "${sourceBranch}" does not exist` });
  }
  if (!branchExists(row.owner_username, row.name, targetBranch)) {
    return res.status(400).json({ error: `Target branch "${targetBranch}" does not exist` });
  }

  const description = String(req.body?.description || req.body?.body || '').trim();
  const status = req.body?.draft ? 'draft' : 'open';
  const nextNumRow = db
    .prepare('SELECT COALESCE(MAX(number), 0) + 1 AS next_num FROM pull_requests WHERE repo_id = ?')
    .get(row.id);
  const number = nextNumRow.next_num;

  const info = db
    .prepare(
      `INSERT INTO pull_requests
         (repo_id, number, author_id, title, description, body, source_branch, target_branch, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(row.id, number, req.user.id, title, description, description, sourceBranch, targetBranch, status);

  const prRow = db
    .prepare(
      `SELECT p.*, u.username AS author_username
       FROM pull_requests p JOIN users u ON u.id = p.author_id
       WHERE p.id = ?`
    )
    .get(info.lastInsertRowid);

  res.status(201).json({ pullRequest: formatPrRow(prRow) });
});

app.get('/api/repos/:owner/:repo/pulls/:number/diff', (req, res) => {
  const row = requireRepoAccess(req, res, 'read');
  if (!row) return;
  const pr = findPullRequestRow(row.id, req.params.number);
  if (!pr) return res.status(404).json({ error: 'Pull request not found' });

  try {
    const diff = getBranchDiff(row.owner_username, row.name, pr.target_branch, pr.source_branch);
    res.json({ pullRequest: formatPrRow(pr), ...diff });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/repos/:owner/:repo/pulls/:number/merge', requireAuth, (req, res) => {
  const row = requireRepoWrite(req, res);
  if (!row) return;
  const pr = findPullRequestRow(row.id, req.params.number);
  if (!pr) return res.status(404).json({ error: 'Pull request not found' });
  if (pr.status === 'merged') {
    return res.status(409).json({
      merged: false,
      conflict: false,
      error: `Pull request #${pr.number || pr.id} is already merged.`,
    });
  }

  try {
    const result = mergeBranches(row.owner_username, row.name, {
      baseBranch: pr.target_branch,
      headBranch: pr.source_branch,
      message: `Merge PR #${pr.number || pr.id}: ${pr.title}`,
      authorName: req.user.username,
      authorEmail: req.user.email,
    });

    if (!result.merged) {
      return res.status(409).json(result);
    }

    db.prepare(
      `UPDATE pull_requests
       SET status = 'merged', merge_commit_hash = ?, merged_at = datetime('now')
       WHERE id = ?`
    ).run(result.commitHash, pr.id);

    // PR Auto-Close Hook: close any open issues matching `closes|fixes|resolves #<num>`
    const combinedText = `${pr.title || ''}\n${pr.description || ''}\n${pr.body || ''}`;
    const refRegex = /(?:closes|fixes|resolves)\s+#(\d+)/gi;
    const refs = new Set();
    let match;
    while ((match = refRegex.exec(combinedText)) !== null) {
      refs.add(Number(match[1]));
    }
    const closedIssues = [];
    for (const issueNum of refs) {
      const upd = db
        .prepare(
          `UPDATE issues
           SET status = 'closed', closed_at = datetime('now')
           WHERE repo_id = ? AND status = 'open' AND (number = ? OR id = ?)`
        )
        .run(row.id, issueNum, issueNum);
      if (upd.changes > 0) closedIssues.push(issueNum);
    }

    const updatedPr = findPullRequestRow(row.id, pr.number || pr.id);
    res.status(200).json({
      merged: true,
      conflict: false,
      commitHash: result.commitHash,
      fullCommitHash: result.fullCommitHash,
      closedIssues,
      pullRequest: formatPrRow(updatedPr),
    });
  } catch (err) {
    res.status(500).json({ merged: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n  DEVORA Backend API & Git Smart HTTP Server running`);
  console.log(`  ➜  API:     ${PUBLIC_URL}/api/health`);
  console.log(`  ➜  Git:     ${PUBLIC_URL}/git/:owner/:repo.git`);
  console.log(`  ➜  Storage: ${STORAGE_DIR}`);
  if (ALLOWED_ORIGINS.length > 0) {
    console.log(`  ➜  CORS:    ${ALLOWED_ORIGINS.join(', ')}`);
  }
  console.log(`  ➜  Seeded:  elena-vance / devora1234  (repo: elena-vance/devora-demo)\n`);
});
