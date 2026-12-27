# DEVORA

> **Code. Collaborate. Create.** — A full-stack, cloud-native Git repository hosting platform with real bare Git storage, Git Smart HTTP transport, a custom `dev` CLI, browser-based editing, pull request merging, issue tracking with PR auto-close, and role-based collaborator access control.

## Live Demo

- **Web App (Vercel):** https://devora-ashy-six.vercel.app
- **Backend API & Git Smart HTTP (Railway):** https://devora-production-29e8f9b6.up.railway.app/api/health
- **Source Repository:** https://github.com/Santhosh-svss2018/Devora

> Demo login credentials: `elena-vance` / `devora1234`

---

## Features

- **Cloud Bare Git Storage:** Every repository is stored as a real bare Git repository on disk (`${STORAGE_DIR}/repos/<owner>/<repo>.git`) using safe `execFileSync('git', ...)` invocations with path-traversal protection.
- **Git Smart HTTP Server:** Real `git-upload-pack` (clone/pull) and `git-receive-pack` (push) mounted at `/git/:owner/:repo.git/*` with HTTP Basic Auth (`username:jwt_token` or `username:password`).
- **Custom `dev` CLI (`devora-cli`):** Seamless command-line workflow (`dev login`, `dev init`, `dev create`, `dev status`, `dev commit`, `dev push`, `dev pull`, `dev clone`, `dev checkout`) pointed at the live Railway server by default.
- **Browser File Editor:** View syntax-highlighted files, switch branches, create new files, or edit existing files directly in the browser and commit straight to any branch.
- **Branching & Pull Request Merging:** Create branches from any source ref, inspect real unified diffs (`git diff base...head`) and commit lists, merge with `--no-ff`, and receive clear `409` warnings on merge conflicts.
- **Issues, Comments & Auto-Close:** Full SQLite-backed issue tracking with labels, open/closed filters, threaded comments, and automatic closing when merged PR titles/descriptions contain `Fixes #N`, `Closes #N`, or `Resolves #N`.
- **Collaborators & Private Repos:** Granular `read` / `write` / `admin` collaborator permissions and `public` ↔ `private` visibility controls enforced consistently across both the REST API and Git Smart HTTP.
- **Light & Dark Design System:** Persistent theme switcher (`localStorage`), collapsible sidebar, global `/` search shortcut, and responsive layout across all 16 views.

---

## System Architecture

```
┌───────────────────────────┐        HTTPS / REST API         ┌─────────────────────────────────────────┐
│     React + Vite + TW     │  ────────────────────────────►  │      Express API & Git Smart HTTP       │
│     (Hosted on Vercel)    │  ◄────────────────────────────  │           (Hosted on Railway)           │
└───────────────────────────┘            JSON + JWT           │                                         │
                                                              │  ┌──────────────┐   ┌────────────────┐  │
┌───────────────────────────┐      REST + Git Smart HTTP      │  │   SQLite DB  │   │ Bare Git Repos │  │
│      Custom `dev` CLI     │  ────────────────────────────►  │  │  (devora.db) │   │  (/data/repos) │  │
│   (`npm i -g devora-cli`) │  ◄────────────────────────────  │  └──────────────┘   └────────────────┘  │
└───────────────────────────┘       Basic Auth (JWT/Pass)     └─────────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, Tailwind CSS 3 (`@tailwindcss/forms`), React Router DOM 6, Inter & JetBrains Mono, Material Symbols |
| **Backend API** | Node.js 20, Express 4, `cors`, `bcryptjs`, `jsonwebtoken` |
| **Database** | SQLite (`better-sqlite3`, WAL mode, foreign keys, auto-migrations) |
| **Git Engine** | Bare Git repositories, `child_process.execFileSync` (no shell injection), Git Smart HTTP (`git-upload-pack` / `git-receive-pack`) |
| **CLI** | Node.js ESM, `commander`, `axios` |
| **Deployment** | Vercel (SPA rewrites via `vercel.json`), Railway (Docker `node:20-slim` + persistent `/data` volume) |

---

## `dev` CLI Command Reference

Install globally (or link locally from `cli/`):

```bash
npm install -g devora-cli
# or locally:
cd cli && npm link
```

| Command | Description |
| --- | --- |
| `dev login [--url <serverUrl>] [-u <user>] [-p <pass>]` | Authenticate and persist JWT + `apiUrl` to `~/.devorarc` |
| `dev init` | Initialize a new local repository on branch `main` |
| `dev create <name> [--private] [-d <desc>] [--readme]` | Create a remote DEVORA repository and configure `origin` |
| `dev status` | Display working tree status |
| `dev commit -m "<msg>"` | Stage all changes and commit to the active branch |
| `dev push [branch]` | Push commits to DEVORA over Git Smart HTTP |
| `dev pull [branch]` | Pull latest commits from `origin` |
| `dev clone <url \| owner/repo>` | Clone a repository (public or private) from DEVORA |
| `dev checkout [-b] <branch>` | Switch branches or create and switch with `-b` |

---

## Local Development

Start the backend and frontend in separate terminals:

```bash
# 1. Install dependencies
npm install
npm install --prefix server
npm install --prefix cli

# 2. Terminal A — Express API & Git Smart HTTP (port 4000)
npm start --prefix server

# 3. Terminal B — React + Vite frontend (port 5173, proxies /api & /git to :4000)
npm run dev

# 4. Optional — link the local `dev` CLI and sign in to localhost
cd cli && npm link
dev login --url http://localhost:4000 -u elena-vance -p devora1234
```

---

## Cloud Deployment

### Backend (Railway — Docker)
- Root directory: `server/`
- Uses [`server/Dockerfile`](server/Dockerfile) (`node:20-slim` + `git`)
- Mount a persistent volume at `/data`
- Environment variables:
  | Variable | Example |
  | --- | --- |
  | `PORT` | `4000` |
  | `JWT_SECRET` | `<strong-random-secret>` |
  | `STORAGE_DIR` | `/data` |
  | `CORS_ORIGIN` | `https://devora-ashy-six.vercel.app,http://localhost:5173` |
  | `PUBLIC_URL` | `https://devora-production-29e8f9b6.up.railway.app` |

### Frontend (Vercel)
- Framework: Vite (`npm run build`, output: `dist`)
- SPA rewrite configured in [`vercel.json`](vercel.json)
- Environment variable: `VITE_API_URL=https://devora-production-29e8f9b6.up.railway.app`

---

## License

MIT
