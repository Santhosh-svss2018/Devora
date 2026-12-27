import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import DevoraLogo from '../components/DevoraLogo';
import { useTheme } from '../context/ThemeContext';

const FEATURES = [
  {
    icon: 'account_tree',
    tone: 'text-light-primary dark:text-dark-primary',
    title: 'Fast cloud hosting & branches',
    desc: 'Create, compare, protect, and merge branches with interactive topology graphs and zero-downtime dev SSH/HTTPS transport.',
  },
  {
    icon: 'rate_review',
    tone: 'text-light-success dark:text-dark-success',
    title: 'Precision code review',
    desc: 'Side-by-side and unified diffs, inline line-level threads, resolvable conversations, and explicit merge conflict markers.',
  },
  {
    icon: 'bug_report',
    tone: 'text-light-warning dark:text-dark-warning',
    title: 'Issues, milestones & releases',
    desc: 'Track bugs and feature work with priority labels, milestones, assignees, and automated semantic release tags.',
  },
];

const TESTIMONIALS = [
  {
    quote: '“Migrating our 140-repo monorepo ecosystem to DEVORA cut our code review turnaround time in half.”',
    username: 'elena-vance',
    name: 'Elena Vance',
    role: 'VP Engineering, HelixDB',
  },
  {
    quote: '“The split diff viewer and branch protection controls feel like they were designed by people who live in the dev CLI.”',
    username: 'marcus-chen',
    name: 'Marcus Chen',
    role: 'Principal Architect, LatticeOS',
  },
  {
    quote: '“Clean, fast, and zero visual noise. Our distributed team lives in DEVORA pull requests all day.”',
    username: 'kenji-sato',
    name: 'Kenji Sato',
    role: 'Staff Engineer, Kestrel Cloud',
  },
];

