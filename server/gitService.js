import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPOS_DIR } from './db.js';

const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;

function getPublicBaseUrl() {
  const fallback = `http://localhost:${Number(process.env.PORT) || 4000}`;
  return String(process.env.PUBLIC_URL || fallback).replace(/\/+$/, '');
}

export function sanitizeSegment(raw) {
  return String(raw || '').trim().replace(/\.git$/i, '');
}

export function getBareRepoPath(owner, repo) {
  const cleanOwner = sanitizeSegment(owner);
  const cleanRepo = sanitizeSegment(repo);
  if (
    !SAFE_SEGMENT.test(cleanOwner) ||
    !SAFE_SEGMENT.test(cleanRepo) ||
    cleanOwner === '..' ||
    cleanRepo === '..'
  ) {
    throw new Error('Invalid repository owner or name');
  }

  const full = path.resolve(REPOS_DIR, cleanOwner, `${cleanRepo}.git`);
  const base = path.resolve(REPOS_DIR);
  if (!full.startsWith(base + path.sep)) {
    throw new Error('Invalid repository path');
  }
  return full;
}

export function repoExistsOnDisk(owner, repo) {
  try {
    return fs.existsSync(getBareRepoPath(owner, repo));
  } catch {
    return false;
  }
}

function runGit(args, options = {}) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true,
    ...options,
  });
}

function hasAnyCommits(repoPath) {
  try {
    runGit(['--git-dir', repoPath, 'rev-parse', '--verify', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] });
    return true;
  } catch {
    return false;
  }
}

function resolveRef(repoPath, preferred = 'main') {
  const candidates = [preferred, 'main', 'master', 'HEAD'].filter(Boolean);
  for (const ref of candidates) {
    try {
      runGit(['--git-dir', repoPath, 'rev-parse', '--verify', `${ref}^{commit}`], {
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return ref;
    } catch {
      // try next
    }
  }
  return null;
}

/**
 * Initializes a bare Git repository on disk.
 * If initReadme (or extra seed files) is provided, creates an initial commit on `defaultBranch`.
 */
export function initBareRepo(
  owner,
  repo,
  {
    initReadme = false,
    description = '',
    defaultBranch = 'main',
    authorName = owner,
    authorEmail = `${owner}@devora.dev`,
    seedFiles = null,
  } = {}
) {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) {
    fs.mkdirSync(path.dirname(repoPath), { recursive: true });
    runGit(['init', '--bare', '-b', defaultBranch, repoPath]);
    runGit(['--git-dir', repoPath, 'config', 'http.receivepack', 'true']);
    runGit(['--git-dir', repoPath, 'config', 'http.uploadpack', 'true']);
    runGit(['--git-dir', repoPath, 'symbolic-ref', 'HEAD', `refs/heads/${defaultBranch}`]);
  }

  const shouldSeed = (initReadme || (seedFiles && Object.keys(seedFiles).length > 0)) && !hasAnyCommits(repoPath);
  if (shouldSeed) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'devora-seed-'));
    try {
      runGit(['init', '-b', defaultBranch], { cwd: tmpDir });
      runGit(['config', 'user.name', authorName], { cwd: tmpDir });
      runGit(['config', 'user.email', authorEmail], { cwd: tmpDir });

      const publicUrl = getPublicBaseUrl();
      const filesToWrite = seedFiles || {
        'README.md': `# ${repo}\n\n${description || 'A cloud-hosted repository on DEVORA.'}\n\n## Quick Start with the \`dev\` CLI\n\n\`\`\`bash\ndev clone ${publicUrl}/git/${owner}/${repo}.git\ncd ${repo}\ndev checkout -b feat/my-change\ndev commit -m "feat: initial change"\ndev push main\n\`\`\`\n`,
      };

      for (const [relPath, content] of Object.entries(filesToWrite)) {
        const target = path.join(tmpDir, relPath);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, content, 'utf8');
      }

      runGit(['add', '-A'], { cwd: tmpDir });
      runGit(['commit', '-m', 'chore: initial commit'], { cwd: tmpDir });
      runGit(['push', repoPath, `HEAD:refs/heads/${defaultBranch}`], { cwd: tmpDir });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  return repoPath;
}

export function deleteBareRepo(owner, repo) {
  const repoPath = getBareRepoPath(owner, repo);
  if (fs.existsSync(repoPath)) {
    fs.rmSync(repoPath, { recursive: true, force: true });
  }
}

