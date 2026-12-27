#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import axios from 'axios';
import { Command } from 'commander';

const RC_PATH = path.join(os.homedir(), '.devorarc');
const DEFAULT_URL =
  process.env.DEVORA_URL ||
  process.env.DEVORA_SERVER ||
  'https://devora-production-29e8f9b6.up.railway.app';

function normalizeUrl(url) {
  return String(url || DEFAULT_URL).trim().replace(/\/+$/, '');
}

function getApiUrl(cfg) {
  return normalizeUrl(cfg?.apiUrl || cfg?.server || DEFAULT_URL);
}

function resolveCloneUrl(input, apiUrl) {
  const value = String(input || '').trim();
  if (/^https?:\/\//i.test(value) || value.startsWith('git@') || value.startsWith('ssh://')) {
    return value;
  }
  if (value.startsWith('/git/')) {
    return `${apiUrl}${value}`;
  }
  const clean = value.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  return `${apiUrl}/git/${clean}.git`;
}

function readConfig() {
  try {
    if (!fs.existsSync(RC_PATH)) return null;
    return JSON.parse(fs.readFileSync(RC_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function writeConfig(data) {
  fs.writeFileSync(RC_PATH, JSON.stringify(data, null, 2), { mode: 0o600 });
}

function requireConfig() {
  const cfg = readConfig();
  if (!cfg || !cfg.token) {
    console.error('DEVORA: Not logged in. Run `dev login` first.');
    process.exit(1);
  }
  return cfg;
}

function runGitCapture(args) {
  return execFileSync('git', args, { encoding: 'utf8', windowsHide: true }).trim();
}

function runGitInherit(args) {
  const res = spawnSync('git', args, { stdio: 'inherit', windowsHide: true });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

function authHeaderArgs(cfg) {
  if (!cfg || !cfg.token) return [];
  const basic = Buffer.from(`${cfg.username}:${cfg.token}`, 'utf8').toString('base64');
  return ['-c', `http.extraheader=Authorization: Basic ${basic}`];
}

const program = new Command();

program
  .name('dev')
  .description(`DEVORA CLI — Code. Collaborate. Create. (default server: ${DEFAULT_URL})`)
  .version('1.0.0');

// 1. dev login
program
  .command('login')
  .description('Authenticate with your DEVORA server and save token to ~/.devorarc')
  .option('--url <serverUrl>', 'DEVORA API server URL', DEFAULT_URL)
  .option('-s, --server <url>', 'Alias for --url')
  .option('-u, --username <username>', 'Username or email')
  .option('-p, --password <password>', 'Password')
  .action(async (opts) => {
    const apiUrl = normalizeUrl(opts.server || opts.url || DEFAULT_URL);
    let username = opts.username;
    let password = opts.password;

    if (!username || !password) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      try {
        if (!username) username = (await rl.question('DEVORA username or email: ')).trim();
        if (!password) password = await rl.question('DEVORA password: ');
      } finally {
        rl.close();
      }
    }

    try {
      const { data } = await axios.post(`${apiUrl}/api/auth/login`, { username, password });
      writeConfig({
        apiUrl,
        username: data.user.username,
        email: data.user.email,
        token: data.token,
      });
      console.log(`✓ Logged in to ${apiUrl} as @${data.user.username}`);
      console.log(`  Credentials saved to ${RC_PATH}`);
    } catch (err) {
      const msg = err.response?.data?.error || err.message;
      console.error(`✗ Login failed: ${msg}`);
      process.exit(1);
    }
  });

// 2. dev init
program
  .command('init')
  .description('Initialize a new DEVORA repository in the current directory')
  .action(() => {
    runGitCapture(['init', '-b', 'main']);
    console.log('✓ Initialized empty DEVORA repository on branch `main`.');
    console.log('  Next: run `dev create <name>` to link a remote repository.');
  });

// 3. dev create <name>
program
  .command('create <name>')
  .description('Create a remote repository on DEVORA and wire origin')
  .option('--private', 'Create a private repository', false)
  .option('-d, --desc <description>', 'Repository description', '')
  .option('--readme', 'Initialize remote with a README.md', false)
  .action(async (name, opts) => {
    const cfg = requireConfig();
    const apiUrl = getApiUrl(cfg);

    try {
      const { data } = await axios.post(
        `${apiUrl}/api/repos`,
        {
          name,
          description: opts.desc,
          visibility: opts.private ? 'private' : 'public',
          initReadme: opts.readme,
        },
        { headers: { Authorization: `Bearer ${cfg.token}` } }
      );

      const repo = data.repo;
      const remoteUrl = repo.cloneUrl || `${apiUrl}/git/${repo.owner}/${repo.name}.git`;

      // Configure origin if inside a local repo
      let isRepo = false;
      try {
        runGitCapture(['rev-parse', '--is-inside-work-tree']);
        isRepo = true;
      } catch {
        isRepo = false;
      }

      if (isRepo) {
        try {
          execFileSync('git', ['remote', 'get-url', 'origin'], {
            stdio: ['ignore', 'pipe', 'ignore'],
            windowsHide: true,
          });
          runGitCapture(['remote', 'set-url', 'origin', remoteUrl]);
        } catch {
          runGitCapture(['remote', 'add', 'origin', remoteUrl]);
        }
        console.log(`✓ Created ${repo.owner}/${repo.name} (${repo.visibility})`);
        console.log(`  Remote origin set to ${remoteUrl}`);
      } else {
        console.log(`✓ Created ${repo.owner}/${repo.name} (${repo.visibility})`);
        console.log(`  Clone URL: ${remoteUrl}`);
      }
    } catch (err) {
      const msg = err.response?.data?.error || err.message;
      console.error(`✗ Could not create repository: ${msg}`);
      process.exit(1);
    }
  });

// 4. dev status
program
  .command('status')
  .description('Show working tree status')
  .action(() => {
    console.log('DEVORA repository status:');
    runGitInherit(['status']);
  });

// 5. dev commit -m "<msg>"
program
  .command('commit')
  .description('Stage all changes and commit them to the current branch')
  .requiredOption('-m, --message <message>', 'Commit message')
  .action((opts) => {
    runGitInherit(['add', '.']);
    runGitInherit(['commit', '-m', opts.message]);
    console.log('✓ Snapshot recorded locally. Run `dev push` to sync with DEVORA.');
  });

// 6. dev push [branch]
program
  .command('push [branch]')
  .description('Push commits to the DEVORA server using your saved token')
  .action((branch) => {
    const cfg = requireConfig();
    const apiUrl = getApiUrl(cfg);
    let targetBranch = branch;
    if (!targetBranch) {
      try {
        targetBranch = runGitCapture(['branch', '--show-current']) || 'main';
      } catch {
        targetBranch = 'main';
      }
    }

    console.log(`DEVORA: Pushing \`${targetBranch}\` as @${cfg.username} (${apiUrl})...`);
    runGitInherit([...authHeaderArgs(cfg), 'push', '-u', 'origin', targetBranch]);
    console.log(`✓ Successfully pushed \`${targetBranch}\` to DEVORA.`);
  });

// 7. dev pull [branch]
program
  .command('pull [branch]')
  .description('Pull latest commits from DEVORA')
  .action((branch) => {
    const cfg = readConfig();
    const apiUrl = getApiUrl(cfg);
    let targetBranch = branch;
    if (!targetBranch) {
      try {
        targetBranch = runGitCapture(['branch', '--show-current']) || 'main';
      } catch {
        targetBranch = 'main';
      }
    }

    console.log(`DEVORA: Pulling \`${targetBranch}\` from origin (${apiUrl})...`);
    runGitInherit([...authHeaderArgs(cfg), 'pull', 'origin', targetBranch]);
    console.log(`✓ Up to date with origin/${targetBranch}.`);
  });

// 8. dev clone <url>
program
  .command('clone <url>')
  .description('Clone a repository from DEVORA (accepts full URL or owner/repo)')
  .action((url) => {
    const cfg = readConfig();
    const apiUrl = getApiUrl(cfg);
    const targetUrl = resolveCloneUrl(url, apiUrl);
    console.log(`DEVORA: Cloning ${targetUrl}...`);
    runGitInherit([...authHeaderArgs(cfg), 'clone', targetUrl]);
  });

// 9. dev checkout <branch>
program
  .command('checkout <branch>')
  .description('Switch branches or create a new branch with -b')
  .option('-b, --create', 'Create and switch to a new branch', false)
  .action((branch, opts) => {
    if (opts.create) {
      runGitInherit(['checkout', '-b', branch]);
      console.log(`✓ Created and switched to branch \`${branch}\`.`);
    } else {
      runGitInherit(['checkout', branch]);
      console.log(`✓ Switched to branch \`${branch}\`.`);
    }
  });

program.parse(process.argv);
