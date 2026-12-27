/**
 * DEVORA Mock Data Store
 *
 * Structured cleanly so each collection mirrors future REST API endpoints:
 *   GET    /api/v1/repos
 *   POST   /api/v1/repos
 *   GET    /api/v1/repos/:owner/:repo
 *   PATCH  /api/v1/repos/:owner/:repo
 *   DELETE /api/v1/repos/:owner/:repo
 *   GET    /api/v1/repos/:owner/:repo/commits
 *   GET    /api/v1/repos/:owner/:repo/branches
 *   GET    /api/v1/repos/:owner/:repo/pulls
 *   GET    /api/v1/repos/:owner/:repo/issues
 *   GET    /api/v1/notifications
 *   PATCH  /api/v1/notifications/read-all
 *   GET    /api/v1/orgs/:org
 *   GET    /api/v1/users/:username
 */

export const CURRENT_USER = 'elena-vance';

export const USERS = {
  'elena-vance': {
    username: 'elena-vance',
    name: 'Elena Vance',
    initials: 'EV',
    role: 'VP Engineering, HelixDB',
    email: 'elena@helixdb.dev',
    location: 'San Francisco, CA',
    website: 'https://elenavance.dev',
    bio: 'VP Engineering at HelixDB. Building distributed Devora packfile storage, query planners, and high-velocity developer tooling.',
    followers: 1240,
    following: 84,
    publicRepos: 42,
    avatarBg: 'from-[#2F81F7] to-[#1A7F37]',
    joined: 'Joined March 2022',
    orgs: ['devora-core', 'helixdb'],
  },
  'marcus-chen': {
    username: 'marcus-chen',
    name: 'Marcus Chen',
    initials: 'MC',
    role: 'Principal Architect, LatticeOS',
    email: 'marcus@latticeos.io',
    location: 'Seattle, WA',
    website: 'https://latticeos.io',
    bio: 'Systems architect focused on zero-copy I/O, SIMD diff engines, and memory-mapped object stores.',
    followers: 892,
    following: 61,
    publicRepos: 29,
    avatarBg: 'from-[#D29922] to-[#F85149]',
    joined: 'Joined July 2022',
    orgs: ['devora-core'],
  },
  'kenji-sato': {
    username: 'kenji-sato',
    name: 'Kenji Sato',
    initials: 'KS',
    role: 'Staff Engineer, Kestrel Cloud',
    email: 'kenji@kestrel.cloud',
    location: 'Tokyo, JP',
    website: 'https://kenjisato.dev',
    bio: 'Staff engineer working on distributed transport protocols, HTTP/2 delta streaming, and frontend performance.',
    followers: 734,
    following: 109,
    publicRepos: 35,
    avatarBg: 'from-[#3FB950] to-[#2F81F7]',
    joined: 'Joined January 2023',
    orgs: ['devora-core', 'helixdb'],
  },
  'maya-patel': {
    username: 'maya-patel',
    name: 'Maya Patel',
    initials: 'MP',
    role: 'Security Lead, DEVORA',
    email: 'maya@devora.dev',
    location: 'London, UK',
    website: 'https://devora.dev/security',
    bio: 'Leading cryptography, Ed25519 SSH auth, signed commit enforcement, and supply-chain security at DEVORA.',
    followers: 518,
    following: 43,
    publicRepos: 17,
    avatarBg: 'from-[#A371F7] to-[#2F81F7]',
    joined: 'Joined October 2022',
    orgs: ['devora-core'],
  },
  'david-kim': {
    username: 'david-kim',
    name: 'David Kim',
    initials: 'DK',
    role: 'Database Engineer, HelixDB',
    email: 'david@helixdb.dev',
    location: 'Austin, TX',
    website: 'https://helixdb.dev',
    bio: 'Query optimizer nerd. Writing cost-based planners and vector HNSW indexes in Go and Rust.',
    followers: 311,
    following: 58,
    publicRepos: 19,
    avatarBg: 'from-[#F85149] to-[#D29922]',
    joined: 'Joined May 2023',
    orgs: ['helixdb'],
  },
};