function guessLanguage(filename) {
  const ext = path.extname(filename).toLowerCase();
  const map = {
    '.js': 'js',
    '.mjs': 'js',
    '.cjs': 'js',
    '.jsx': 'jsx',
    '.ts': 'ts',
    '.tsx': 'tsx',
    '.rs': 'rust',
    '.go': 'go',
    '.py': 'python',
    '.json': 'json',
    '.md': 'markdown',
    '.toml': 'toml',
    '.css': 'css',
    '.html': 'html',
  };
  return map[ext] || 'text';
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

/**
 * Lists files and folders from the bare repository using `git ls-tree`.
 */
export function getTree(owner, repo, ref = 'main') {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) return { ref, empty: true, entries: [], tree: [] };

  const activeRef = resolveRef(repoPath, ref);
  if (!activeRef) return { ref, empty: true, entries: [], tree: [] };

  // Get flat recursive list with byte sizes
  const raw = runGit(['--git-dir', repoPath, 'ls-tree', '-r', '-l', activeRef]);
  const lines = raw.split(/\r?\n/).filter(Boolean);

  const entries = [];
  const rootNodes = [];
  const dirMap = new Map();

  const ensureDir = (dirPath) => {
    if (dirMap.has(dirPath)) return dirMap.get(dirPath);
    const parts = dirPath.split('/');
    const name = parts[parts.length - 1];
    const node = {
      name,
      path: dirPath,
      type: 'dir',
      lastCommit: 'Tracked in ' + activeRef,
      updated: 'synced',
      children: [],
    };
    dirMap.set(dirPath, node);
    if (parts.length === 1) {
      rootNodes.push(node);
    } else {
      const parentPath = parts.slice(0, -1).join('/');
      const parent = ensureDir(parentPath);
      parent.children.push(node);
    }
    return node;
  };

  for (const line of lines) {
    // format: <mode> <type> <object> <size>\t<path>
    const tabIdx = line.indexOf('\t');
    if (tabIdx === -1) continue;
    const meta = line.slice(0, tabIdx).trim().split(/\s+/);
    const filePath = line.slice(tabIdx + 1);
    const type = meta[1];
    const sizeBytes = meta[3] === '-' ? 0 : Number(meta[3]) || 0;
    if (type !== 'blob') continue;

    // Grab last commit metadata for each file (lightweight)
    let lastCommit = 'Committed to ' + activeRef;
    let author = owner;
    let hash = '';
    let updated = 'recently';
    try {
      const logLine = runGit([
        '--git-dir',
        repoPath,
        'log',
        '-n',
        '1',
        '--format=%h%x1f%an%x1f%ar%x1f%s',
        activeRef,
        '--',
        filePath,
      ]).trim();
      if (logLine) {
        const [h, a, rel, msg] = logLine.split('\x1f');
        hash = h;
        author = a;
        updated = rel;
        lastCommit = msg;
      }
    } catch {
      // ignore per-file log error
    }

    const fileNode = {
      name: path.basename(filePath),
      path: filePath,
      type: 'file',
      language: guessLanguage(filePath),
      sizeBytes,
      size: formatBytes(sizeBytes),
      hash,
      author,
      updated,
      lastCommit,
    };

    entries.push(fileNode);

    const parts = filePath.split('/');
    if (parts.length === 1) {
      rootNodes.push(fileNode);
    } else {
      const parent = ensureDir(parts.slice(0, -1).join('/'));
      parent.children.push(fileNode);
    }
  }

  // Fill directory lastCommit/updated from their first child
  for (const dir of dirMap.values()) {
    const first = dir.children[0];
    if (first) {
      dir.lastCommit = first.lastCommit;
      dir.updated = first.updated;
    }
  }

  // Sort directories before files
  const sortNodes = (nodes) => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const n of nodes) {
      if (n.children) sortNodes(n.children);
    }
  };
  sortNodes(rootNodes);

  return { ref: activeRef, empty: false, entries, tree: rootNodes };
}

/**
 * Reads file contents from the bare repository using `git show <ref>:<path>`.
 */
export function getBlob(owner, repo, filePath, ref = 'main') {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) throw new Error('Repository not found');
  const activeRef = resolveRef(repoPath, ref);
  if (!activeRef) throw new Error('Repository has no commits yet');

  const safePath = String(filePath || '').replace(/^\/+/, '').replace(/\\/g, '/');
  if (!safePath || safePath.includes('..')) {
    throw new Error('Invalid file path');
  }

  const content = runGit(['--git-dir', repoPath, 'show', `${activeRef}:${safePath}`]);
  const lines = content.split(/\r?\n/);

  let meta = { hash: '', author: owner, updated: 'recently', lastCommit: '' };
  try {
    const logLine = runGit([
      '--git-dir',
      repoPath,
      'log',
      '-n',
      '1',
      '--format=%h%x1f%an%x1f%ar%x1f%s',
      activeRef,
      '--',
      safePath,
    ]).trim();
    if (logLine) {
      const [h, a, rel, msg] = logLine.split('\x1f');
      meta = { hash: h, author: a, updated: rel, lastCommit: msg };
    }
  } catch {
    // ignore
  }

  return {
    path: safePath,
    name: path.basename(safePath),
    ref: activeRef,
    language: guessLanguage(safePath),
    content,
    lines: lines.length,
    size: formatBytes(Buffer.byteLength(content, 'utf8')),
    ...meta,
  };
}

/**
 * Reads a parsed unified diff for a given commit hash so the UI can toggle Unified/Split.
 */
