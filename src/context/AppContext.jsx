import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { API_URL, apiUrl, gitCloneUrl } from '../api';
import {
  CURRENT_USER,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORGS,
  INITIAL_REPOS,
  INITIAL_SSH_KEYS,
  INITIAL_TOKENS,
  RECENT_ACTIVITY,
  USERS,
} from '../data/mockData';

const AppContext = createContext(null);

function normalizeLiveRepo(repo) {
  const cloneUrl = repo.cloneUrl || gitCloneUrl(repo.owner, repo.name);
  return {
    ...repo,
    cloneUrl,
    isLive: true,
    files: repo.files || [],
    readmeTitle: repo.readmeTitle || repo.name,
    readmeDesc: repo.readmeDesc || repo.description || 'Live bare Git repository on DEVORA.',
    readmeCmd: repo.readmeCmd || `dev clone ${cloneUrl}`,
    branches: repo.branches?.length
      ? repo.branches
      : [
          {
            name: repo.defaultBranch || 'main',
            isDefault: true,
            protected: false,
            lastCommitHash: '',
            lastCommitMsg: 'No commits yet',
            author: repo.owner,
            updated: 'just now',
            ahead: 0,
            behind: 0,
            status: 'active',
            color: 'primary',
          },
        ],
    commits: repo.commits || [],
    issues: repo.issues || [],
    pullRequests: repo.pullRequests || [],
    contributors: repo.contributors?.length ? repo.contributors : [repo.owner],
    topics: repo.topics || ['devora', 'dev-cli'],
    protection: repo.protection || {
      requireReviews: false,
      requireStatusChecks: false,
      requireSignedCommits: false,
      blockForcePushes: false,
    },
    webhooks: repo.webhooks || [],
  };
}

/**
 * Global application store wired to the live DEVORA Express API
 * (via VITE_API_URL in production or Vite proxy in local dev),
 * with graceful fallback to mock data when the server is unreachable.
 */