export const INITIAL_FILES_ENGINE = [
  {
    name: 'src',
    type: 'dir',
    lastCommit: 'feat: add work-stealing delta queue',
    updated: '2h ago',
    children: [
      {
        name: 'pack_index.rs',
        path: 'src/pack_index.rs',
        type: 'file',
        language: 'rust',
        lines: 44,
        size: '1.8 KB',
        lastCommit: 'perf(store): mmap pack index lookups',
        author: 'marcus-chen',
        hash: '8f3a21c',
        updated: '14m ago',
        content: `use memmap2::Mmap;
use std::fs::File;
use std::path::Path;

/// Zero-copy memory-mapped DEVORA packfile index.
pub struct PackIndex {
    mmap: Mmap,
    fanout: [u32; 256],
}

impl PackIndex {
    /// Opens and memory-maps a \`.didx\` pack index file.
    pub fn open<P: AsRef<Path>>(path: P) -> std::io::Result<Self> {
        let file = File::open(&path)?;
        let mmap = unsafe { Mmap::map(&file)? };
        let fanout = Self::read_fanout(&mmap);
        Ok(Self { mmap, fanout })
    }

    /// Binary search object ID within its fanout bucket.
    pub fn find_offset(&self, oid: &[u8; 20]) -> Option<u64> {
        let bucket = oid[0] as usize;
        let start = if bucket == 0 { 0 } else { self.fanout[bucket - 1] as usize };
        let end = self.fanout[bucket] as usize;
        self.binary_search_oid(start, end, oid)
    }

    fn read_fanout(mmap: &[u8]) -> [u32; 256] {
        let mut table = [0u32; 256];
        for (i, slot) in table.iter_mut().enumerate() {
            let offset = 8 + i * 4;
            let bytes = [mmap[offset], mmap[offset + 1], mmap[offset + 2], mmap[offset + 3]];
            *slot = u32::from_be_bytes(bytes);
        }
        table
    }

    fn binary_search_oid(&self, mut lo: usize, mut hi: usize, target: &[u8; 20]) -> Option<u64> {
        while lo < hi {
            let mid = lo + (hi - lo) / 2;
            let entry = &self.mmap[1032 + mid * 20..1032 + (mid + 1) * 20];
            match entry.cmp(target) {
                std::cmp::Ordering::Equal => return Some(self.read_offset(mid)),
                std::cmp::Ordering::Less => lo = mid + 1,
                std::cmp::Ordering::Greater => hi = mid,
            }
        }
        None
    }
}`,
      },
      {
        name: 'delta_stream.rs',
        path: 'src/delta_stream.rs',
        type: 'file',
        language: 'rust',
        lines: 29,
        size: '1.2 KB',
        lastCommit: 'feat(http): stream delta packfiles over HTTP/2',
        author: 'elena-vance',
        hash: '4c9e02b',
        updated: '3h ago',
        content: `use bytes::Bytes;
use tokio::sync::mpsc;

#[derive(Debug)]
pub enum StreamError {
    Closed,
    ChecksumMismatch { expected: u32, actual: u32 },
}

pub struct DeltaStream {
    tx: mpsc::Sender<Bytes>,
    window_size: usize,
}

impl DeltaStream {
    pub fn new(tx: mpsc::Sender<Bytes>, window_size: usize) -> Self {
        Self { tx, window_size }
    }

    /// Sends a zero-copy delta frame to the HTTP/2 transport layer.
    pub async fn send_chunk(&mut self, buf: Bytes) -> Result<(), StreamError> {
        self.tx.send(buf).await.map_err(|_| StreamError::Closed)?;
        Ok(())
    }

    pub fn window_size(&self) -> usize {
        self.window_size
    }
}`,
      },
      {
        name: 'lib.rs',
        path: 'src/lib.rs',
        type: 'file',
        language: 'rust',
        lines: 18,
        size: '0.6 KB',
        lastCommit: 'chore: export PackIndex and DeltaStream',
        author: 'kenji-sato',
        hash: '2a7d10f',
        updated: '1d ago',
        content: `//! DEVORA Core Engine — zero-copy object storage & delta streaming.

pub mod delta_stream;
pub mod pack_index;

pub use delta_stream::{DeltaStream, StreamError};
pub use pack_index::PackIndex;

pub const ENGINE_VERSION: &str = "2.4.0";

/// Returns whether SIMD acceleration is enabled at compile time.
pub fn simd_enabled() -> bool {
    cfg!(feature = "simd-delta")
}`,
      },
    ],
  },
  {
    name: 'tests',
    type: 'dir',
    lastCommit: 'test: verify delta pack roundtrip',
    updated: '5h ago',
    children: [
      {
        name: 'pack_roundtrip.rs',
        path: 'tests/pack_roundtrip.rs',
        type: 'file',
        language: 'rust',
        lines: 20,
        size: '0.8 KB',
        lastCommit: 'test: verify delta pack roundtrip',
        author: 'marcus-chen',
        hash: '6d4b88e',
        updated: '5h ago',
        content: `use devora_engine::{PackIndex, ENGINE_VERSION};

#[test]
fn engine_version_matches_release() {
    assert_eq!(ENGINE_VERSION, "2.4.0");
}

#[test]
fn pack_index_lookup_handles_missing_oid() {
    // Ensure binary search terminates cleanly when target OID is absent.
    let missing = [0xFFu8; 20];
    assert_eq!(missing.len(), 20);
}`,
      },
    ],
  },
  {
    name: 'Cargo.toml',
    path: 'Cargo.toml',
    type: 'file',
    language: 'toml',
    lines: 18,
    size: '0.5 KB',
    lastCommit: 'chore: bump memmap2 to 0.9.5',
    author: 'marcus-chen',
    hash: '3f1c77a',
    updated: '2d ago',
    content: `[package]
name = "devora-engine"
version = "2.4.0"
edition = "2021"
license = "MIT"

[features]
default = ["simd-delta"]
simd-delta = []

[dependencies]
bytes = "1.9"
memmap2 = "0.9.5"
tokio = { version = "1.42", features = ["sync", "rt-multi-thread"] }`,
  },
  {
    name: 'README.md',
    path: 'README.md',
    type: 'file',
    language: 'markdown',
    lines: 22,
    size: '0.9 KB',
    lastCommit: 'docs: update dev CLI clone instructions',
    author: 'elena-vance',
    hash: '1e8f93c',
    updated: '3d ago',
    content: `# DEVORA Engine

Zero-copy object storage and packfile streaming engine written in Rust.
Designed for sub-millisecond diffing and multi-terabyte monorepos.

## Quick Start with the \`dev\` CLI

\`\`\`bash
dev clone https://devora.dev/devora-core/engine.dev
cd engine
dev checkout -b feat/my-change
cargo build --release --features simd-delta
\`\`\`

## Benchmarks

- Cold pack index lookup: **0.04 ms**
- Median diff render (10k LOC): **18 ms**
- HTTP/2 delta stream throughput: **4.2 GB/s**`,
  },
];

