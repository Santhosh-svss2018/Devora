import { spawn } from 'node:child_process';
import fs from 'node:fs';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from './db.js';
import { getBareRepoPath, sanitizeSegment } from './gitService.js';

export const HAS_CUSTOM_JWT_SECRET = Boolean(process.env.JWT_SECRET || process.env.DEVORA_JWT_SECRET);
export const JWT_SECRET =
  process.env.JWT_SECRET ||
  process.env.DEVORA_JWT_SECRET ||
  'devora-local-dev-secret-change-in-prod';

const router = express.Router();

function pktLine(str) {
  const len = (str.length + 4).toString(16).padStart(4, '0');
  return Buffer.from(len + str, 'utf8');
}

function authenticateGitRequest(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader) return null;

  try {
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      return jwt.verify(token, JWT_SECRET);
    }

    if (authHeader.startsWith('Basic ')) {
      const decoded = Buffer.from(authHeader.slice(6).trim(), 'base64').toString('utf8');
      const sepIdx = decoded.indexOf(':');
      if (sepIdx === -1) return null;
      const userPart = decoded.slice(0, sepIdx);
      const secretPart = decoded.slice(sepIdx + 1);

      // 1) Password slot may contain a JWT directly (used by `dev push`)
      try {
        const verified = jwt.verify(secretPart, JWT_SECRET);
        if (verified) return verified;
      } catch {
        // fallback to username/password check
      }

      // 2) Or standard username/password Basic Auth
      const row = db
        .prepare('SELECT * FROM users WHERE username = ? OR email = ?')
        .get(userPart, userPart);
      if (row && bcrypt.compareSync(secretPart, row.password_hash)) {
        return { id: row.id, username: row.username, email: row.email };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function lookupRepo(owner, repo) {
  const cleanOwner = sanitizeSegment(owner);
  const cleanRepo = sanitizeSegment(repo);
  const row = db
    .prepare(
      `SELECT r.*, u.username AS owner_username
       FROM repositories r
       JOIN users u ON u.id = r.owner_id
       WHERE u.username = ? AND r.name = ?`
    )
    .get(cleanOwner, cleanRepo);
  return { row, cleanOwner, cleanRepo };
}

function requirePushAuth(req, res, owner) {
  const user = authenticateGitRequest(req);
  if (!user) {
    res.set('WWW-Authenticate', 'Basic realm="DEVORA Git"');
    res.status(401).send('Authentication required to push to DEVORA.');
    return null;
  }
  // Allow owner to push to their repo (or any org-like repo name)
  if (user.username.toLowerCase() !== String(owner).toLowerCase()) {
    res.status(403).send(`Forbidden: @${user.username} cannot push to ${owner}'s repository.`);
    return null;
  }
  return user;
}

/**
 * GET /git/:owner/:repo.git/info/refs?service=git-upload-pack|git-receive-pack
 */
router.get('/:owner/:repo/info/refs', (req, res) => {
  const service = req.query.service;
  if (service !== 'git-upload-pack' && service !== 'git-receive-pack') {
    return res.status(400).send('Unsupported Git service');
  }

  const { row, cleanOwner, cleanRepo } = lookupRepo(req.params.owner, req.params.repo);
  if (!row) {
    return res.status(404).send('Repository not found');
  }

  // Require auth for push discovery or private clone/pull
  if (service === 'git-receive-pack') {
    if (!requirePushAuth(req, res, cleanOwner)) return;
  } else if (row.visibility === 'private') {
    const user = authenticateGitRequest(req);
    if (!user) {
      res.set('WWW-Authenticate', 'Basic realm="DEVORA Git"');
      return res.status(401).send('Authentication required for private repository.');
    }
  }

  let repoPath;
  try {
    repoPath = getBareRepoPath(cleanOwner, cleanRepo);
  } catch {
    return res.status(400).send('Invalid repository path');
  }
  if (!fs.existsSync(repoPath)) {
    return res.status(404).send('Bare repository not initialized on disk');
  }

  const gitCmd = service === 'git-upload-pack' ? 'upload-pack' : 'receive-pack';
  res.setHeader('Content-Type', `application/x-${service}-advertisement`);
  res.setHeader('Cache-Control', 'no-cache');

  res.write(pktLine(`# service=${service}\n`));
  res.write('0000');

  const child = spawn('git', [gitCmd, '--stateless-rpc', '--advertise-refs', repoPath], {
    windowsHide: true,
  });

  child.stdout.pipe(res);
  child.stderr.on('data', (chunk) => {
    console.error(`[git ${gitCmd} advertise stderr]`, chunk.toString());
  });
  child.on('error', (err) => {
    console.error('[git advertise error]', err);
    if (!res.headersSent) res.status(500).end();
    else res.end();
  });
});

/**
 * POST /git/:owner/:repo.git/git-upload-pack (clone / fetch / pull)
 * POST /git/:owner/:repo.git/git-receive-pack (push)
 */
function handleServicePost(service) {
  return (req, res) => {
    const { row, cleanOwner, cleanRepo } = lookupRepo(req.params.owner, req.params.repo);
    if (!row) return res.status(404).send('Repository not found');

    if (service === 'git-receive-pack') {
      if (!requirePushAuth(req, res, cleanOwner)) return;
    } else if (row.visibility === 'private') {
      const user = authenticateGitRequest(req);
      if (!user) {
        res.set('WWW-Authenticate', 'Basic realm="DEVORA Git"');
        return res.status(401).send('Authentication required.');
      }
    }

    let repoPath;
    try {
      repoPath = getBareRepoPath(cleanOwner, cleanRepo);
    } catch {
      return res.status(400).send('Invalid repository path');
    }
    if (!fs.existsSync(repoPath)) {
      return res.status(404).send('Bare repository not found');
    }

    const gitCmd = service === 'git-upload-pack' ? 'upload-pack' : 'receive-pack';
    res.setHeader('Content-Type', `application/x-${service}-result`);
    res.setHeader('Cache-Control', 'no-cache');

    const child = spawn('git', [gitCmd, '--stateless-rpc', repoPath], {
      windowsHide: true,
    });

    req.pipe(child.stdin);
    child.stdout.pipe(res);

    child.stderr.on('data', (chunk) => {
      console.error(`[git ${gitCmd} stderr]`, chunk.toString());
    });
    child.on('error', (err) => {
      console.error(`[git ${gitCmd} error]`, err);
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
  };
}

router.post('/:owner/:repo/git-upload-pack', handleServicePost('git-upload-pack'));
router.post('/:owner/:repo/git-receive-pack', handleServicePost('git-receive-pack'));

export default router;
