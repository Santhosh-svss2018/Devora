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

export function branchExists(owner, repo, branchName) {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath) || !branchName) return false;
  try {
    runGit(['--git-dir', repoPath, 'rev-parse', '--verify', `refs/heads/${branchName}^{commit}`], {
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return true;
  } catch {
    return false;
  }
}

function validateRelativeFilePath(filePath) {
  const raw = String(filePath || '').trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!raw) throw new Error('File path is required');
  const segments = raw.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || seg === '.git') {
      throw new Error('Invalid file path');
    }
  }
  return segments.join('/');
}

/**
 * Creates a new branch ref directly on the bare repository after validating ref format.
 */
export function createBranch(owner, repo, newBranch, fromBranch = 'main') {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) throw new Error('Repository not found');

  const cleanNew = String(newBranch || '').trim();
  const cleanFrom = String(fromBranch || 'main').trim();
  if (!cleanNew) throw new Error('Branch name is required');

  try {
    runGit(['check-ref-format', '--branch', cleanNew], { stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    throw new Error(`Invalid branch name "${cleanNew}"`);
  }

  if (!branchExists(owner, repo, cleanFrom)) {
    throw new Error(`Source branch "${cleanFrom}" does not exist`);
  }

  if (branchExists(owner, repo, cleanNew)) {
    throw new Error(`Branch "${cleanNew}" already exists`);
  }

  runGit(['--git-dir', repoPath, 'branch', cleanNew, `refs/heads/${cleanFrom}`]);
  const branches = getBranches(owner, repo, cleanFrom);
  const created = branches.find((b) => b.name === cleanNew) || null;
  return { branch: created, branches };
}

// Kept for backward compatibility
export function createBranchOnDisk(owner, repo, branchName, fromRef = 'main') {
  return createBranch(owner, repo, branchName, fromRef);
}

/**
 * Clones the target branch into a temp dir, creates/updates a file, commits, and pushes back.
 */
export function commitFileEdit(
  owner,
  repo,
  {
    branch = 'main',
    filePath,
    content = '',
    message,
    authorName = owner,
    authorEmail = `${owner}@devora.dev`,
  }
) {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) throw new Error('Repository not found');

  const cleanBranch = String(branch || 'main').trim();
  const safePath = validateRelativeFilePath(filePath);
  const commitMessage = String(message || `Update ${path.basename(safePath)}`).trim();
  if (!commitMessage) throw new Error('Commit message is required');

  if (!branchExists(owner, repo, cleanBranch)) {
    throw new Error(`Branch "${cleanBranch}" does not exist`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'devora-edit-'));
  try {
    runGit(['clone', '--single-branch', '--branch', cleanBranch, repoPath, tmpDir]);

    const resolvedBase = path.resolve(tmpDir);
    const targetPath = path.resolve(tmpDir, safePath);
    if (!targetPath.startsWith(resolvedBase + path.sep)) {
      throw new Error('Invalid file path');
    }

    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, String(content), 'utf8');

    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_NAME: authorName,
      GIT_AUTHOR_EMAIL: authorEmail,
      GIT_COMMITTER_NAME: authorName,
      GIT_COMMITTER_EMAIL: authorEmail,
    };

    runGit(['add', '--', safePath], { cwd: tmpDir, env: gitEnv });

    try {
      runGit(['diff', '--cached', '--quiet'], { cwd: tmpDir, env: gitEnv });
      throw new Error('No changes to commit (file content is unchanged)');
    } catch (err) {
      if (err.message.includes('No changes to commit')) throw err;
      // Non-zero exit from `git diff --cached --quiet` means there ARE staged changes
    }

    runGit(['commit', '-m', commitMessage], { cwd: tmpDir, env: gitEnv });
    const fullHash = runGit(['rev-parse', 'HEAD'], { cwd: tmpDir }).trim();
    const commitHash = runGit(['rev-parse', '--short', 'HEAD'], { cwd: tmpDir }).trim();

    runGit(['push', 'origin', `HEAD:refs/heads/${cleanBranch}`], { cwd: tmpDir, env: gitEnv });

    const text = String(content);
    return {
      commitHash,
      fullHash,
      branch: cleanBranch,
      path: safePath,
      name: path.basename(safePath),
      message: commitMessage,
      author: authorName,
      lines: text.split(/\r?\n/).length,
      size: formatBytes(Buffer.byteLength(text, 'utf8')),
      language: guessLanguage(safePath),
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Parses `git diff` output into structured files & hunks for UI rendering.
 */
function parseUnifiedDiff(rawDiff) {
  const files = [];
  const sections = rawDiff.split(/^diff --git /m).slice(1);

  for (const section of sections) {
    const lines = section.split(/\r?\n/);
    const headerMatch = lines[0]?.match(/^a\/(.+?)\s+b\/(.+)$/);
    const filePath = headerMatch ? headerMatch[2] : 'unknown';

    let status = 'modified';
    let additions = 0;
    let deletions = 0;
    const hunks = [];
    let currentHunk = null;
    let oldLine = 1;
    let newLine = 1;

    for (const line of lines.slice(1)) {
      if (line.startsWith('new file mode')) {
        status = 'added';
      } else if (line.startsWith('deleted file mode')) {
        status = 'deleted';
      } else if (line.startsWith('@@ ')) {
        const m = line.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
        if (m) {
          oldLine = Number(m[1]);
          newLine = Number(m[2]);
        }
        currentHunk = { header: line, lines: [] };
        hunks.push(currentHunk);
      } else if (currentHunk) {
        if (line.startsWith('+')) {
          additions += 1;
          currentHunk.lines.push({ type: 'add', oldLine: null, newLine: newLine++, text: line.slice(1) });
        } else if (line.startsWith('-')) {
          deletions += 1;
          currentHunk.lines.push({ type: 'del', oldLine: oldLine++, newLine: null, text: line.slice(1) });
        } else if (line.startsWith(' ')) {
          currentHunk.lines.push({ type: 'ctx', oldLine: oldLine++, newLine: newLine++, text: line.slice(1) });
        }
      }
    }

    files.push({ path: filePath, status, additions, deletions, hunks });
  }

  return files;
}

/**
 * Computes changed files, unified diff hunks, and commits between baseBranch and headBranch.
 */
export function getBranchDiff(owner, repo, baseBranch, headBranch) {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) throw new Error('Repository not found');
  if (!branchExists(owner, repo, baseBranch)) {
    throw new Error(`Base branch "${baseBranch}" does not exist`);
  }
  if (!branchExists(owner, repo, headBranch)) {
    throw new Error(`Head branch "${headBranch}" does not exist`);
  }

  const rawDiff = runGit(['--git-dir', repoPath, 'diff', '--unified=3', `${baseBranch}...${headBranch}`]);
  const files = parseUnifiedDiff(rawDiff);

  let commits = [];
  try {
    const rawLog = runGit([
      '--git-dir',
      repoPath,
      'log',
      `${baseBranch}..${headBranch}`,
      '--format=%H\x1f%h\x1f%an\x1f%ae\x1f%ar\x1f%s',
    ]);
    commits = rawLog
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const [fullHash, hash, author, email, timestamp, message] = line.split('\x1f');
        return { fullHash, hash, author, email, timestamp, message };
      });
  } catch {
    commits = [];
  }

  const stats = files.reduce(
    (acc, f) => ({
      filesChanged: acc.filesChanged + 1,
      additions: acc.additions + f.additions,
      deletions: acc.deletions + f.deletions,
    }),
    { filesChanged: 0, additions: 0, deletions: 0 }
  );

  return { baseBranch, headBranch, files, commits, rawDiff, stats };
}

