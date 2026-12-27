import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import RepoHeader from '../components/RepoHeader';
import { useApp } from '../context/AppContext';

export default function RepoSettingsPage() {
  const { owner, repo: repoName } = useParams();
  const navigate = useNavigate();
  const {
    getRepo,
    repos,
    updateRepoSettings,
    addWebhook,
    deleteRepo,
    fetchCollaborators,
    addCollaborator,
    removeCollaborator,
  } = useApp();
  const repo = getRepo(owner, repoName) || repos[0];

  const [name, setName] = useState(repo.name);
  const [defaultBranch, setDefaultBranch] = useState(repo.defaultBranch);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Collaborators state
  const [collaborators, setCollaborators] = useState([]);
  const [collabUser, setCollabUser] = useState('');
  const [collabRole, setCollabRole] = useState('write');
  const [collabError, setCollabError] = useState('');
  const [collabBusy, setCollabBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (!repo.isLive) {
      setCollaborators([]);
      return;
    }
    fetchCollaborators(repo.owner, repo.name).then((res) => {
      if (active && res.ok) setCollaborators(res.collaborators || []);
    });
    return () => {
      active = false;
    };
  }, [repo.isLive, repo.owner, repo.name, fetchCollaborators]);

  const handleInviteCollab = async (e) => {
    e.preventDefault();
    if (!collabUser.trim()) return;
    setCollabError('');
    setCollabBusy(true);
    const res = await addCollaborator(repo.owner, repo.name, collabUser.trim(), collabRole);
    setCollabBusy(false);
    if (!res.ok) {
      setCollabError(res.error || 'Could not add collaborator');
      return;
    }
    setCollaborators(res.collaborators || []);
    setCollabUser('');
  };

  const handleRemoveCollab = async (username) => {
    setCollabError('');
    const res = await removeCollaborator(repo.owner, repo.name, username);
    if (!res.ok) {
      setCollabError(res.error || 'Could not remove collaborator');
      return;
    }
    setCollaborators(res.collaborators || []);
  };

  const handleSaveGeneral = (e) => {
    e.preventDefault();
    updateRepoSettings(repo.owner, repo.name, { name: name.trim() || repo.name, defaultBranch });
    if (name.trim() && name.trim() !== repo.name) {
      navigate(`/${repo.owner}/${name.trim()}/settings`);
    }
  };

  const handleAddWebhook = (e) => {
    e.preventDefault();
    if (!webhookUrl.trim()) return;
    addWebhook(repo.owner, repo.name, webhookUrl.trim(), ['push', 'pull_request']);
    setWebhookUrl('');
  };

  const handleToggleVisibility = () => {
    const nextVis = repo.visibility === 'public' ? 'private' : 'public';
    updateRepoSettings(repo.owner, repo.name, { visibility: nextVis });
  };

  const handleDelete = () => {
    deleteRepo(repo.owner, repo.name);
    navigate('/dashboard');
  };

  const inputClass =
    'px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-code text-code-md focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary';

  return (
    <AppLayout breadcrumb={`${repo.owner} / ${repo.name} / Settings`}>
      <div className="max-w-5xl mx-auto w-full flex flex-col gap-xl">
        <RepoHeader repo={repo} />

        <div>
          <h2 className="font-headline text-headline-lg">Repository settings</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
            Manage configuration, branch protections, webhooks, and visibility for{' '}
            <code className="font-code">
              {repo.owner}/{repo.name}
            </code>
            .
          </p>
        </div>

        {/* General & Default Branch */}
        <form
          onSubmit={handleSaveGeneral}
          className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-lg"
        >
          <h3 className="font-title text-title-md">General</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md">Repository name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md">Default branch</span>
              <select
                value={defaultBranch}
                onChange={(e) => setDefaultBranch(e.target.value)}
                className={inputClass}
              >
                {repo.branches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
                {!repo.branches.some((b) => b.name === 'develop') && (
                  <option value="develop">develop</option>
                )}
              </select>
            </label>
          </div>
          <div>
            <button
              type="submit"
              className="px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90"
            >
              Save general settings
            </button>
          </div>
        </form>

        {/* Collaborators & Access Control */}
        <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-md">
          <div>
            <h3 className="font-title text-title-md">Collaborators</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
              Grant <code className="font-code">read</code>, <code className="font-code">write</code>, or{' '}
              <code className="font-code">admin</code> access to other DEVORA users.
            </p>
          </div>

          {collabError && (
            <div className="p-sm rounded bg-light-danger-subtle dark:bg-dark-danger-subtle border border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger font-body text-body-sm">
              {collabError}
            </div>
          )}

          <form onSubmit={handleInviteCollab} className="flex flex-wrap items-end gap-sm">
            <label className="flex-1 min-w-[200px] flex flex-col gap-xs">
              <span className="font-label text-label-sm">Username or email</span>
              <input
                type="text"
                required
                value={collabUser}
                onChange={(e) => setCollabUser(e.target.value)}
                placeholder="e.g. elena-vance"
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-sm">Role</span>
              <select
                value={collabRole}
                onChange={(e) => setCollabRole(e.target.value)}
                className={inputClass}
              >
                <option value="read">read</option>
                <option value="write">write</option>
                <option value="admin">admin</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={collabBusy}
              className="px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-60"
            >
              {collabBusy ? 'Adding...' : 'Add collaborator'}
            </button>
          </form>

          <div className="divide-y divide-light-outline dark:divide-dark-outline border border-light-outline dark:border-dark-outline rounded-md">
            <div className="px-md py-sm flex items-center justify-between gap-sm bg-light-surface-sidebar dark:bg-dark-surface-secondary/50">
              <div className="flex items-center gap-sm">
                <Avatar username={repo.owner} size="sm" />
                <span className="font-code text-code-sm">@{repo.owner}</span>
              </div>
              <span className="px-sm py-0.5 rounded-full bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary font-label text-label-sm">
                owner
              </span>
            </div>
            {collaborators.length === 0 ? (
              <div className="px-md py-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No additional collaborators added yet.
              </div>
            ) : (
              collaborators.map((c) => (
                <div key={c.username} className="px-md py-sm flex items-center justify-between gap-sm">
                  <div className="flex items-center gap-sm min-w-0">
                    <Avatar username={c.username} size="sm" />
                    <div className="min-w-0">
                      <p className="font-code text-code-sm truncate">@{c.username}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {c.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-sm shrink-0">
                    <span className="px-sm py-0.5 rounded-full border border-light-outline dark:border-dark-outline font-label text-label-sm">
                      {c.role}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCollab(c.username)}
                      className="px-sm py-xs rounded border border-light-outline dark:border-dark-outline text-light-danger dark:text-dark-danger font-label text-label-sm hover:bg-light-danger-subtle dark:hover:bg-dark-danger-subtle"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Branch Protection & Webhooks */}
        <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-md">
          <h3 className="font-title text-title-md">Branch protection &amp; webhooks</h3>

          <label className="flex items-center justify-between gap-md py-xs cursor-pointer">
            <span className="font-body text-body-md">
              Require pull request reviews before merging to{' '}
              <code className="font-code text-code-sm">{repo.defaultBranch}</code>
            </span>
            <input
              type="checkbox"
              checked={repo.protection.requireReviews}
              onChange={(e) =>
                updateRepoSettings(repo.owner, repo.name, {
                  protection: { requireReviews: e.target.checked },
                })
              }
              className="rounded text-light-primary dark:text-dark-primary focus:ring-0"
            />
          </label>

          <label className="flex items-center justify-between gap-md py-xs border-t border-light-outline dark:border-dark-outline pt-md cursor-pointer">
            <span className="font-body text-body-md">
              Require status checks &amp; CI pipeline to pass before merge
            </span>
            <input
              type="checkbox"
              checked={repo.protection.requireStatusChecks}
              onChange={(e) =>
                updateRepoSettings(repo.owner, repo.name, {
                  protection: { requireStatusChecks: e.target.checked },
                })
              }
              className="rounded text-light-primary dark:text-dark-primary focus:ring-0"
            />
          </label>

          <label className="flex items-center justify-between gap-md py-xs border-t border-light-outline dark:border-dark-outline pt-md cursor-pointer">
            <span className="font-body text-body-md">
              Block force pushes via <code className="font-code text-code-sm">dev push --force</code>
            </span>
            <input
              type="checkbox"
              checked={repo.protection.blockForcePushes}
              onChange={(e) =>
                updateRepoSettings(repo.owner, repo.name, {
                  protection: { blockForcePushes: e.target.checked },
                })
              }
              className="rounded text-light-primary dark:text-dark-primary focus:ring-0"
            />
          </label>

          <div className="border-t border-light-outline dark:border-dark-outline pt-md flex flex-col gap-sm">
            <h4 className="font-label text-label-lg">Configured webhooks</h4>
            {repo.webhooks.map((wh) => (
              <div
                key={wh.id}
                className="flex flex-wrap items-center justify-between gap-sm p-sm rounded bg-light-surface-sidebar dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline"
              >
                <span className="font-code text-code-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                  {wh.url}
                </span>
                <span className="px-sm py-xs rounded-full bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success font-label text-label-sm">
                  {wh.status}
                </span>
              </div>
            ))}
            <form onSubmit={handleAddWebhook} className="flex flex-wrap items-center gap-sm pt-xs">
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://ci.example.com/hooks/devora"
                className={`${inputClass} flex-1 min-w-[220px] text-code-sm`}
              />
              <button
                type="submit"
                className="px-md py-sm rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-md hover:border-light-primary"
              >
                Add webhook
              </button>
            </form>
          </div>
        </section>

        {/* Danger Zone */}
        <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-danger dark:border-dark-danger rounded-md p-xl flex flex-col gap-md">
          <h3 className="font-title text-title-md text-light-danger dark:text-dark-danger">
            Danger zone
          </h3>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
            <div>
              <p className="font-label text-label-lg">Change repository visibility</p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Currently <strong className="capitalize">{repo.visibility}</strong>.{' '}
                {repo.visibility === 'public'
                  ? 'Anyone on DEVORA can view this repository.'
                  : 'Only collaborators can view this repository.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleVisibility}
              className="px-md py-sm rounded border border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger font-label text-label-md hover:bg-light-danger-subtle dark:hover:bg-dark-danger-subtle shrink-0"
            >
              {repo.visibility === 'public' ? 'Make private' : 'Make public'}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md border-t border-light-outline dark:border-dark-outline pt-md">
            <div>
              <p className="font-label text-label-lg">Delete this repository</p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Once deleted, there is no going back. Please be certain.
              </p>
            </div>
            {confirmDelete ? (
              <div className="flex items-center gap-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-md py-sm rounded border border-light-outline dark:border-dark-outline font-label text-label-md"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-md py-sm rounded bg-light-danger dark:bg-dark-danger text-light-on-danger dark:text-dark-on-danger font-label text-label-md"
                >
                  Confirm delete
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-md py-sm rounded bg-light-danger dark:bg-dark-danger text-light-on-danger dark:text-dark-on-danger font-label text-label-md hover:opacity-90 shrink-0"
              >
                Delete repository
              </button>
            )}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
