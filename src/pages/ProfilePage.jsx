import { Link, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import ContributionHeatmap from '../components/ContributionHeatmap';
import { useApp } from '../context/AppContext';

export default function ProfilePage() {
  const { username } = useParams();
  const { users, currentUser, repos, activity } = useApp();
  const profile = users[username] || currentUser;
  const isOwn = profile.username === currentUser.username;

  const pinnedRepos = repos.filter((r) => r.pinned || r.owner === profile.username).slice(0, 4);
  const seed = profile.username.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 7 + 1;

  return (
    <AppLayout breadcrumb={`@${profile.username}`}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2xl items-start">
        {/* Left Profile Column */}
        <aside className="lg:col-span-3 flex flex-col gap-lg">
          <Avatar username={profile.username} size="2xl" className="shadow-sm" />
          <div>
            <h1 className="font-headline text-headline-md">{profile.name}</h1>
            <p className="font-code text-code-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              @{profile.username}
            </p>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {profile.bio}
          </p>

          {isOwn && (
            <Link
              to="/settings"
              className="w-full text-center px-md py-sm rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-md hover:border-light-primary dark:hover:border-dark-primary"
            >
              Edit profile
            </Link>
          )}

          <div className="flex items-center gap-md font-body text-body-sm tabular-nums">
            <span>
              <strong className="text-light-on-surface dark:text-dark-on-surface">
                {profile.followers.toLocaleString()}
              </strong>{' '}
              followers
            </span>
            <span>
              <strong className="text-light-on-surface dark:text-dark-on-surface">
                {profile.following}
              </strong>{' '}
              following
            </span>
          </div>

          <div className="pt-md border-t border-light-outline dark:border-dark-outline flex flex-col gap-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="inline-flex items-center gap-xs">
              <span className="material-symbols-outlined text-title-md">location_on</span>
              {profile.location}
            </span>
            <span className="inline-flex items-center gap-xs">
              <span className="material-symbols-outlined text-title-md">mail</span>
              {profile.email}
            </span>
            <span className="inline-flex items-center gap-xs">
              <span className="material-symbols-outlined text-title-md">folder_code</span>
              {profile.publicRepos} public repositories
            </span>
            <span className="inline-flex items-center gap-xs">
              <span className="material-symbols-outlined text-title-md">calendar_month</span>
              {profile.joined}
            </span>
          </div>

          {profile.orgs?.length > 0 && (
            <div className="pt-md border-t border-light-outline dark:border-dark-outline flex flex-col gap-sm">
              <h2 className="font-title text-title-md">Organizations</h2>
              <div className="flex flex-wrap gap-xs">
                {profile.orgs.map((org) => (
                  <Link
                    key={org}
                    to={`/orgs/${org}`}
                    className="px-md py-xs rounded border border-light-outline dark:border-dark-outline bg-light-surface-card dark:bg-dark-surface-card font-code text-code-sm hover:border-light-primary dark:hover:border-dark-primary"
                  >
                    {org}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Right Content: Pinned Repos, Heatmap, Recent Activity */}
        <div className="lg:col-span-9 flex flex-col gap-xl min-w-0">
          <section className="flex flex-col gap-md">
            <h2 className="font-title text-title-md">Pinned repositories</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
              {pinnedRepos.map((repo) => (
                <Link
                  key={repo.id}
                  to={`/${repo.owner}/${repo.name}`}
                  className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col justify-between gap-md hover:border-light-primary dark:hover:border-dark-primary transition-colors"
                >
                  <div className="flex items-center justify-between gap-sm">
                    <span className="font-title text-title-md text-light-primary dark:text-dark-primary truncate">
                      {repo.owner}/{repo.name}
                    </span>
                    <span className="px-sm py-xs rounded-full border border-light-outline dark:border-dark-outline font-label text-label-sm capitalize shrink-0">
                      {repo.visibility}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {repo.description}
                  </p>
                  <div className="flex items-center gap-lg font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: repo.languageColor }}
                      />
                      {repo.language}
                    </span>
                    <span>{repo.stars.toLocaleString()} stars</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <ContributionHeatmap seed={seed} heading="1,284 contributions in 2026" />

          <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-md">
            <h2 className="font-title text-title-md">Recent activity</h2>
            <div className="flex flex-col gap-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activity.map((ev) => (
                <p key={ev.id}>
                  <span className="font-label text-light-on-surface dark:text-dark-on-surface">
                    {ev.user}
                  </span>{' '}
                  {ev.action}{' '}
                  <Link
                    to={ev.link}
                    className="font-code text-light-primary dark:text-dark-primary hover:underline"
                  >
                    {ev.target}
                  </Link>{' '}
                  in <span className="font-label text-light-on-surface dark:text-dark-on-surface">{ev.repo}</span> ·{' '}
                  {ev.time}
                </p>
              ))}
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
