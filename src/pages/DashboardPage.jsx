import { Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import ContributionHeatmap from '../components/ContributionHeatmap';
import { useApp } from '../context/AppContext';

export default function DashboardPage() {
  const { currentUser, repos, activity } = useApp();

  const recentRepos = repos.slice(0, 3);
  const openPrs = repos.flatMap((r) =>
    r.pullRequests
      .filter((p) => p.status === 'open')
      .map((p) => ({ ...p, owner: r.owner, repo: r.name }))
  );
  const assignedIssues = repos.flatMap((r) =>
    r.issues
      .filter((i) => i.status === 'open')
      .map((i) => ({ ...i, owner: r.owner, repo: r.name }))
  );

  return (
    <AppLayout>
      <div className="flex flex-col gap-xl">
        {/* Welcome & Quick Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md pb-lg border-b border-light-outline dark:border-dark-outline">
          <div>
            <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Overview / Developer Dashboard
            </p>
            <h1 className="font-headline text-headline-lg mt-xs">
              Welcome back, {currentUser.name.split(' ')[0]}
            </h1>
          </div>
          <Link
            to="/new"
            className="inline-flex items-center gap-sm px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 self-start sm:self-auto transition-opacity"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>Create repository</span>
          </Link>
        </div>

        {/* Recently Visited Repositories */}
        <section className="flex flex-col gap-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm">Recently visited repositories</h2>
            <Link
              to="/new"
              className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
            >
              + New repository
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
            {recentRepos.map((repo) => (
              <Link
                key={repo.id}
                to={`/${repo.owner}/${repo.name}`}
                className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col justify-between gap-md hover:border-light-primary dark:hover:border-dark-primary transition-colors"
              >
                <div className="flex items-start justify-between gap-sm">
                  <span className="font-title text-title-md text-light-primary dark:text-dark-primary break-all">
                    {repo.owner}/{repo.name}
                  </span>
                  <span className="px-sm py-xs rounded-full border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant capitalize shrink-0">
                    {repo.visibility}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {repo.description}
                </p>
                <div className="flex flex-wrap items-center gap-lg font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: repo.languageColor }} />
                    {repo.language}
                  </span>
                  <span>{repo.stars.toLocaleString()} stars</span>
                  <span>Updated {repo.updated}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 224-cell Interactive Contribution Heatmap */}
        <ContributionHeatmap seed={3} total={1284} />

        {/* Bottom Split: Open PRs, Assigned Issues, Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
          <div className="lg:col-span-7 flex flex-col gap-lg">
            {/* Open Pull Requests */}
            <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
              <div className="px-lg py-md border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
                <h2 className="font-title text-title-md">Open pull requests</h2>
                <Link
                  to="/devora-core/engine/pulls"
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="divide-y divide-light-outline dark:divide-dark-outline">
                {openPrs.slice(0, 3).map((pr) => (
                  <Link
                    key={`${pr.repo}-${pr.id}`}
                    to={
                      pr.reviewFiles?.length
                        ? `/${pr.owner}/${pr.repo}/pulls/${pr.id}/review`
                        : `/${pr.owner}/${pr.repo}/pulls`
                    }
                    className="px-lg py-md flex items-center justify-between gap-md hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors"
                  >
                    <div className="flex items-start gap-sm min-w-0">
                      <span
                        className={`material-symbols-outlined text-title-md mt-xs shrink-0 ${
                          pr.hasConflict
                            ? 'text-light-warning dark:text-dark-warning'
                            : 'text-light-success dark:text-dark-success'
                        }`}
                        aria-hidden="true"
                      >
                        {pr.hasConflict ? 'warning' : 'call_merge'}
                      </span>
                      <div className="min-w-0">
                        <p className="font-label text-label-lg truncate">{pr.title}</p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {pr.owner}/{pr.repo} #{pr.id} · opened {pr.openedAt} by @{pr.author}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-sm py-xs rounded-full font-label text-label-sm shrink-0 ${
                        pr.hasConflict
                          ? 'bg-light-warning-subtle dark:bg-dark-warning-subtle text-light-warning dark:text-dark-warning'
                          : 'bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success'
                      }`}
                    >
                      {pr.hasConflict ? 'Conflict' : 'Ready'}
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            {/* Assigned Issues */}
            <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
              <div className="px-lg py-md border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
                <h2 className="font-title text-title-md">Assigned issues</h2>
                <Link
                  to="/devora-core/engine/issues"
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="divide-y divide-light-outline dark:divide-dark-outline">
                {assignedIssues.slice(0, 3).map((issue) => (
                  <Link
                    key={`${issue.repo}-${issue.id}`}
                    to={`/${issue.owner}/${issue.repo}/issues`}
                    className="px-lg py-md flex items-center justify-between gap-md hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors"
                  >
                    <div className="flex items-start gap-sm min-w-0">
                      <span
                        className="material-symbols-outlined text-title-md text-light-success dark:text-dark-success mt-xs shrink-0"
                        aria-hidden="true"
                      >
                        adjust
                      </span>
                      <div className="min-w-0">
                        <p className="font-label text-label-lg truncate">{issue.title}</p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {issue.owner}/{issue.repo} #{issue.id} · {issue.priority} priority
                        </p>
                      </div>
                    </div>
                    <span className="px-sm py-xs rounded-full border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      {issue.milestone}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          </div>

          {/* Recent Activity Feed */}
          <section className="lg:col-span-5 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
            <div className="px-lg py-md border-b border-light-outline dark:border-dark-outline">
              <h2 className="font-title text-title-md">Recent activity</h2>
            </div>
            <div className="p-lg flex flex-col gap-lg">
              {activity.map((item) => (
                <div key={item.id} className="flex items-start gap-md">
                  <Avatar username={item.user} size="md" />
                  <div className="min-w-0">
                    <p className="font-body text-body-sm">
                      <Link
                        to={`/profile/${item.user}`}
                        className="font-label hover:text-light-primary dark:hover:text-dark-primary"
                      >
                        {item.user}
                      </Link>{' '}
                      {item.action}{' '}
                      <Link
                        to={item.link}
                        className={`font-code hover:underline ${
                          item.tone === 'success'
                            ? 'text-light-success dark:text-dark-success'
                            : item.tone === 'warning'
                            ? 'text-light-warning dark:text-dark-warning'
                            : 'text-light-primary dark:text-dark-primary'
                        }`}
                      >
                        {item.target}
                      </Link>
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {item.repo} · {item.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
