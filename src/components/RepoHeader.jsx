import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';

export default function RepoHeader({ repo }) {
  const location = useLocation();
  const { toggleRepoAction } = useApp();

  if (!repo) return null;

  const base = `/${repo.owner}/${repo.name}`;
  const path = location.pathname;

  const openIssues = repo.issues.filter((i) => i.status === 'open').length;
  const openPrs = repo.pullRequests.filter((p) => p.status === 'open').length;

  const tabs = [
    { label: 'Code', icon: 'code', to: base, match: path === base || path.startsWith(`${base}/code`) },
    { label: 'Issues', icon: 'adjust', to: `${base}/issues`, count: openIssues, match: path.startsWith(`${base}/issues`) },
    { label: 'Pull Requests', icon: 'call_merge', to: `${base}/pulls`, count: openPrs, match: path.startsWith(`${base}/pulls`) },
    { label: 'Commits', icon: 'history', to: `${base}/commits`, match: path.startsWith(`${base}/commits`) },
    { label: 'Branches', icon: 'account_tree', to: `${base}/branches`, match: path.startsWith(`${base}/branches`) },
    { label: 'Settings', icon: 'settings', to: `${base}/settings`, match: path.startsWith(`${base}/settings`) },
  ];

  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md">
        <div className="flex flex-wrap items-center gap-sm">
          <span className="material-symbols-outlined text-headline-md text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">
            folder_code
          </span>
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            <Link to={`/orgs/${repo.owner}`} className="text-light-primary dark:text-dark-primary hover:underline">
              {repo.owner}
            </Link>{' '}
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">/</span>{' '}
            <Link to={base} className="hover:underline">
              {repo.name}
            </Link>
          </h1>
          <span className="px-sm py-xs rounded-full border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant capitalize">
            {repo.visibility}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          <button
            type="button"
            onClick={() => toggleRepoAction(repo.owner, repo.name, 'watch')}
            className={`inline-flex items-center gap-xs px-md py-xs rounded border font-label text-label-md tabular-nums transition-colors ${
              repo.watching
                ? 'bg-light-primary/10 dark:bg-dark-primary/15 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                : 'bg-light-surface-secondary dark:bg-dark-surface-secondary border-light-outline dark:border-dark-outline hover:border-light-primary dark:hover:border-dark-primary'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">visibility</span>
            <span>{repo.watching ? 'Watching' : 'Watch'}</span>
            <span className="px-xs rounded bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
              {repo.watchers}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleRepoAction(repo.owner, repo.name, 'fork')}
            className="inline-flex items-center gap-xs px-md py-xs rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline hover:border-light-primary dark:hover:border-dark-primary font-label text-label-md tabular-nums transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">fork_right</span>
            <span>Fork</span>
            <span className="px-xs rounded bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
              {repo.forks}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleRepoAction(repo.owner, repo.name, 'star')}
            className={`inline-flex items-center gap-xs px-md py-xs rounded border font-label text-label-md tabular-nums transition-colors ${
              repo.starred
                ? 'bg-light-warning-subtle dark:bg-dark-warning-subtle border-light-warning dark:border-dark-warning text-light-warning dark:text-dark-warning'
                : 'bg-light-surface-secondary dark:bg-dark-surface-secondary border-light-outline dark:border-dark-outline hover:border-light-warning dark:hover:border-dark-warning'
            }`}
          >
            <span
              className={`material-symbols-outlined text-title-md text-light-warning dark:text-dark-warning ${repo.starred ? 'filled' : ''}`}
              aria-hidden="true"
            >
              star
            </span>
            <span>{repo.starred ? 'Starred' : 'Star'}</span>
            <span className="px-xs rounded bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
              {repo.stars.toLocaleString()}
            </span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Repository sections"
        className="flex items-center gap-xs border-b border-light-outline dark:border-dark-outline overflow-x-auto"
      >
        {tabs.map((tab) => (
          <Link
            key={tab.label}
            to={tab.to}
            className={`inline-flex items-center gap-sm px-md py-md border-b-2 font-label text-label-lg whitespace-nowrap transition-colors ${
              tab.match
                ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {tab.icon}
            </span>
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span className="px-xs rounded-full bg-light-surface-secondary dark:bg-dark-surface-secondary text-label-sm tabular-nums">
                {tab.count}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}