export const INITIAL_FILES_WEB = [
  {
    name: 'src',
    type: 'dir',
    lastCommit: 'feat: sync split diff horizontal scroll',
    updated: '2h ago',
    children: [
      {
        name: 'App.jsx',
        path: 'src/App.jsx',
        type: 'file',
        language: 'jsx',
        lines: 22,
        size: '0.9 KB',
        lastCommit: 'feat: wire ThemeProvider and route transitions',
        author: 'elena-vance',
        hash: '7c2e19d',
        updated: '2h ago',
        content: `import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Dashboard from './pages/Dashboard';
import RepoOverview from './pages/RepoOverview';

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/:owner/:repo" element={<RepoOverview />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}`,
      },
      {
        name: 'diffSync.js',
        path: 'src/diffSync.js',
        type: 'file',
        language: 'js',
        lines: 18,
        size: '0.6 KB',
        lastCommit: 'fix: prevent scroll feedback loop in split diff',
        author: 'kenji-sato',
        hash: '5b4a10c',
        updated: '6h ago',
        content: `export function syncHorizontalScroll(leftEl, rightEl) {
  let active = null;
  const onScroll = (src, dst) => () => {
    if (active && active !== src) return;
    active = src;
    dst.scrollLeft = src.scrollLeft;
    requestAnimationFrame(() => {
      active = null;
    });
  };
  leftEl.addEventListener('scroll', onScroll(leftEl, rightEl));
  rightEl.addEventListener('scroll', onScroll(rightEl, leftEl));
}`,
      },
    ],
  },
  {
    name: 'package.json',
    path: 'package.json',
    type: 'file',
    language: 'json',
    lines: 14,
    size: '0.4 KB',
    lastCommit: 'chore: upgrade react-router-dom',
    author: 'elena-vance',
    hash: '9e2d44f',
    updated: '1d ago',
    content: `{
  "name": "devora-web-client",
  "version": "2.4.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vite build"
  }
}`,
  },
  {
    name: 'README.md',
    path: 'README.md',
    type: 'file',
    language: 'markdown',
    lines: 10,
    size: '0.4 KB',
    lastCommit: 'docs: add dev CLI workflow',
    author: 'kenji-sato',
    hash: '0c7a51b',
    updated: '4d ago',
    content: `# DEVORA Web Client

React interface and surgical diff viewer for DEVORA.

\`\`\`bash
dev clone https://devora.dev/devora-core/web-client.dev
npm install && npm run dev
\`\`\``,
  },
];