export function AppProvider({ children }) {
  const [repos, setRepos] = useState(INITIAL_REPOS);
  const [orgs, setOrgs] = useState(INITIAL_ORGS);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [sshKeys, setSshKeys] = useState(INITIAL_SSH_KEYS);
  const [tokens, setTokens] = useState(INITIAL_TOKENS);
  const [activity, setActivity] = useState(RECENT_ACTIVITY);
  const [users, setUsers] = useState(USERS);
  const [toast, setToast] = useState(null);
  const [apiOnline, setApiOnline] = useState(false);

  const [authToken, setAuthToken] = useState(() => {
    try {
      return localStorage.getItem('devora_token') || '';
    } catch {
      return '';
    }
  });
  const [authUser, setAuthUser] = useState(() => {
    try {
      const raw = localStorage.getItem('devora_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const showToast = useCallback((message, tone = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3400);
  }, []);

  const authHeaders = useCallback(
    () => (authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    [authToken]
  );

  // Build active user object so Avatar & Profile always work cleanly
  const currentUser = useMemo(() => {
    if (authUser?.username) {
      const existing = users[authUser.username];
      if (existing) return { ...existing, email: authUser.email || existing.email };
      return {
        username: authUser.username,
        name: authUser.username,
        initials: authUser.username.slice(0, 2).toUpperCase(),
        role: 'Developer',
        email: authUser.email || `${authUser.username}@devora.dev`,
        location: 'Remote',
        website: '',
        bio: authUser.bio || 'Building software on DEVORA.',
        followers: 0,
        following: 0,
        publicRepos: 0,
        avatarBg: 'from-[#2F81F7] to-[#3FB950]',
        joined: 'DEVORA Member',
        orgs: ['devora-core'],
      };
    }
    return users[CURRENT_USER];
  }, [authUser, users]);

  // Sync live repos from backend on startup & after mutations
  const refreshRepos = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/repos'), { headers: authHeaders() });
      if (!res.ok) return false;
      const data = await res.json();
      setApiOnline(true);
      const liveRepos = (data.repos || []).map(normalizeLiveRepo);
      const liveKeys = new Set(liveRepos.map((r) => `${r.owner}/${r.name}`.toLowerCase()));
      const merged = [
        ...liveRepos,
        ...INITIAL_REPOS.filter((m) => !liveKeys.has(`${m.owner}/${m.name}`.toLowerCase())),
      ];
      setRepos(merged);
      return true;
    } catch {
      setApiOnline(false);
      return false;
    }
  }, [authHeaders]);

  useEffect(() => {
    refreshRepos();
  }, [refreshRepos]);

  // Register new user against backend
  const register = async ({ username, email, password }) => {
    try {
      const res = await fetch(apiUrl('/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Registration failed' };
      }
      setAuthToken(data.token);
      setAuthUser(data.user);
      localStorage.setItem('devora_token', data.token);
      localStorage.setItem('devora_user', JSON.stringify(data.user));
      setUsers((prev) => ({
        ...prev,
        [data.user.username]: prev[data.user.username] || {
          username: data.user.username,
          name: data.user.username,
          initials: data.user.username.slice(0, 2).toUpperCase(),
          role: 'Developer',
          email: data.user.email,
          location: 'Remote',
          bio: data.user.bio || 'Building on DEVORA.',
          followers: 0,
          following: 0,
          publicRepos: 0,
          avatarBg: 'from-[#2F81F7] to-[#3FB950]',
          joined: 'Joined today',
          orgs: ['devora-core'],
        },
      }));
      setApiOnline(true);
      showToast(`Welcome to DEVORA, @${data.user.username}!`);
      await refreshRepos();
      return { ok: true, user: data.user };
    } catch {
      return { ok: false, error: `Backend API unreachable${API_URL ? ` at ${API_URL}` : ''}` };
    }
  };

  // Login against backend
  const login = async ({ username, password }) => {
    try {
      const res = await fetch(apiUrl('/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Invalid credentials' };
      }
      setAuthToken(data.token);
      setAuthUser(data.user);
      localStorage.setItem('devora_token', data.token);
      localStorage.setItem('devora_user', JSON.stringify(data.user));
      setApiOnline(true);
      showToast(`Signed in as @${data.user.username}`);
      await refreshRepos();
      return { ok: true, user: data.user };
    } catch {
      return { ok: false, error: `Backend API unreachable${API_URL ? ` at ${API_URL}` : ''}` };
    }
  };

  const logout = () => {
    setAuthToken('');
    setAuthUser(null);
    try {
      localStorage.removeItem('devora_token');
      localStorage.removeItem('devora_user');
    } catch {
      // ignore
    }
    showToast('Signed out', 'warning');
  };

  // Live Git inspection helpers
  const fetchRepoTree = useCallback(async (owner, repo, ref = 'main') => {
    try {
      const res = await fetch(
        apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/tree?ref=${encodeURIComponent(ref)}`)
      );
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  const fetchRepoBlob = useCallback(async (owner, repo, filePath, ref = 'main') => {
    try {
      const res = await fetch(
        apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/blob?path=${encodeURIComponent(filePath)}&ref=${encodeURIComponent(ref)}`)
      );
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  const fetchRepoCommits = useCallback(async (owner, repo, ref = 'main') => {
    try {
      const res = await fetch(
        apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?ref=${encodeURIComponent(ref)}`)
      );
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  const fetchRepoBranches = useCallback(async (owner, repo) => {
    try {
      const res = await fetch(
        apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`)
      );
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  const getRepo = (owner, name) =>
    repos.find(
      (r) =>
        r.owner.toLowerCase() === String(owner).toLowerCase() &&
        r.name.toLowerCase() === String(name).toLowerCase()
    );

  // Create repository (calls live POST /api/repos when authenticated & online)
  const createRepo = async ({ owner, name, description, visibility, initReadme, gitignore, license }) => {
    const cleanName = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (apiOnline && authToken) {
      try {
        const res = await fetch(apiUrl('/repos'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({
            name: cleanName,
            description,
            visibility,
            initReadme,
            defaultBranch: 'main',
          }),
        });
        const data = await res.json();
        if (res.ok && data.repo) {
          const liveRepo = normalizeLiveRepo(data.repo);
          setRepos((prev) => [liveRepo, ...prev.filter((r) => r.id !== liveRepo.id)]);
          setActivity((prev) => [
            {
              id: `act-${Date.now()}`,
              user: liveRepo.owner,
              action: 'created repository',
              target: `${liveRepo.owner}/${liveRepo.name}`,
              repo: `${liveRepo.owner}/${liveRepo.name}`,
              link: `/${liveRepo.owner}/${liveRepo.name}`,
              time: 'just now',
              tone: 'success',
            },
            ...prev,
          ]);
          showToast(`Created live repository ${liveRepo.owner}/${liveRepo.name}`);
          return liveRepo;
        }
        showToast(data.error || 'Could not create repository on server', 'danger');
        return null;
      } catch {
        // fall through to local creation if server dropped
      }
    }

    // Fallback: create locally in mock state
    const langMap = {
      Rust: { language: 'Rust', languageColor: '#DEA584' },
      Node: { language: 'TypeScript', languageColor: '#3178C6' },
      Python: { language: 'Python', languageColor: '#3572A5' },
      Go: { language: 'Go', languageColor: '#00ADD8' },
      None: { language: 'Markdown', languageColor: '#8B949E' },
    };
    const langInfo = langMap[gitignore] || langMap.Rust;

    const files = [];
    if (initReadme) {
      files.push({
        name: 'README.md',
        path: 'README.md',
        type: 'file',
        language: 'markdown',
        lines: 8,
        size: '0.3 KB',
        lastCommit: 'chore: initial commit',
        author: currentUser.username,
        hash: Math.random().toString(16).slice(2, 9),
        updated: 'just now',
        content: `# ${cleanName}\n\n${description || 'A new DEVORA repository.'}\n\n\`\`\`bash\ndev clone ${gitCloneUrl(owner, cleanName)}\n\`\`\``,
      });
    }

    const newRepo = {
      id: `repo-${Date.now()}`,
      owner,
      name: cleanName || 'new-repo',
      description: description || 'Cloud-hosted repository on DEVORA.',
      visibility,
      ...langInfo,
      stars: 0,
      forks: 0,
      watchers: 1,
      starred: false,
      watching: true,
      defaultBranch: 'main',
      tagsCount: 0,
      license: license || 'MIT',
      release: 'v0.1.0',
      updated: 'just now',
      totalCommits: files.length > 0 ? 1 : 0,
      pinned: false,
      contributors: [currentUser.username],
      topics: [],
      files,
      readmeTitle: cleanName || 'new-repo',
      readmeDesc: description || 'Initialized locally (sign in to persist to bare Git server).',
      readmeCmd: `dev clone ${gitCloneUrl(owner, cleanName || 'new-repo')}`,
      branches: [
        {
          name: 'main',
          isDefault: true,
          protected: false,
          lastCommitHash: 'a1b2c3d',
          lastCommitMsg: 'chore: initial commit',
          author: currentUser.username,
          updated: 'just now',
          ahead: 0,
          behind: 0,
          status: 'active',
          color: 'primary',
        },
      ],
      commits: [],
      pullRequests: [],
      issues: [],
      protection: {
        requireReviews: false,
        requireStatusChecks: false,
        requireSignedCommits: false,
        blockForcePushes: false,
      },
      webhooks: [],
    };

    setRepos((prev) => [newRepo, ...prev]);
    showToast(
      apiOnline
        ? `Created locally (sign in on /auth to create bare Git repo)`
        : `Created ${owner}/${newRepo.name} in local mode`,
      'warning'
    );
    return newRepo;
  };

  const toggleRepoAction = (owner, name, field) => {
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        if (field === 'star') {
          const next = !r.starred;
          return { ...r, starred: next, stars: r.stars + (next ? 1 : -1) };
        }
        if (field === 'watch') {
          const next = !r.watching;
          return { ...r, watching: next, watchers: r.watchers + (next ? 1 : -1) };
        }
        if (field === 'fork') {
          showToast(`Forked ${owner}/${name} to ${currentUser.username}/${name}`);
          return { ...r, forks: r.forks + 1 };
        }
        return r;
      })
    );
  };

  const updateRepoSettings = async (owner, name, patch) => {
    const target = getRepo(owner, name);
    if (target?.isLive) {
      if (!authToken) {
        showToast('Sign in to update repository settings', 'warning');
        return { ok: false, error: 'Authentication required' };
      }
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`),
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify(patch),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Could not update settings', 'danger');
          return { ok: false, error: data.error || 'Update failed' };
        }
        const liveRepo = normalizeLiveRepo(data.repo);
        setRepos((prev) =>
          prev.map((r) => (r.owner === owner && r.name === name ? { ...r, ...liveRepo, ...patch } : r))
        );
        showToast('Repository settings saved');
        return { ok: true, repo: liveRepo };
      } catch {
        return { ok: false, error: 'Network error while updating settings' };
      }
    }

    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          ...patch,
          protection: patch.protection ? { ...r.protection, ...patch.protection } : r.protection,
        };
      })
    );
    showToast('Repository settings saved');
    return { ok: true };
  };

  const fetchCollaborators = useCallback(
    async (owner, name) => {
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/collaborators`),
          { headers: authHeaders() }
        );
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Failed to load collaborators' };
        return { ok: true, owner: data.owner, collaborators: data.collaborators || [] };
      } catch {
        return { ok: false, error: 'Network error loading collaborators' };
      }
    },
    [authHeaders]
  );

  const addCollaborator = useCallback(
    async (owner, name, username, role = 'read') => {
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/collaborators`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify({ username, role }),
          }
        );
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not add collaborator' };
        showToast(`Added @${username} (${role})`);
        return { ok: true, collaborators: data.collaborators || [] };
      } catch {
        return { ok: false, error: 'Network error adding collaborator' };
      }
    },
    [authHeaders, showToast]
  );

  const removeCollaborator = useCallback(
    async (owner, name, username) => {
      try {
        const res = await fetch(
          apiUrl(
            `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/collaborators/${encodeURIComponent(username)}`
          ),
          {
            method: 'DELETE',
            headers: authHeaders(),
          }
        );
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not remove collaborator' };
        showToast(`Removed @${username}`, 'warning');
        return { ok: true, collaborators: data.collaborators || [] };
      } catch {
        return { ok: false, error: 'Network error removing collaborator' };
      }
    },
    [authHeaders, showToast]
  );

  const fetchRepoIssues = useCallback(
    async (owner, name) => {
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/issues`),
          { headers: authHeaders() }
        );
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    },
    [authHeaders]
  );

  const fetchIssueComments = useCallback(
    async (owner, name, issueNumber) => {
      try {
        const res = await fetch(
          apiUrl(
            `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/issues/${encodeURIComponent(issueNumber)}/comments`
          ),
          { headers: authHeaders() }
        );
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    },
    [authHeaders]
  );

  const deleteRepo = async (owner, name) => {
    const target = getRepo(owner, name);
    if (target?.isLive && authToken) {
      try {
        await fetch(apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`), {
          method: 'DELETE',
          headers: authHeaders(),
        });
      } catch {
        // ignore network error
      }
    }
    setRepos((prev) => prev.filter((r) => !(r.owner === owner && r.name === name)));
    showToast(`Deleted repository ${owner}/${name}`, 'danger');
  };

  const addWebhook = (owner, name, url, events) => {
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          webhooks: [
            ...r.webhooks,
            { id: `wh-${Date.now()}`, url, events, status: 'Active', lastDelivery: 'never' },
          ],
        };
      })
    );
    showToast('Webhook added');
  };

  const refreshRepo = useCallback(
    async (owner, name) => {
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`),
          { headers: authHeaders() }
        );
        if (!res.ok) return null;
        const data = await res.json();
        if (!data.repo) return null;
        const liveRepo = normalizeLiveRepo(data.repo);
        setRepos((prev) => {
          const exists = prev.some(
            (r) =>
              r.owner.toLowerCase() === liveRepo.owner.toLowerCase() &&
              r.name.toLowerCase() === liveRepo.name.toLowerCase()
          );
          if (!exists) return [liveRepo, ...prev];
          return prev.map((r) =>
            r.owner.toLowerCase() === liveRepo.owner.toLowerCase() &&
            r.name.toLowerCase() === liveRepo.name.toLowerCase()
              ? liveRepo
              : r
          );
        });
        return liveRepo;
      } catch {
        return null;
      }
    },
    [authHeaders]
  );

  const fetchRepoPulls = useCallback(
    async (owner, repo) => {
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`),
          { headers: authHeaders() }
        );
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    },
    [authHeaders]
  );

  const fetchPullDiff = useCallback(
    async (owner, repo, number) => {
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(number)}/diff`),
          { headers: authHeaders() }
        );
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not load diff' };
        return { ok: true, ...data };
      } catch {
        return { ok: false, error: 'Failed to load diff from server' };
      }
    },
    [authHeaders]
  );

  const commitFile = useCallback(
    async (owner, name, { branch, path: filePath, content, message }) => {
      const target = getRepo(owner, name);
      if (target?.isLive) {
        if (!authToken) {
          return { ok: false, error: 'Please sign in first to commit changes.' };
        }
        try {
          const res = await fetch(
            apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/files`),
            {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', ...authHeaders() },
              body: JSON.stringify({ branch, path: filePath, content, message }),
            }
          );
          const data = await res.json();
          if (!res.ok) {
            return { ok: false, error: data.error || 'Commit failed' };
          }
          await refreshRepo(owner, name);
          showToast(`Committed ${filePath} (${data.commit.commitHash})`);
          return { ok: true, commit: data.commit };
        } catch {
          return { ok: false, error: 'Network error while committing file' };
        }
      }

      // Local mock fallback
      showToast(`Saved ${filePath} locally (sign in for bare Git commit)`, 'warning');
      return {
        ok: true,
        commit: {
          commitHash: Math.random().toString(16).slice(2, 9),
          path: filePath,
          branch,
          message,
        },
      };
    },
    [authToken, authHeaders, refreshRepo, showToast, repos]
  );

  const createBranch = async (owner, name, branchName, fromBranch) => {
    const clean = String(branchName || '').trim();
    if (!clean) return { ok: false, error: 'Branch name is required' };
    const target = getRepo(owner, name);
    const source = fromBranch || target?.defaultBranch || 'main';
    if (target?.isLive) {
      if (!authToken) {
        return { ok: false, error: 'Please sign in first to create branches.' };
      }
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/branches`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify({ name: clean, fromBranch: source }),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Could not create branch' };
        }
        setRepos((prev) =>
          prev.map((r) => (r.owner === owner && r.name === name ? { ...r, branches: data.branches } : r))
        );
        showToast(`Created branch ${clean} from ${source}`);
        return { ok: true, branch: data.branch, branches: data.branches };
      } catch {
        return { ok: false, error: 'Network error while creating branch' };
      }
    }

    const sanitized = clean.replace(/\s+/g, '-');
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        if (r.branches.some((b) => b.name === sanitized)) return r;
        return {
          ...r,
          branches: [
            ...r.branches,
            {
              name: sanitized,
              isDefault: false,
              protected: false,
              lastCommitHash: r.branches[0]?.lastCommitHash || '8f3a21c',
              lastCommitMsg: `branch created from ${source}`,
              author: currentUser.username,
              updated: 'just now',
              ahead: 0,
              behind: 0,
              status: 'active',
              color: 'warning',
            },
          ],
        };
      })
    );
    showToast(`Created branch ${sanitized}`);
    return { ok: true, branch: { name: sanitized } };
  };

  const deleteBranch = (owner, name, branchName) => {
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          branches: r.branches.filter((b) => b.name !== branchName || b.isDefault),
        };
      })
    );
    showToast(`Deleted branch ${branchName}`, 'warning');
  };

  const createIssue = async (owner, name, { title, description, priority, milestone, labels }) => {
    const target = getRepo(owner, name);
    const labelList = Array.isArray(labels) && labels.length ? labels : [priority || 'Medium'];

    if (target?.isLive) {
      if (!authToken) {
        return { ok: false, error: 'Please sign in first to create issues.' };
      }
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/issues`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify({ title, body: description, priority, labels: labelList }),
          }
        );
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not create issue' };
        const created = data.issue;
        setRepos((prev) =>
          prev.map((r) =>
            r.owner === owner && r.name === name
              ? { ...r, issues: [created, ...r.issues.filter((i) => (i.number || i.id) !== (created.number || created.id))] }
              : r
          )
        );
        showToast(`Opened issue #${created.number || created.id}`);
        return { ok: true, issue: created };
      } catch {
        return { ok: false, error: 'Network error while creating issue' };
      }
    }

    let createdIssue = null;
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        const maxId = r.issues.reduce((m, i) => Math.max(m, i.id), 94);
        const nextId = maxId + 1;
        createdIssue = {
          id: nextId,
          number: nextId,
          title,
          body: description,
          description,
          status: 'open',
          author: currentUser.username,
          assignee: currentUser.username,
          priority: priority || 'Medium',
          labels: labelList,
          commentCount: 0,
          milestone: milestone || 'v2.5',
          openedAt: 'just now',
          timeline: [
            { id: `ti-${Date.now()}`, author: currentUser.username, time: 'just now', text: 'opened this issue' },
          ],
        };
        return { ...r, issues: [createdIssue, ...r.issues] };
      })
    );
    showToast(`Opened issue #${createdIssue?.id}`);
    return { ok: true, issue: createdIssue };
  };

  const addIssueComment = async (owner, name, issueId, comment) => {
    const target = getRepo(owner, name);
    if (target?.isLive) {
      if (!authToken) {
        return { ok: false, error: 'Please sign in first to comment.' };
      }
      try {
        const res = await fetch(
          apiUrl(
            `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/issues/${encodeURIComponent(issueId)}/comments`
          ),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify({ body: comment }),
          }
        );
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not post comment' };
        showToast('Comment posted');
        return { ok: true, comment: data.comment };
      } catch {
        return { ok: false, error: 'Network error posting comment' };
      }
    }

    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          issues: r.issues.map((issue) => {
            if ((issue.number || issue.id) !== issueId) return issue;
            return {
              ...issue,
              commentCount: (issue.commentCount || 0) + 1,
              timeline: [
                ...issue.timeline,
                { id: `ic-${Date.now()}`, author: currentUser.username, time: 'just now', comment },
              ],
            };
          }),
        };
      })
    );
    showToast('Comment posted');
    return { ok: true, comment: { id: `ic-${Date.now()}`, author: currentUser.username, body: comment, created_at: 'just now' } };
  };

  const toggleIssueStatus = async (owner, name, issueId, currentStatus) => {
    const target = getRepo(owner, name);
    const nextStatus = currentStatus === 'open' ? 'closed' : 'open';
    if (target?.isLive) {
      if (!authToken) {
        return { ok: false, error: 'Please sign in first to update issues.' };
      }
      try {
        const res = await fetch(
          apiUrl(
            `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/issues/${encodeURIComponent(issueId)}`
          ),
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify({ status: nextStatus }),
          }
        );
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Could not update issue' };
        setRepos((prev) =>
          prev.map((r) =>
            r.owner === owner && r.name === name
              ? {
                  ...r,
                  issues: r.issues.map((i) =>
                    (i.number || i.id) === issueId ? data.issue : i
                  ),
                }
              : r
          )
        );
        showToast(nextStatus === 'closed' ? `Closed issue #${issueId}` : `Reopened issue #${issueId}`);
        return { ok: true, issue: data.issue };
      } catch {
        return { ok: false, error: 'Network error updating issue' };
      }
    }

    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          issues: r.issues.map((issue) => {
            if ((issue.number || issue.id) !== issueId) return issue;
            return {
              ...issue,
              status: nextStatus,
              timeline: [
                ...issue.timeline,
                {
                  id: `is-${Date.now()}`,
                  author: currentUser.username,
                  time: 'just now',
                  text: nextStatus === 'closed' ? 'closed this issue' : 'reopened this issue',
                },
              ],
            };
          }),
        };
      })
    );
    return { ok: true };
  };

  const createPullRequest = async (owner, name, { title, description, sourceBranch, targetBranch, draft }) => {
    const target = getRepo(owner, name);
    if (target?.isLive) {
      if (!authToken) {
        return { ok: false, error: 'Please sign in first to open pull requests.' };
      }
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/pulls`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify({ title, description, sourceBranch, targetBranch, draft }),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Could not create pull request' };
        }
        const createdPr = data.pullRequest;
        setRepos((prev) =>
          prev.map((r) =>
            r.owner === owner && r.name === name
              ? { ...r, pullRequests: [createdPr, ...r.pullRequests.filter((p) => p.id !== createdPr.id)] }
              : r
          )
        );
        showToast(`Created pull request #${createdPr.number || createdPr.id}`);
        return { ok: true, pullRequest: createdPr };
      } catch {
        return { ok: false, error: 'Network error while creating pull request' };
      }
    }

    let createdPr = null;
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        const maxId = r.pullRequests.reduce((m, p) => Math.max(m, p.id), 423);
        createdPr = {
          id: maxId + 1,
          number: maxId + 1,
          title,
          description,
          status: draft ? 'draft' : 'open',
          author: currentUser.username,
          sourceBranch,
          targetBranch,
          openedAt: 'just now',
          commentsCount: 0,
          commitsCount: 1,
          filesChangedCount: 2,
          additions: 24,
          deletions: 6,
          hasConflict: false,
          checksStatus: 'passing',
          checksPassed: 3,
          checksTotal: 3,
          reviewers: [{ username: 'marcus-chen', status: 'pending' }],
          timeline: [
            {
              id: `prt-${Date.now()}`,
              author: currentUser.username,
              time: 'just now',
              body: description || 'Pull request opened for review.',
            },
          ],
          reviewFiles: [],
        };
        return { ...r, pullRequests: [createdPr, ...r.pullRequests] };
      })
    );
    showToast(`Created pull request #${createdPr?.id}`);
    return { ok: true, pullRequest: createdPr };
  };

  const mergePullRequest = async (owner, name, prNumber) => {
    const target = getRepo(owner, name);
    if (target?.isLive) {
      if (!authToken) {
        return { ok: false, error: 'Please sign in first to merge pull requests.' };
      }
      try {
        const res = await fetch(
          apiUrl(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/pulls/${encodeURIComponent(prNumber)}/merge`),
          {
            method: 'POST',
            headers: authHeaders(),
          }
        );
        const data = await res.json();
        if (res.status === 409) {
          showToast(data.message || data.error || 'Merge conflict detected', 'warning');
          return {
            ok: false,
            merged: false,
            conflict: Boolean(data.conflict),
            message: data.message || data.error || 'Merge conflict detected. Resolve locally using the dev CLI.',
          };
        }
        if (!res.ok) {
          return { ok: false, merged: false, error: data.error || 'Merge failed' };
        }
        await refreshRepo(owner, name);
        const closedNote = data.closedIssues?.length
          ? ` · Auto-closed ${data.closedIssues.map((n) => `#${n}`).join(', ')}`
          : '';
        showToast(`Merged PR #${prNumber} (${data.commitHash})${closedNote}`);
        return {
          ok: true,
          merged: true,
          conflict: false,
          commitHash: data.commitHash,
          closedIssues: data.closedIssues || [],
          pullRequest: data.pullRequest,
        };
      } catch {
        return { ok: false, merged: false, error: 'Network error while merging pull request' };
      }
    }

    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          pullRequests: r.pullRequests.map((pr) =>
            pr.id === prNumber
              ? { ...pr, status: 'closed', merged: true, mergeCommitHash: 'm1e2r3g' }
              : pr
          ),
        };
      })
    );
    showToast(`Merged PR #${prNumber} into main`);
    return { ok: true, merged: true, commitHash: 'm1e2r3g' };
  };

  const updateReviewStatus = (owner, name, prId, status) => {
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          pullRequests: r.pullRequests.map((pr) => {
            if (pr.id !== prId) return pr;
            const exists = pr.reviewers.some((rv) => rv.username === currentUser.username);
            const reviewers = exists
              ? pr.reviewers.map((rv) => (rv.username === currentUser.username ? { ...rv, status } : rv))
              : [...pr.reviewers, { username: currentUser.username, status }];
            return { ...pr, reviewers };
          }),
        };
      })
    );
    showToast(
      status === 'approved' ? `Approved PR #${prId}` : `Requested changes on PR #${prId}`,
      status === 'approved' ? 'success' : 'warning'
    );
  };

  const resolveReviewThread = (owner, name, prId, threadId) => {
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          pullRequests: r.pullRequests.map((pr) => {
            if (pr.id !== prId) return pr;
            return {
              ...pr,
              reviewFiles: pr.reviewFiles.map((rf) => ({
                ...rf,
                threads: rf.threads.map((th) =>
                  th.id === threadId ? { ...th, resolved: !th.resolved } : th
                ),
              })),
            };
          }),
        };
      })
    );
  };

  const replyReviewThread = (owner, name, prId, threadId, body) => {
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          pullRequests: r.pullRequests.map((pr) => {
            if (pr.id !== prId) return pr;
            return {
              ...pr,
              reviewFiles: pr.reviewFiles.map((rf) => ({
                ...rf,
                threads: rf.threads.map((th) =>
                  th.id === threadId
                    ? {
                        ...th,
                        replies: [
                          ...th.replies,
                          { id: `rep-${Date.now()}`, author: currentUser.username, time: 'just now', body },
                        ],
                      }
                    : th
                ),
              })),
            };
          }),
        };
      })
    );
    showToast('Reply added to thread');
  };

  const addPrComment = (owner, name, prId, body) => {
    setRepos((prev) =>
      prev.map((r) => {
        if (r.owner !== owner || r.name !== name) return r;
        return {
          ...r,
          pullRequests: r.pullRequests.map((pr) => {
            if (pr.id !== prId) return pr;
            return {
              ...pr,
              commentsCount: pr.commentsCount + 1,
              timeline: [
                ...pr.timeline,
                { id: `prc-${Date.now()}`, author: currentUser.username, time: 'just now', body },
              ],
            };
          }),
        };
      })
    );
    showToast('Comment posted');
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const markNotificationRead = (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('All notifications marked as read');
  };

  const inviteOrgMember = (orgSlug, username, role = 'Member') => {
    const clean = username.trim().replace(/^@/, '');
    if (!clean) return;
    setOrgs((prev) => {
      const org = prev[orgSlug];
      if (!org) return prev;
      return {
        ...prev,
        [orgSlug]: {
          ...org,
          members: [
            ...org.members,
            { username: clean, role, team: org.teams[0]?.name || 'General' },
          ],
        },
      };
    });
    showToast(`Invited @${clean} to ${orgSlug}`);
  };

  const updateProfile = (patch) => {
    setUsers((prev) => ({
      ...prev,
      [currentUser.username]: { ...(prev[currentUser.username] || currentUser), ...patch },
    }));
    showToast('Profile updated');
  };

  const addSshKey = (title, keyText) => {
    const fp = `SHA256:${btoa(title + keyText.slice(0, 12)).replace(/=+$/, '').slice(0, 32)}`;
    setSshKeys((prev) => [
      {
        id: `key-${Date.now()}`,
        title,
        fingerprint: fp,
        added: 'Added just now',
        lastUsed: 'never',
        status: 'Active',
      },
      ...prev,
    ]);
    showToast('SSH key added');
  };

  const deleteSshKey = (id) => {
    setSshKeys((prev) => prev.filter((k) => k.id !== id));
    showToast('SSH key removed', 'warning');
  };

  const addToken = (name, scope) => {
    setTokens((prev) => [
      {
        id: `tok-${Date.now()}`,
        name,
        scope,
        expires: 'Expires in 90 days',
        lastUsed: 'never',
      },
      ...prev,
    ]);
    showToast(`Generated token "${name}"`);
  };

  const deleteToken = (id) => {
    setTokens((prev) => prev.filter((t) => t.id !== id));
    showToast('Token revoked', 'warning');
  };

  return (
    <AppContext.Provider
      value={{
        apiOnline,
        authToken,
        authUser,
        login,
        register,
        logout,
        refreshRepos,
        refreshRepo,
        fetchRepoTree,
        fetchRepoBlob,
        fetchRepoCommits,
        fetchRepoBranches,
        fetchRepoPulls,
        fetchPullDiff,
        fetchRepoIssues,
        fetchIssueComments,
        fetchCollaborators,
        addCollaborator,
        removeCollaborator,
        commitFile,
        currentUser,
        users,
        repos,
        orgs,
        notifications,
        unreadCount,
        sshKeys,
        tokens,
        activity,
        toast,
        showToast,
        getRepo,
        createRepo,
        toggleRepoAction,
        updateRepoSettings,
        deleteRepo,
        addWebhook,
        createBranch,
        deleteBranch,
        createIssue,
        addIssueComment,
        toggleIssueStatus,
        createPullRequest,
        mergePullRequest,
        updateReviewStatus,
        resolveReviewThread,
        replyReviewThread,
        addPrComment,
        markNotificationRead,
        markAllNotificationsRead,
        inviteOrgMember,
        updateProfile,
        addSshKey,
        deleteSshKey,
        addToken,
        deleteToken,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
}