function getCommitSampleDiff(repoPath, hash) {
  try {
    const raw = runGit(['--git-dir', repoPath, 'show', '--unified=3', '--format=', hash]);
    const lines = raw.split(/\r?\n/);
    let file = 'README.md';
    let hunkHeader = '@@ -0,0 +1,1 @@';
    let oldLine = 1;
    let newLine = 1;
    const unified = [];
    let inHunk = false;

    for (const line of lines) {
      if (line.startsWith('+++ b/')) {
        if (!inHunk) file = line.slice(6);
      } else if (line.startsWith('@@ ')) {
        if (inHunk && unified.length > 0) break;
        inHunk = true;
        hunkHeader = line;
        const m = line.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
        if (m) {
          oldLine = Number(m[1]);
          newLine = Number(m[2]);
        }
      } else if (inHunk) {
        if (line.startsWith('+')) {
          unified.push({ type: 'add', oldLine: null, newLine: newLine++, text: line.slice(1) });
        } else if (line.startsWith('-')) {
          unified.push({ type: 'del', oldLine: oldLine++, newLine: null, text: line.slice(1) });
        } else if (line.startsWith(' ')) {
          unified.push({ type: 'ctx', oldLine: oldLine++, newLine: newLine++, text: line.slice(1) });
        }
        if (unified.length >= 40) break;
      }
    }

    return { file, hunkHeader, unified };
  } catch {
    return { file: 'README.md', hunkHeader: '@@ -0,0 +1,1 @@', unified: [] };
  }
}

/**
 * Reads real commit history from the bare repository using `git log`.
 */
export function getCommits(owner, repo, ref = 'main', limit = 50) {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) return [];
  const activeRef = resolveRef(repoPath, ref);
  if (!activeRef) return [];

  const format = '%H%x1f%h%x1f%an%x1f%ae%x1f%ar%x1f%s%x1e';
  let raw = '';
  try {
    raw = runGit([
      '--git-dir',
      repoPath,
      'log',
      activeRef,
      `-n`,
      String(limit),
      `--format=${format}`,
      '--shortstat',
    ]);
  } catch {
    return [];
  }

  const records = raw.split('\x1e');
  const commits = [];
  for (let i = 0; i < records.length; i++) {
    const chunk = records[i].trim();
    if (!chunk) continue;
    const fields = chunk.split('\x1f');
    if (fields.length < 6) continue;
    const [fullHash, hash, author, email, timestamp, messageWithStat] = fields;
    const msgLines = messageWithStat.split(/\r?\n/);
    const message = msgLines[0].trim();

    // Parse optional trailing shortstat line belonging to THIS commit (appears before next record)
    const statSource = records[i + 1] ? records[i + 1].split('\x1f')[0] : '';
    const filesMatch = statSource.match(/(\d+)\s+file/);
    const addMatch = statSource.match(/(\d+)\s+insertion/);
    const delMatch = statSource.match(/(\d+)\s+deletion/);

    // Strip any shortstat prefix that leaked into the start of fullHash
    const cleanFullHash = fullHash.split(/\r?\n/).pop().trim();
    const diff = getCommitSampleDiff(repoPath, cleanFullHash);

    commits.push({
      hash: hash.trim(),
      fullHash: cleanFullHash,
      message,
      author: author.trim(),
      email: email.trim(),
      branch: activeRef,
      timestamp: timestamp.trim(),
      filesChanged: filesMatch ? Number(filesMatch[1]) : 1,
      additions: addMatch ? Number(addMatch[1]) : 0,
      deletions: delMatch ? Number(delMatch[1]) : 0,
      verified: true,
      ...diff,
    });
  }

  return commits;
}

/**
 * Reads real branches from the bare repository using `git branch`.
 */
export function getBranches(owner, repo, defaultBranch = 'main') {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) return [];
  if (!hasAnyCommits(repoPath)) {
    return [
      {
        name: defaultBranch,
        isDefault: true,
        protected: false,
        lastCommitHash: '',
        lastCommitMsg: 'No commits yet',
        author: owner,
        updated: 'just now',
        ahead: 0,
        behind: 0,
        status: 'active',
        color: 'primary',
      },
    ];
  }

  const raw = runGit([
    '--git-dir',
    repoPath,
    'branch',
    '--format=%(refname:short)\x1f%(objectname:short)\x1f%(authorname)\x1f%(creatordate:relative)\x1f%(contents:subject)',
  ]);

  return raw
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line, idx) => {
      const [name, hash, author, updated, msg] = line.split('\x1f');
      const isDefault = name === defaultBranch || (idx === 0 && !raw.includes(`${defaultBranch}\x1f`));
      return {
        name,
        isDefault,
        protected: isDefault,
        lastCommitHash: hash || '',
        lastCommitMsg: msg || '',
        author: author || owner,
        updated: updated || 'recently',
        ahead: 0,
        behind: 0,
        status: 'active',
        color: isDefault ? 'primary' : 'warning',
      };
    });
}

export function createBranchOnDisk(owner, repo, branchName, fromRef = 'main') {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) throw new Error('Repository not found');
  const activeRef = resolveRef(repoPath, fromRef);
  if (!activeRef) throw new Error('Cannot branch from an empty repository');
  runGit(['--git-dir', repoPath, 'branch', branchName, activeRef]);
}