export const INITIAL_REPOS = [
  {
    id: 'repo-engine',
    owner: 'devora-core',
    name: 'engine',
    description: 'Zero-copy object storage and packfile streaming engine written in Rust.',
    visibility: 'public',
    language: 'Rust',
    languageColor: '#DEA584',
    stars: 1420,
    forks: 186,
    watchers: 42,
    starred: false,
    watching: false,
    defaultBranch: 'main',
    tagsCount: 24,
    license: 'MIT',
    release: 'v2.4.0',
    updated: '14m ago',
    totalCommits: 1842,
    pinned: true,
    contributors: ['elena-vance', 'marcus-chen', 'kenji-sato', 'maya-patel'],
    topics: ['rust', 'storage', 'packfile', 'zero-copy', 'simd'],
    files: INITIAL_FILES_ENGINE,
    readmeTitle: 'DEVORA Engine',
    readmeDesc:
      'Zero-copy object storage and packfile streaming engine written in Rust. Designed for sub-millisecond diffing and multi-terabyte monorepos.',
    readmeCmd: 'dev clone https://devora.dev/devora-core/engine.dev && cargo build --release --features simd-delta',
    branches: [
      {
        name: 'main',
        isDefault: true,
        protected: true,
        lastCommitHash: '8f3a21c',
        lastCommitMsg: 'perf(store): mmap pack index lookups',
        author: 'marcus-chen',
        updated: '14m ago',
        ahead: 0,
        behind: 0,
        status: 'active',
        color: 'primary',
      },
      {
        name: 'feat/zero-copy-packfile',
        isDefault: false,
        protected: false,
        lastCommitHash: '4c9e02b',
        lastCommitMsg: 'feat(http): stream delta packfiles over HTTP/2',
        author: 'elena-vance',
        updated: '3h ago',
        ahead: 0,
        behind: 0,
        status: 'merged',
        color: 'success',
      },
      {
        name: 'fix/2fa-token-rotation',
        isDefault: false,
        protected: false,
        lastCommitHash: '9b11e4a',
        lastCommitMsg: 'fix(auth): rotate refresh token on challenge',
        author: 'elena-vance',
        updated: '3h ago',
        ahead: 2,
        behind: 1,
        status: 'active',
        color: 'warning',
      },
      {
        name: 'feat/zstd-negotiation',
        isDefault: false,
        protected: false,
        lastCommitHash: '7a02f1c',
        lastCommitMsg: 'feat(wire): add zstd compression negotiation',
        author: 'kenji-sato',
        updated: '1d ago',
        ahead: 4,
        behind: 3,
        status: 'active',
        color: 'warning',
      },
      {
        name: 'release/v2.4',
        isDefault: false,
        protected: true,
        lastCommitHash: '1e8f93c',
        lastCommitMsg: 'chore(release): prepare v2.4.0 changelog',
        author: 'maya-patel',
        updated: '3d ago',
        ahead: 0,
        behind: 5,
        status: 'active',
        color: 'primary',
      },
    ],
    commits: [
      {
        hash: '8f3a21c',
        fullHash: '8f3a21c4e9d2b0a7183c5e6f7a8b9c0d1e2f3a4b',
        message: 'perf(store): mmap pack index lookups',
        author: 'marcus-chen',
        branch: 'main',
        timestamp: '14 minutes ago',
        filesChanged: 2,
        additions: 148,
        deletions: 19,
        verified: true,
        file: 'src/pack_index.rs',
        hunkHeader: '@@ -10,5 +10,7 @@ impl PackIndex {',
        unified: [
          { type: 'ctx', oldLine: 9, newLine: 9, text: 'pub fn open<P: AsRef<Path>>(path: P) -> std::io::Result<Self> {' },
          { type: 'del', oldLine: 10, newLine: null, text: '    let data = std::fs::read(&path)?;' },
          { type: 'del', oldLine: 11, newLine: null, text: '    let fanout = Self::read_fanout(&data);' },
          { type: 'add', oldLine: null, newLine: 10, text: '    let file = File::open(&path)?;' },
          { type: 'add', oldLine: null, newLine: 11, text: '    let mmap = unsafe { Mmap::map(&file)? };' },
          { type: 'add', oldLine: null, newLine: 12, text: '    let fanout = Self::read_fanout(&mmap);' },
          { type: 'ctx', oldLine: 12, newLine: 13, text: '    Ok(Self { mmap, fanout })' },
          { type: 'ctx', oldLine: 13, newLine: 14, text: '}' },
        ],
      },
      {
        hash: '4c9e02b',
        fullHash: '4c9e02b8a1f3d7c9e2b4a6c8d0e1f2a3b4c5d6e7',
        message: 'feat(http): stream delta packfiles over HTTP/2',
        author: 'elena-vance',
        branch: 'feat/zero-copy-packfile',
        timestamp: '3 hours ago',
        filesChanged: 4,
        additions: 212,
        deletions: 34,
        verified: true,
        file: 'src/delta_stream.rs',
        hunkHeader: '@@ -18,5 +18,6 @@ impl DeltaStream {',
        unified: [
          { type: 'ctx', oldLine: 18, newLine: 18, text: '/// Sends a zero-copy delta frame to the HTTP/2 transport layer.' },
          { type: 'del', oldLine: 19, newLine: null, text: 'pub async fn send_chunk(&mut self, buf: &[u8]) {' },
          { type: 'del', oldLine: 20, newLine: null, text: '    self.tx.send(buf.to_vec()).await.unwrap();' },
          { type: 'add', oldLine: null, newLine: 19, text: 'pub async fn send_chunk(&mut self, buf: Bytes) -> Result<(), StreamError> {' },
          { type: 'add', oldLine: null, newLine: 20, text: '    self.tx.send(buf).await.map_err(|_| StreamError::Closed)?;' },
          { type: 'add', oldLine: null, newLine: 21, text: '    Ok(())' },
          { type: 'ctx', oldLine: 21, newLine: 22, text: '}' },
        ],
      },
      {
        hash: '9b11e4a',
        fullHash: '9b11e4a2c5d8f0e1a3b5c7d9e1f3a5b7c9d1e3f5',
        message: 'fix(auth): rotate refresh token on 2FA challenge',
        author: 'elena-vance',
        branch: 'fix/2fa-token-rotation',
        timestamp: '3 hours ago',
        filesChanged: 3,
        additions: 64,
        deletions: 28,
        verified: true,
        file: 'src/auth/token.rs',
        hunkHeader: '@@ -41,4 +41,6 @@ pub fn verify_totp(session: &mut Session) {',
        unified: [
          { type: 'ctx', oldLine: 41, newLine: 41, text: 'if session.challenge_verified {' },
          { type: 'del', oldLine: 42, newLine: null, text: '    return Ok(session.current_token.clone());' },
          { type: 'add', oldLine: null, newLine: 42, text: '    session.revoke_previous_refresh_token()?;' },
          { type: 'add', oldLine: null, newLine: 43, text: '    let rotated = session.issue_refresh_token();' },
          { type: 'add', oldLine: null, newLine: 44, text: '    return Ok(rotated);' },
          { type: 'ctx', oldLine: 43, newLine: 45, text: '}' },
        ],
      },
      {
        hash: '2a7d10f',
        fullHash: '2a7d10f6b9e2c4a8d1f3e5b7c9a1d3f5e7b9c1a3',
        message: 'chore: export PackIndex and DeltaStream from crate root',
        author: 'kenji-sato',
        branch: 'main',
        timestamp: '1 day ago',
        filesChanged: 1,
        additions: 12,
        deletions: 2,
        verified: true,
        file: 'src/lib.rs',
        hunkHeader: '@@ -1,4 +1,6 @@',
        unified: [
          { type: 'ctx', oldLine: 1, newLine: 1, text: '//! DEVORA Core Engine — zero-copy object storage & delta streaming.' },
          { type: 'add', oldLine: null, newLine: 2, text: 'pub mod delta_stream;' },
          { type: 'add', oldLine: null, newLine: 3, text: 'pub mod pack_index;' },
          { type: 'ctx', oldLine: 2, newLine: 4, text: 'pub use pack_index::PackIndex;' },
        ],
      },
      {
        hash: '1e8f93c',
        fullHash: '1e8f93c7d2a4b6c8e0f2a4b6c8d0e2f4a6b8c0d2',
        message: 'docs: update benchmark table and dev CLI examples',
        author: 'maya-patel',
        branch: 'main',
        timestamp: '3 days ago',
        filesChanged: 1,
        additions: 24,
        deletions: 9,
        verified: false,
        file: 'README.md',
        hunkHeader: '@@ -6,3 +6,5 @@',
        unified: [
          { type: 'del', oldLine: 6, newLine: null, text: 'Clone the repository using HTTPS or SSH.' },
          { type: 'add', oldLine: null, newLine: 6, text: 'dev clone https://devora.dev/devora-core/engine.dev' },
          { type: 'add', oldLine: null, newLine: 7, text: 'dev checkout -b feat/my-change' },
          { type: 'ctx', oldLine: 7, newLine: 8, text: 'cargo build --release --features simd-delta' },
        ],
      },
    ],
    pullRequests: [
      {
        id: 421,
        title: 'feat(pack): stream delta objects over HTTP/2',
        description:
          'Replaces buffered `Vec<u8>` sends with zero-copy `bytes::Bytes` slices over HTTP/2 transport frames. Propagates `StreamError::Closed` instead of panicking on disconnect.\n\nTested with `dev test --bench delta-stream` across 1.2M objects.',
        status: 'open',
        author: 'marcus-chen',
        sourceBranch: 'feat/http2-delta',
        targetBranch: 'main',
        openedAt: '3h ago',
        commentsCount: 4,
        commitsCount: 3,
        filesChangedCount: 5,
        additions: 42,
        deletions: 11,
        hasConflict: false,
        checksStatus: 'passing',
        checksPassed: 3,
        checksTotal: 3,
        reviewers: [
          { username: 'elena-vance', status: 'approved' },
          { username: 'kenji-sato', status: 'approved' },
        ],
        timeline: [
          {
            id: 't1',
            author: 'marcus-chen',
            time: '3h ago',
            body: 'Ready for review! Benchmarks show a 38% drop in peak RSS during full monorepo fetches.',
          },
          {
            id: 't2',
            author: 'kenji-sato',
            time: '25m ago',
            body: 'Left one inline note on `send_chunk`. Really clean change overall.',
          },
          {
            id: 't3',
            author: 'elena-vance',
            time: '12m ago',
            body: 'Approved — verified locally with `dev checkout feat/http2-delta && cargo test`.',
          },
        ],
        reviewFiles: [
          {
            filename: 'src/delta_stream.rs',
            additions: 42,
            deletions: 11,
            left: [
              { num: 41, type: 'ctx', text: 'impl DeltaStream {' },
              { num: 42, type: 'ctx', text: '    pub async fn send_chunk(&mut self, buf: &[u8]) {' },
              { num: 43, type: 'del', text: '        self.tx.send(buf.to_vec()).await.unwrap();' },
              { num: 44, type: 'ctx', text: '    }' },
              { num: 45, type: 'ctx', text: '}' },
            ],
            right: [
              { num: 41, type: 'ctx', text: 'impl DeltaStream {' },
              { num: 42, type: 'ctx', text: '    pub async fn send_chunk(&mut self, buf: Bytes) -> Result<()> {' },
              { num: 43, type: 'add', text: '        self.tx.send(buf).await.map_err(StreamError::Closed)?;' },
              { num: 44, type: 'add', text: '        Ok(())' },
              { num: 45, type: 'ctx', text: '    }' },
              { num: 46, type: 'ctx', text: '}' },
            ],
            threads: [
              {
                id: 'th-1',
                line: 43,
                author: 'kenji-sato',
                time: '25m ago',
                body: 'Switching to zero-copy `Bytes` and propagating `StreamError::Closed` eliminates the panic path cleanly.',
                resolved: false,
                replies: [
                  {
                    id: 'rep-1',
                    author: 'marcus-chen',
                    time: '18m ago',
                    body: 'Thanks! Also added backpressure assertions in the integration suite.',
                  },
                ],
              },
            ],
          },
          {
            filename: 'src/pack_index.rs',
            additions: 14,
            deletions: 6,
            left: [
              { num: 13, type: 'ctx', text: 'pub fn open<P: AsRef<Path>>(path: P) -> io::Result<Self> {' },
              { num: 14, type: 'del', text: '    let data = std::fs::read(&path)?;' },
              { num: 15, type: 'ctx', text: '    let fanout = Self::read_fanout(&data);' },
            ],
            right: [
              { num: 13, type: 'ctx', text: 'pub fn open<P: AsRef<Path>>(path: P) -> io::Result<Self> {' },
              { num: 14, type: 'add', text: '    let file = File::open(&path)?;' },
              { num: 15, type: 'add', text: '    let mmap = unsafe { Mmap::map(&file)? };' },
              { num: 16, type: 'ctx', text: '    let fanout = Self::read_fanout(&mmap);' },
            ],
            threads: [
              {
                id: 'th-2',
                line: 15,
                author: 'maya-patel',
                time: '40m ago',
                body: 'Please document the safety invariant for `unsafe { Mmap::map(&file) }` (file must not be truncated externally).',
                resolved: false,
                replies: [],
              },
            ],
          },
        ],
      },
      {
        id: 419,
        title: 'fix(auth): rotate refresh tokens on 2FA challenge',
        description: 'Ensures single-use refresh tokens are rotated immediately after TOTP verification passes.',
        status: 'open',
        author: 'elena-vance',
        sourceBranch: 'fix/2fa-token-rotation',
        targetBranch: 'main',
        openedAt: 'yesterday',
        commentsCount: 2,
        commitsCount: 2,
        filesChangedCount: 3,
        additions: 64,
        deletions: 28,
        hasConflict: true,
        checksStatus: 'warning',
        checksPassed: 2,
        checksTotal: 3,
        reviewers: [
          { username: 'maya-patel', status: 'changes_requested' },
          { username: 'marcus-chen', status: 'pending' },
        ],
        timeline: [
          {
            id: 't419-1',
            author: 'maya-patel',
            time: '16h ago',
            body: 'Requesting a quick rebase against `main` to resolve the conflict in `src/auth/token.rs`.',
          },
        ],
        reviewFiles: [],
      },
      {
        id: 423,
        title: 'draft: add zstd packfile compression negotiation',
        description: 'WIP protocol handshake for zstd level-3 packfile streaming between `dev` CLI v2.5 and DEVORA servers.',
        status: 'draft',
        author: 'kenji-sato',
        sourceBranch: 'feat/zstd-negotiation',
        targetBranch: 'main',
        openedAt: '2d ago',
        commentsCount: 1,
        commitsCount: 4,
        filesChangedCount: 6,
        additions: 318,
        deletions: 14,
        hasConflict: false,
        checksStatus: 'passing',
        checksPassed: 3,
        checksTotal: 3,
        reviewers: [{ username: 'marcus-chen', status: 'pending' }],
        timeline: [],
        reviewFiles: [],
      },
      {
        id: 418,
        title: 'perf(store): memory-map fanout table in PackIndex',
        description: 'Eliminates heap allocation for pack index lookups on cold start.',
        status: 'closed',
        merged: true,
        author: 'marcus-chen',
        sourceBranch: 'feat/zero-copy-packfile',
        targetBranch: 'main',
        openedAt: '3d ago',
        commentsCount: 6,
        commitsCount: 5,
        filesChangedCount: 2,
        additions: 148,
        deletions: 19,
        hasConflict: false,
        checksStatus: 'passing',
        checksPassed: 3,
        checksTotal: 3,
        reviewers: [
          { username: 'elena-vance', status: 'approved' },
          { username: 'kenji-sato', status: 'approved' },
        ],
        timeline: [],
        reviewFiles: [],
      },
    ],
    issues: [
      {
        id: 94,
        title: 'Support split diff horizontal scroll sync',
        description: 'When inspecting wide Rust files in split diff mode, scrolling the base pane horizontally should keep the head pane aligned.',
        status: 'open',
        author: 'elena-vance',
        assignee: 'kenji-sato',
        priority: 'High',
        labels: ['High', 'UI'],
        milestone: 'v2.5',
        openedAt: '2d ago',
        timeline: [
          { id: 'i1', author: 'elena-vance', time: '2d ago', text: 'assigned kenji-sato' },
          { id: 'i2', author: 'kenji-sato', time: '1d ago', text: 'added milestone v2.5' },
          {
            id: 'i3',
            author: 'kenji-sato',
            time: '1d ago',
            comment: 'Reproduced on wide Rust files. Implementing synchronized `scrollLeft` listener with `requestAnimationFrame` guard.',
          },
        ],
      },
      {
        id: 91,
        title: 'Add zstd packfile compression negotiation',
        description: 'Allow `dev clone` and `dev fetch` clients to advertise `accept-zstd` capability during the HTTP/2 handshake.',
        status: 'open',
        author: 'marcus-chen',
        assignee: 'marcus-chen',
        priority: 'Medium',
        labels: ['Enhancement'],
        milestone: 'v2.5',
        openedAt: '5d ago',
        timeline: [
          { id: 'i4', author: 'marcus-chen', time: '5d ago', text: 'added label Enhancement' },
          { id: 'i5', author: 'elena-vance', time: '4d ago', text: 'linked PR #423' },
        ],
      },
      {
        id: 88,
        title: 'Document signed commit enforcement for org owners',
        description: 'Update the branch protection guide with Ed25519 commit signing examples using `dev commit -S`.',
        status: 'open',
        author: 'maya-patel',
        assignee: 'elena-vance',
        priority: 'Low',
        labels: ['Docs', 'Security'],
        milestone: 'v2.4.1',
        openedAt: '1w ago',
        timeline: [
          { id: 'i6', author: 'maya-patel', time: '1w ago', text: 'opened this issue' },
        ],
      },
      {
        id: 79,
        title: 'Fix pack checksum verification on big-endian targets',
        description: 'Resolved byte-order mismatch when computing SHA-1 trailer checksums.',
        status: 'closed',
        author: 'kenji-sato',
        assignee: 'marcus-chen',
        priority: 'High',
        labels: ['Bug'],
        milestone: 'v2.4',
        openedAt: '2w ago',
        timeline: [
          { id: 'i7', author: 'marcus-chen', time: '12d ago', text: 'closed via commit 3f1c77a' },
        ],
      },
    ],
    protection: {
      requireReviews: true,
      requireStatusChecks: true,
      requireSignedCommits: false,
      blockForcePushes: true,
    },
    webhooks: [
      {
        id: 'wh-1',
        url: 'https://ci.helixdb.dev/hooks/devora',
        events: ['push', 'pull_request'],
        status: 'Active',
        lastDelivery: '14m ago',
      },
      {
        id: 'wh-2',
        url: 'https://alerts.devora.dev/slack/core-engine',
        events: ['issues', 'release'],
        status: 'Active',
        lastDelivery: '4h ago',
      },
    ],
  },
  {
    id: 'repo-web',
    owner: 'devora-core',
    name: 'web-client',
    description: 'React interface and surgical code diffing client for DEVORA.',
    visibility: 'private',
    language: 'TypeScript',
    languageColor: '#3178C6',
    stars: 84,
    forks: 19,
    watchers: 18,
    starred: true,
    watching: true,
    defaultBranch: 'main',
    tagsCount: 16,
    license: 'Apache-2.0',
    release: 'v2.4.0',
    updated: '2h ago',
    totalCommits: 964,
    pinned: true,
    contributors: ['elena-vance', 'kenji-sato'],
    topics: ['react', 'tailwind', 'diff-viewer', 'vite'],
    files: INITIAL_FILES_WEB,
    readmeTitle: 'DEVORA Web Client',
    readmeDesc: 'Fast, low-glare React interface powering DEVORA repository browsing, commit inspection, and inline code review.',
    readmeCmd: 'dev clone https://devora.dev/devora-core/web-client.dev && npm install && npm run dev',
    branches: [
      {
        name: 'main',
        isDefault: true,
        protected: true,
        lastCommitHash: '7c2e19d',
        lastCommitMsg: 'feat: wire ThemeProvider and route transitions',
        author: 'elena-vance',
        updated: '2h ago',
        ahead: 0,
        behind: 0,
        status: 'active',
        color: 'primary',
      },
      {
        name: 'feat/split-scroll-sync',
        isDefault: false,
        protected: false,
        lastCommitHash: '5b4a10c',
        lastCommitMsg: 'fix: prevent scroll feedback loop in split diff',
        author: 'kenji-sato',
        updated: '6h ago',
        ahead: 1,
        behind: 0,
        status: 'active',
        color: 'success',
      },
    ],
    commits: [
      {
        hash: '7c2e19d',
        fullHash: '7c2e19d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0',
        message: 'feat: wire ThemeProvider and route transitions',
        author: 'elena-vance',
        branch: 'main',
        timestamp: '2 hours ago',
        filesChanged: 3,
        additions: 88,
        deletions: 12,
        verified: true,
        file: 'src/App.jsx',
        hunkHeader: '@@ -1,6 +1,8 @@',
        unified: [
          { type: 'add', oldLine: null, newLine: 1, text: "import { ThemeProvider } from './context/ThemeContext';" },
          { type: 'ctx', oldLine: 2, newLine: 2, text: 'export default function App() {' },
          { type: 'add', oldLine: null, newLine: 3, text: '  return <ThemeProvider>...</ThemeProvider>;' },
        ],
      },
    ],
    pullRequests: [
      {
        id: 189,
        title: 'fix(auth): rotate refresh tokens on 2FA challenge',
        description: 'Handles 401 refresh rotation gracefully on concurrent API calls.',
        status: 'open',
        author: 'elena-vance',
        sourceBranch: 'fix/2fa-token-rotation',
        targetBranch: 'main',
        openedAt: 'yesterday',
        commentsCount: 3,
        commitsCount: 2,
        filesChangedCount: 2,
        additions: 46,
        deletions: 18,
        hasConflict: true,
        checksStatus: 'warning',
        checksPassed: 1,
        checksTotal: 2,
        reviewers: [{ username: 'kenji-sato', status: 'pending' }],
        timeline: [],
        reviewFiles: [],
      },
    ],
    issues: [
      {
        id: 94,
        title: 'Support split diff horizontal scroll sync',
        description: 'Keep left and right horizontal scrollbars synchronized on wide files.',
        status: 'open',
        author: 'elena-vance',
        assignee: 'elena-vance',
        priority: 'High',
        labels: ['High', 'UI'],
        milestone: 'v2.5',
        openedAt: '2d ago',
        timeline: [
          { id: 'wi-1', author: 'elena-vance', time: '2d ago', text: 'created issue' },
        ],
      },
    ],
    protection: {
      requireReviews: true,
      requireStatusChecks: true,
      requireSignedCommits: true,
      blockForcePushes: true,
    },
    webhooks: [
      {
        id: 'wh-w1',
        url: 'https://deploy.devora.dev/hooks/web-client',
        events: ['push'],
        status: 'Active',
        lastDelivery: '2h ago',
      },
    ],
  },
  {
    id: 'repo-planner',
    owner: 'helixdb',
    name: 'query-planner',
    description: 'Cost-based SQL & vector index query optimizer written in Go.',
    visibility: 'private',
    language: 'Go',
    languageColor: '#00ADD8',
    stars: 312,
    forks: 41,
    watchers: 27,
    starred: false,
    watching: false,
    defaultBranch: 'main',
    tagsCount: 11,
    license: 'BSD-3-Clause',
    release: 'v1.8.2',
    updated: '1d ago',
    totalCommits: 538,
    pinned: false,
    contributors: ['elena-vance', 'david-kim', 'kenji-sato'],
    topics: ['go', 'sql', 'optimizer', 'hnsw'],
    files: INITIAL_FILES_WEB,
    readmeTitle: 'HelixDB Query Planner',
    readmeDesc: 'Cost-based query planner supporting hybrid SQL predicates and approximate nearest neighbor vector scans.',
    readmeCmd: 'dev clone https://devora.dev/helixdb/query-planner.dev && go test ./...',
    branches: [
      {
        name: 'main',
        isDefault: true,
        protected: true,
        lastCommitHash: 'aa12f9c',
        lastCommitMsg: 'perf(hnsw): reduce lock contention during build',
        author: 'david-kim',
        updated: '1d ago',
        ahead: 0,
        behind: 0,
        status: 'active',
        color: 'primary',
      },
    ],
    commits: [
      {
        hash: 'aa12f9c',
        fullHash: 'aa12f9c1234567890abcdef1234567890abcdef1',
        message: 'perf(hnsw): reduce lock contention during build',
        author: 'david-kim',
        branch: 'main',
        timestamp: '1 day ago',
        filesChanged: 2,
        additions: 94,
        deletions: 41,
        verified: true,
        file: 'planner/hnsw.go',
        hunkHeader: '@@ -62,4 +62,5 @@ func (idx *HNSW) Insert(vec []float32) {',
        unified: [
          { type: 'del', oldLine: 62, newLine: null, text: 'idx.mu.Lock()' },
          { type: 'add', oldLine: null, newLine: 62, text: 'idx.shardLock(vec).Lock()' },
          { type: 'ctx', oldLine: 63, newLine: 63, text: 'defer idx.unlock()' },
        ],
      },
    ],
    pullRequests: [],
    issues: [],
    protection: {
      requireReviews: true,
      requireStatusChecks: true,
      requireSignedCommits: false,
      blockForcePushes: true,
    },
    webhooks: [],
  },
  {
    id: 'repo-fastdiff',
    owner: 'elena-vance',
    name: 'fast-diff',
    description: 'SIMD-accelerated Myers & Patience diff library for high-throughput code reviews.',
    visibility: 'public',
    language: 'Rust',
    languageColor: '#DEA584',
    stars: 618,
    forks: 54,
    watchers: 22,
    starred: true,
    watching: false,
    defaultBranch: 'main',
    tagsCount: 9,
    license: 'MIT',
    release: 'v1.3.0',
    updated: '4d ago',
    totalCommits: 214,
    pinned: true,
    contributors: ['elena-vance', 'marcus-chen'],
    topics: ['rust', 'diff', 'simd', 'algorithms'],
    files: INITIAL_FILES_ENGINE,
    readmeTitle: 'fast-diff',
    readmeDesc: 'Ultra-fast Myers and Patience diffing with AVX2 and NEON line hashing.',
    readmeCmd: 'dev clone https://devora.dev/elena-vance/fast-diff.dev && cargo bench',
    branches: [
      {
        name: 'main',
        isDefault: true,
        protected: false,
        lastCommitHash: 'c3d4e5f',
        lastCommitMsg: 'feat: add NEON line hashing for Apple Silicon',
        author: 'elena-vance',
        updated: '4d ago',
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
  },
];

export const INITIAL_ORGS = {
  'devora-core': {
    slug: 'devora-core',
    name: 'devora-core',
    displayName: 'DEVORA Core Engineering',
    description: 'Core storage engine, web client, CLI, and security infrastructure powering DEVORA.',
    location: 'Distributed · San Francisco / Tokyo / London',
    website: 'https://devora.dev',
    verified: true,
    reposCount: 18,
    teams: [
      {
        id: 'tm-1',
        name: 'Core Storage Maintainers',
        membersCount: 6,
        repos: 'devora-core/engine',
        permission: 'Admin',
        description: 'Owns packfile storage, delta compression, and object indexing.',
      },
      {
        id: 'tm-2',
        name: 'Web Frontend Engineers',
        membersCount: 9,
        repos: 'devora-core/web-client',
        permission: 'Write',
        description: 'Maintains the React UI, diff viewer, and accessibility standards.',
      },
      {
        id: 'tm-3',
        name: 'Security Auditors',
        membersCount: 3,
        repos: 'All repositories',
        permission: 'Read',
        description: 'Reviews auth changes, token rotation, and supply-chain checks.',
      },
      {
        id: 'tm-4',
        name: 'CLI & Transport',
        membersCount: 5,
        repos: 'devora-core/engine, devora-core/dev-cli',
        permission: 'Write',
        description: 'Develops the `dev` command-line tool and HTTP/2 transport layer.',
      },
    ],
    members: [
      { username: 'elena-vance', role: 'Owner', team: 'Core Storage Maintainers' },
      { username: 'marcus-chen', role: 'Maintainer', team: 'Core Storage Maintainers' },
      { username: 'kenji-sato', role: 'Maintainer', team: 'Web Frontend Engineers' },
      { username: 'maya-patel', role: 'Admin', team: 'Security Auditors' },
    ],
  },
  helixdb: {
    slug: 'helixdb',
    name: 'helixdb',
    displayName: 'HelixDB Engineering',
    description: 'Cloud-native distributed SQL and vector search database built for AI workloads.',
    location: 'San Francisco & Austin',
    website: 'https://helixdb.dev',
    verified: true,
    reposCount: 9,
    teams: [
      {
        id: 'tm-h1',
        name: 'Query Optimizer',
        membersCount: 4,
        repos: 'helixdb/query-planner',
        permission: 'Admin',
        description: 'Cost-based optimizer and vector HNSW execution engine.',
      },
      {
        id: 'tm-h2',
        name: 'Reliability & SRE',
        membersCount: 3,
        repos: 'All repositories',
        permission: 'Write',
        description: 'Kubernetes operators, telemetry, and backup automation.',
      },
    ],
    members: [
      { username: 'elena-vance', role: 'Owner', team: 'Query Optimizer' },
      { username: 'david-kim', role: 'Maintainer', team: 'Query Optimizer' },
      { username: 'kenji-sato', role: 'Member', team: 'Reliability & SRE' },
    ],
  },
};

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'n-1',
    type: 'review',
    title: 'Review requested on PR #421: stream delta objects over HTTP/2',
    meta: 'devora-core/engine · @marcus-chen requested your review',
    time: '25m ago',
    read: false,
    link: '/devora-core/engine/pulls/421/review',
    cta: 'Review',
  },
  {
    id: 'n-2',
    type: 'issue',
    title: 'Assigned to Issue #94: Support split diff horizontal scroll sync',
    meta: 'devora-core/web-client · Mentioned by @kenji-sato',
    time: '2h ago',
    read: false,
    link: '/devora-core/web-client/issues',
    cta: 'View',
  },
  {
    id: 'n-3',
    type: 'mention',
    title: 'Security note on PR #419: rotate refresh tokens on 2FA challenge',
    meta: 'devora-core/engine · @maya-patel requested changes',
    time: '6h ago',
    read: false,
    link: '/devora-core/engine/pulls',
    cta: 'Open PR',
  },
  {
    id: 'n-4',
    type: 'org',
    title: 'Invitation to join organization HelixDB Engineering',
    meta: 'Organizations · Accepted yesterday',
    time: '1d ago',
    read: true,
    link: '/orgs/helixdb',
    cta: 'Open',
  },
  {
    id: 'n-5',
    type: 'release',
    title: 'Release v2.4.0 published for devora-core/engine',
    meta: 'devora-core/engine · Zero-copy packfile streaming enabled',
    time: '2d ago',
    read: true,
    link: '/devora-core/engine',
    cta: 'View repo',
  },
];