/**
 * Clones the bare repo into a temp dir, merges headBranch into baseBranch with --no-ff,
 * and pushes back. Aborts cleanly on conflict.
 */
export function mergeBranches(
  owner,
  repo,
  {
    baseBranch,
    headBranch,
    message,
    authorName = owner,
    authorEmail = `${owner}@devora.dev`,
  }
) {
  const repoPath = getBareRepoPath(owner, repo);
  if (!fs.existsSync(repoPath)) throw new Error('Repository not found');
  if (!branchExists(owner, repo, baseBranch)) {
    throw new Error(`Base branch "${baseBranch}" does not exist`);
  }
  if (!branchExists(owner, repo, headBranch)) {
    throw new Error(`Head branch "${headBranch}" does not exist`);
  }

  const mergeMsg = String(message || `Merge branch '${headBranch}' into ${baseBranch}`).trim();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'devora-merge-'));

  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: authorName,
    GIT_AUTHOR_EMAIL: authorEmail,
    GIT_COMMITTER_NAME: authorName,
    GIT_COMMITTER_EMAIL: authorEmail,
  };

  try {
    runGit(['clone', repoPath, tmpDir], { env: gitEnv });
    runGit(['checkout', baseBranch], { cwd: tmpDir, env: gitEnv });

    try {
      runGit(['merge', '--no-ff', `origin/${headBranch}`, '-m', mergeMsg], {
        cwd: tmpDir,
        env: gitEnv,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      const output = `${err.stdout || ''}\n${err.stderr || ''}\n${err.message || ''}`;
      try {
        runGit(['merge', '--abort'], { cwd: tmpDir, stdio: ['ignore', 'pipe', 'ignore'] });
      } catch {
        // ignore if merge wasn't in progress
      }
      if (/conflict|automatic merge failed/i.test(output)) {
        return {
          merged: false,
          conflict: true,
          message: 'Merge conflict detected. Resolve locally using the dev CLI.',
        };
      }
      throw err;
    }

    const fullCommitHash = runGit(['rev-parse', 'HEAD'], { cwd: tmpDir }).trim();
    const commitHash = runGit(['rev-parse', '--short', 'HEAD'], { cwd: tmpDir }).trim();

    runGit(['push', 'origin', `HEAD:refs/heads/${baseBranch}`], { cwd: tmpDir, env: gitEnv });

    return {
      merged: true,
      conflict: false,
      commitHash,
      fullCommitHash,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
