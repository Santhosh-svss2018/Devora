# devora-cli (`dev`)

Official command-line tool for **DEVORA** — a cloud-native Git hosting and collaboration platform.

- **Web App:** https://devora-ashy-six.vercel.app
- **Default API & Git Server:** https://devora-production-29e8f9b6.up.railway.app
- **Source:** https://github.com/Santhosh-svss2018/Devora

---

## Install

```bash
npm install -g devora-cli
```

Verify the installation:

```bash
dev --help
```

---

## Quickstart

### 1. Sign in to DEVORA
Connects to the live cloud server by default and saves your JWT credentials to `~/.devorarc`.

```bash
dev login
```

To target a local or self-hosted backend instead:

```bash
dev login --url http://localhost:4000
```

### 2. Initialize & Create a Repository

```bash
mkdir my-app && cd my-app
dev init
dev create my-app --desc "My first DEVORA repository"
```

### 3. Commit & Push

```bash
echo "# Hello DEVORA" > README.md
dev status
dev commit -m "feat: initial commit"
dev push main
```

### 4. Clone, Branch & Pull

```bash
dev clone your-username/my-app
cd my-app
dev checkout -b feat/new-feature
dev pull main
```

---

## Command Reference

| Command | Description |
| --- | --- |
| `dev login [--url <serverUrl>] [-u <user>] [-p <pass>]` | Authenticate and save JWT + `apiUrl` to `~/.devorarc` |
| `dev init` | Initialize a new local repository on branch `main` |
| `dev create <name> [--private] [-d <desc>] [--readme]` | Create a remote repository on DEVORA and set `origin` |
| `dev status` | Show working tree status |
| `dev commit -m "<msg>"` | Stage all changes and create a commit |
| `dev push [branch]` | Push commits over Git Smart HTTP using your saved token |
| `dev pull [branch]` | Pull latest commits from `origin` |
| `dev clone <url \| owner/repo>` | Clone a public or private repository from DEVORA |
| `dev checkout [-b] <branch>` | Switch to a branch (or create one with `-b`) |

## License

MIT