export const INITIAL_SSH_KEYS = [
  {
    id: 'key-1',
    title: 'MacBook Pro M4 (Ed25519)',
    fingerprint: 'SHA256:9xK2mP7qL4vR8wN1zT5yB3cF6hJ0dE2a',
    added: 'Added Jan 14, 2026',
    lastUsed: '14m ago',
    status: 'Active',
  },
  {
    id: 'key-2',
    title: 'Linux Workstation (YubiKey FIDO2)',
    fingerprint: 'SHA256:4pL8nQ2wM6xK1vR9tZ3bY7cD5fG0hJ4e',
    added: 'Added Sep 03, 2025',
    lastUsed: '2d ago',
    status: 'Active',
  },
];

export const INITIAL_TOKENS = [
  {
    id: 'tok-1',
    name: 'dev-cli-laptop',
    scope: 'repo:write, read:org',
    expires: 'Expires Jun 2027',
    lastUsed: '2h ago',
  },
  {
    id: 'tok-2',
    name: 'helixdb-ci-runner',
    scope: 'repo:read',
    expires: 'Expires Dec 2027',
    lastUsed: '14m ago',
  },
];

export const RECENT_ACTIVITY = [
  {
    id: 'act-1',
    user: 'marcus-chen',
    action: 'pushed 3 commits to',
    target: 'main',
    repo: 'devora-core/engine',
    link: '/devora-core/engine/commits',
    time: '14 minutes ago',
    tone: 'primary',
  },
  {
    id: 'act-2',
    user: 'kenji-sato',
    action: 'approved pull request',
    target: '#418',
    repo: 'devora-core/engine',
    link: '/devora-core/engine/pulls',
    time: '1 hour ago',
    tone: 'primary',
  },
  {
    id: 'act-3',
    user: 'elena-vance',
    action: 'tagged release',
    target: 'v2.4.0',
    repo: 'devora-core/engine',
    link: '/devora-core/engine',
    time: '4 hours ago',
    tone: 'success',
  },
  {
    id: 'act-4',
    user: 'maya-patel',
    action: 'opened security review on',
    target: '#419',
    repo: 'devora-core/engine',
    link: '/devora-core/engine/pulls',
    time: '6 hours ago',
    tone: 'warning',
  },
];

/**
 * Generates deterministic 224-cell (32 weeks x 7 days) contribution heatmap data.
 */
export function generateHeatmapData(seed = 1) {
  const cells = [];
  const months = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (let i = 0; i < 224; i++) {
    const hash = (i * 7 * seed + (i % 5) * 3 + seed * 11) % 13;
    let level = 0;
    let count = 0;
    if (hash === 0 || hash === 12) {
      level = 3;
      count = 9 + (i % 6);
    } else if (hash % 4 === 0) {
      level = 2;
      count = 4 + (i % 5);
    } else if (hash % 2 === 0) {
      level = 1;
      count = 1 + (i % 3);
    }
    const month = months[Math.floor((i / 224) * months.length)];
    const day = (i % 28) + 1;
    cells.push({
      id: i,
      level,
      count,
      date: `${month} ${day}, 2026`,
    });
  }
  return cells;
}

/**
 * Flattens a repository's nested file tree into an array of file objects.
 */
export function flattenFiles(tree = []) {
  const result = [];
  for (const node of tree) {
    if (node.type === 'file') {
      result.push(node);
    } else if (node.children) {
      result.push(...flattenFiles(node.children));
    }
  }
  return result;
}