export default function LandingPage() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Top Marketing Navigation */}
      <header className="sticky top-0 z-30 border-b border-light-outline dark:border-dark-outline bg-light-surface-sidebar/95 dark:bg-dark-surface-sidebar/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-lg sm:px-xl h-16 flex items-center justify-between gap-lg">
          <div className="flex items-center gap-2xl">
            <Link to="/" className="flex items-center gap-sm rounded">
              <DevoraLogo />
            </Link>
            <nav aria-label="Primary" className="hidden md:flex items-center gap-xl">
              <a
                href="#workflow"
                className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
              >
                Workflow
              </a>
              <a
                href="#features"
                className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
              >
                Platform
              </a>
              <a
                href="#collaboration"
                className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
              >
                Collaboration
              </a>
              <a
                href="#security"
                className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
              >
                Security
              </a>
              <Link
                to="/devora-core/engine"
                className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
              >
                Explore
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-md">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline hover:bg-light-outline-subtle dark:hover:bg-dark-outline transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {isDark ? 'light_mode' : 'dark_mode'}
              </span>
            </button>
            <Link
              to="/auth"
              className="hidden sm:inline-flex items-center justify-center px-md py-sm rounded font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/auth#register"
              className="inline-flex items-center justify-center px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-light-outline dark:border-dark-outline py-section px-lg sm:px-xl">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-2xl items-center">
            <div className="lg:col-span-6 flex flex-col gap-lg">
              <div className="inline-flex items-center gap-sm self-start px-md py-xs rounded-full bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline">
                <span className="w-2 h-2 rounded-full bg-light-success dark:bg-dark-success" />
                <span className="font-code text-code-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  DEVORA v2.4 — Sub-millisecond dev packfiles
                </span>
              </div>
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-balance text-light-on-surface dark:text-dark-on-surface">
                Your Code. Your Workflow. Your Community.
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
                DEVORA is the cloud repository hosting and code collaboration platform built for high-velocity engineering teams. Powered by the custom{' '}
                <code className="font-code text-code-sm px-1.5 py-0.5 rounded bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-primary dark:text-dark-primary">
                  dev
                </code>{' '}
                CLI, host repositories, review diffs with surgical precision, and ship software without friction.
              </p>
              <div className="flex flex-wrap items-center gap-md pt-sm">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-sm px-xl py-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    rocket_launch
                  </span>
                  <span>Get Started</span>
                </Link>
                <Link
                  to="/devora-core/engine"
                  className="inline-flex items-center gap-sm px-xl py-md rounded bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline font-label text-label-lg hover:bg-light-outline-subtle dark:hover:bg-dark-outline transition-colors"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    folder_code
                  </span>
                  <span>Explore Repositories</span>
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-xl pt-md border-t border-light-outline dark:border-dark-outline">
                <div>
                  <p className="font-headline text-headline-sm tabular-nums">99.99%</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    dev SSH &amp; HTTPS uptime
                  </p>
                </div>
                <div>
                  <p className="font-headline text-headline-sm tabular-nums">18ms</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Median diff render
                  </p>
                </div>
                <div>
                  <p className="font-headline text-headline-sm tabular-nums">420k+</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Active repositories
                  </p>
                </div>
              </div>
            </div>

            {/* dev CLI Workflow Visualization Panel */}
            <div
              id="workflow"
              className="lg:col-span-6 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg overflow-hidden"
            >
              <div className="px-lg py-md bg-light-surface-sidebar dark:bg-dark-surface-secondary border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
                <div className="flex items-center gap-sm">
                  <span
                    className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                    aria-hidden="true"
                  >
                    terminal
                  </span>
                  <span className="font-code text-code-sm">devora-core/engine — main</span>
                </div>
                <span className="px-sm py-xs rounded-full bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success font-label text-label-sm">
                  Checks passing
                </span>
              </div>
              <div className="p-lg flex flex-col gap-lg">
                {/* Terminal preview using `dev` CLI */}
                <div className="bg-light-surface-sidebar dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-md p-md font-code text-code-sm flex flex-col gap-xs overflow-x-auto">
                  <div className="text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                    $ dev checkout -b feat/zero-copy-packfile
                  </div>
                  <div className="text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                    $ dev commit -m &quot;perf(store): mmap pack index lookups&quot;
                  </div>
                  <div className="text-light-success dark:text-dark-success whitespace-nowrap">
                    [feat/zero-copy-packfile 8f3a21c] 2 files changed, +148 -19
                  </div>
                  <div className="text-light-primary dark:text-dark-primary whitespace-nowrap">
                    $ dev push origin feat/zero-copy-packfile
                  </div>
                </div>

                {/* Branching SVG Topology Visualization */}
                <div className="bg-light-surface-sidebar dark:bg-dark-surface border border-light-outline dark:border-dark-outline rounded-md p-md">
                  <div className="flex items-center justify-between mb-sm">
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Branch &amp; merge topology
                    </span>
                    <span className="font-code text-code-sm text-light-primary dark:text-dark-primary">
                      PR #418 merged
                    </span>
                  </div>
                  <svg viewBox="0 0 520 110" className="w-full h-28" aria-label="Branch and merge graph">
                    <line
                      x1="24"
                      y1="32"
                      x2="496"
                      y2="32"
                      className="stroke-light-primary dark:stroke-dark-primary"
                      strokeWidth="2.5"
                    />
                    <path
                      d="M 110 32 C 145 32, 145 78, 185 78 L 340 78 C 380 78, 380 32, 415 32"
                      fill="none"
                      className="stroke-light-success dark:stroke-dark-success"
                      strokeWidth="2.5"
                    />
                    <circle cx="40" cy="32" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-primary dark:stroke-dark-primary" strokeWidth="2.5" />
                    <circle cx="110" cy="32" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-primary dark:stroke-dark-primary" strokeWidth="2.5" />
                    <circle cx="270" cy="32" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-primary dark:stroke-dark-primary" strokeWidth="2.5" />
                    <circle cx="415" cy="32" r="7" className="fill-light-success dark:fill-dark-success" />
                    <circle cx="485" cy="32" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-primary dark:stroke-dark-primary" strokeWidth="2.5" />
                    <circle cx="195" cy="78" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-success dark:stroke-dark-success" strokeWidth="2.5" />
                    <circle cx="270" cy="78" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-success dark:stroke-dark-success" strokeWidth="2.5" />
                    <circle cx="340" cy="78" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-success dark:stroke-dark-success" strokeWidth="2.5" />
                    <text x="30" y="16" className="fill-light-on-surface-variant dark:fill-dark-on-surface-variant font-code text-code-sm">
                      main
                    </text>
                    <text x="195" y="102" className="fill-light-success dark:fill-dark-success font-code text-code-sm">
                      feat/zero-copy-packfile
                    </text>
                    <text x="395" y="16" className="fill-light-on-surface dark:fill-dark-on-surface font-code text-code-sm">
                      8f3a21c
                    </text>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section id="features" className="py-section px-lg sm:px-xl border-b border-light-outline dark:border-dark-outline">
          <div className="max-w-7xl mx-auto">
            <div className="max-w-2xl mb-2xl">
              <h2 className="font-headline text-headline-lg mb-sm">
                Engineered for every stage of the software lifecycle
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Everything teams need to store source code, inspect history, review changes, and coordinate releases in one unified workspace.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg items-stretch">
              {FEATURES.map((feat) => (
                <article
                  key={feat.title}
                  className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-md hover:border-light-primary/60 dark:hover:border-dark-primary/60 transition-colors"
                >
                  <span className={`material-symbols-outlined text-headline-md ${feat.tone}`} aria-hidden="true">
                    {feat.icon}
                  </span>
                  <h3 className="font-title text-title-md">{feat.title}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {feat.desc}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Collaboration & Security Split */}
        <section
          id="collaboration"
          className="py-section px-lg sm:px-xl border-b border-light-outline dark:border-dark-outline bg-light-surface-sidebar dark:bg-dark-surface-sidebar"
        >
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-2xl">
            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-lg">
              <div className="flex items-center gap-sm">
                <span className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary" aria-hidden="true">
                  groups
                </span>
                <h2 className="font-headline text-headline-md">Built for team collaboration</h2>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Organize engineering groups with nested organizations, granular repository permissions, and real-time notification streams for mentions and review requests.
              </p>
              <div className="flex items-center gap-md pt-sm">
                <div className="flex -space-x-2">
                  <Avatar username="elena-vance" size="lg" className="ring-2 ring-light-surface-card dark:ring-dark-surface-card" />
                  <Avatar username="marcus-chen" size="lg" className="ring-2 ring-light-surface-card dark:ring-dark-surface-card" />
                  <Avatar username="kenji-sato" size="lg" className="ring-2 ring-light-surface-card dark:ring-dark-surface-card" />
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Role-based access for 10 to 10,000+ engineers
                </span>
              </div>
            </div>

            <div
              id="security"
              className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-lg"
            >
              <div className="flex items-center gap-sm">
                <span className="material-symbols-outlined text-headline-md text-light-success dark:text-dark-success" aria-hidden="true">
                  verified_user
                </span>
                <h2 className="font-headline text-headline-md">Enterprise-grade security</h2>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Enforce mandatory two-factor authentication, signed commits, branch protection rules, scoped personal access tokens, and hardware-backed SSH keys.
              </p>
              <div className="flex flex-wrap gap-sm pt-sm">
                {['Ed25519 SSH', 'TOTP 2FA', 'Protected Branches'].map((chip) => (
                  <span
                    key={chip}
                    className="px-md py-xs rounded border border-light-outline dark:border-dark-outline font-code text-code-sm"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="py-section px-lg sm:px-xl border-b border-light-outline dark:border-dark-outline">
          <div className="max-w-7xl mx-auto">
            <h2 className="font-headline text-headline-md mb-xl">Trusted by engineering leaders</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
              {TESTIMONIALS.map((t) => (
                <blockquote
                  key={t.username}
                  className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col justify-between gap-lg"
                >
                  <p className="font-body text-body-md">{t.quote}</p>
                  <footer className="flex items-center gap-md">
                    <Avatar username={t.username} size="xl" />
                    <div>
                      <p className="font-label text-label-md">{t.name}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {t.role}
                      </p>
                    </div>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-light-surface-sidebar dark:bg-dark-surface-sidebar py-2xl px-lg sm:px-xl">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-lg">
          <div className="flex items-center gap-sm">
            <span className="font-headline text-title-md">DEVORA</span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              — Code. Collaborate. Create.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-xl font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <Link to="/dashboard" className="hover:text-light-on-surface dark:hover:text-dark-on-surface">
              Dashboard
            </Link>
            <Link to="/devora-core/engine" className="hover:text-light-on-surface dark:hover:text-dark-on-surface">
              Repositories
            </Link>
            <Link to="/auth" className="hover:text-light-on-surface dark:hover:text-dark-on-surface">
              Sign in
            </Link>
            <span className="tabular-nums">© 2026 DEVORA Inc.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
