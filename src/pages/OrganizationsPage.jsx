import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import { useApp } from '../context/AppContext';

export default function OrganizationsPage() {
  const { org: orgSlug } = useParams();
  const { orgs, inviteOrgMember } = useApp();
  const org = orgs[orgSlug] || orgs['devora-core'];
  const otherOrgs = Object.values(orgs);

  const [showInvite, setShowInvite] = useState(false);
  const [inviteUser, setInviteUser] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');

  const handleInvite = (e) => {
    e.preventDefault();
    if (!inviteUser.trim()) return;
    inviteOrgMember(org.slug, inviteUser, inviteRole);
    setInviteUser('');
    setShowInvite(false);
  };

  const permBadge = (perm) => {
    if (perm === 'Admin') {
      return 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary';
    }
    if (perm === 'Write') {
      return 'bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success';
    }
    return 'border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant';
  };

  return (
    <AppLayout breadcrumb={`Organizations / ${org.slug}`}>
      <div className="flex flex-col gap-xl">
        {/* Org Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md border-b border-light-outline dark:border-dark-outline pb-lg">
          <div>
            <div className="flex flex-wrap items-center gap-sm mb-xs">
              {otherOrgs.map((o) => (
                <Link
                  key={o.slug}
                  to={`/orgs/${o.slug}`}
                  className={`px-sm py-0.5 rounded-full font-code text-code-sm border ${
                    o.slug === org.slug
                      ? 'border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary bg-light-primary/10 dark:bg-dark-primary/15'
                      : 'border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {o.slug}
                </Link>
              ))}
            </div>
            <h1 className="font-headline text-headline-lg flex items-center gap-sm">
              <span>{org.name}</span>
              {org.verified && (
                <span className="px-sm py-xs rounded-full bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success font-label text-label-sm">
                  Verified
                </span>
              )}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
              {org.description}
            </p>
          </div>
          <div className="flex items-center gap-sm shrink-0">
            <button
              type="button"
              onClick={() => setShowInvite((v) => !v)}
              className="px-md py-sm rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-md hover:border-light-primary dark:hover:border-dark-primary"
            >
              Invite member
            </button>
            <Link
              to="/new"
              className="px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90"
            >
              New repository
            </Link>
          </div>
        </div>

        {/* Inline Invite Member Form */}
        {showInvite && (
          <form
            onSubmit={handleInvite}
            className="bg-light-surface-card dark:bg-dark-surface-card border border-light-primary dark:border-dark-primary rounded-md p-lg flex flex-wrap items-end gap-md"
          >
            <label className="flex-1 min-w-[200px] flex flex-col gap-xs">
              <span className="font-label text-label-md">Username</span>
              <input
                type="text"
                required
                value={inviteUser}
                onChange={(e) => setInviteUser(e.target.value)}
                placeholder="@alex-rivera"
                className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-code text-code-sm focus:ring-0"
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md">Role</span>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-body text-body-sm focus:ring-0"
              >
                <option value="Member">Member</option>
                <option value="Maintainer">Maintainer</option>
                <option value="Admin">Admin</option>
              </select>
            </label>
            <button
              type="submit"
              className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-md"
            >
              Send invite
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
          {/* Teams & Repository Permissions */}
          <section className="lg:col-span-7 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
            <div className="px-lg py-md border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
              <h2 className="font-title text-title-md">Teams &amp; repository permissions</h2>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {org.teams.length} teams
              </span>
            </div>
            <div className="divide-y divide-light-outline dark:divide-dark-outline">
              {org.teams.map((team) => (
                <div key={team.id} className="px-lg py-md flex items-start justify-between gap-md">
                  <div className="min-w-0">
                    <p className="font-title text-title-md">{team.name}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {team.membersCount} members · <span className="font-code">{team.repos}</span>
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
                      {team.description}
                    </p>
                  </div>
                  <span
                    className={`px-sm py-xs rounded-full font-label text-label-sm shrink-0 ${permBadge(
                      team.permission
                    )}`}
                  >
                    {team.permission}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Organization Members List */}
          <section className="lg:col-span-5 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
            <div className="px-lg py-md border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
              <h2 className="font-title text-title-md">Members</h2>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {org.members.length} members
              </span>
            </div>
            <div className="divide-y divide-light-outline dark:divide-dark-outline">
              {org.members.map((m) => (
                <div key={m.username} className="px-lg py-md flex items-center justify-between gap-md">
                  <Link
                    to={`/profile/${m.username}`}
                    className="flex items-center gap-sm min-w-0 hover:text-light-primary dark:hover:text-dark-primary"
                  >
                    <Avatar username={m.username} size="md" />
                    <div className="min-w-0">
                      <p className="font-label text-label-md truncate">@{m.username}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {m.team}
                      </p>
                    </div>
                  </Link>
                  <span className="px-sm py-xs rounded-full border border-light-outline dark:border-dark-outline font-label text-label-sm shrink-0">
                    {m.role}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
