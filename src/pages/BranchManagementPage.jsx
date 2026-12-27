import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import RepoHeader from '../components/RepoHeader';
import { useApp } from '../context/AppContext';

export default function BranchManagementPage() {
  const { owner, repo: repoName } = useParams();
  const { getRepo, repos, createBranch, deleteBranch, fetchRepoBranches } = useApp();
  const navigate = useNavigate();
  const repo = getRepo(owner, repoName) || repos[0];
  const base = `/${repo.owner}/${repo.name}`;

  const [liveBranches, setLiveBranches] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [branchName, setBranchName] = useState('');
  const [fromBranch, setFromBranch] = useState(repo.defaultBranch);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setFromBranch(repo.defaultBranch);
  }, [repo.owner, repo.name, repo.defaultBranch]);

  useEffect(() => {
    let active = true;
    if (!repo.isLive) {
      setLiveBranches(null);
      return;
    }
    fetchRepoBranches(repo.owner, repo.name).then((res) => {
      if (active && res?.branches) setLiveBranches(res.branches);
    });
    return () => {
      active = false;
    };
  }, [repo.isLive, repo.owner, repo.name, fetchRepoBranches]);

  const displayedBranches = liveBranches ?? repo.branches;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!branchName.trim()) return;
    setError('');
    setSubmitting(true);
    const res = await createBranch(repo.owner, repo.name, branchName, fromBranch);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not create branch');
      return;
    }
    if (res.branches) setLiveBranches(res.branches);
    const createdName = res.branch?.name || branchName.trim();
    setBranchName('');
    setShowNew(false);
    navigate(base, { state: { branch: createdName } });
  };

  return (
    <AppLayout breadcrumb={`${repo.owner} / ${repo.name} / Branches`}>
      <div className="flex flex-col gap-xl">
        <RepoHeader repo={repo} />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
          <div>
            <h2 className="font-headline text-headline-lg">Branches</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
              Switch locally with <code className="font-code text-light-primary dark:text-dark-primary">dev checkout -b &lt;branch&gt;</code>
            </p>
          </div>
          <div className="flex items-center gap-sm">
            <Link
              to={`${base}/pulls`}
              className="px-md py-sm rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-lg hover:border-light-primary dark:hover:border-dark-primary"
            >
              Compare branches
            </Link>
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              className="px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90"
            >
              New branch
            </button>
          </div>
        </div>

        {/* Inline New Branch Form */}
        {showNew && (
          <form
            onSubmit={handleCreate}
            className="bg-light-surface-card dark:bg-dark-surface-card border border-light-primary dark:border-dark-primary rounded-md p-lg flex flex-col gap-md"
          >
            {error && (
              <div className="p-sm rounded bg-light-danger-subtle dark:bg-dark-danger-subtle border border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger font-body text-body-sm">
                {error}
              </div>
            )}
            <div className="flex flex-wrap items-end gap-md">
              <label className="flex-1 min-w-[220px] flex flex-col gap-xs">
                <span className="font-label text-label-md">New branch name</span>
                <input
                  type="text"
                  required
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="feat/my-new-feature"
                  className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-code text-code-md focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
                />
              </label>
              <label className="min-w-[180px] flex flex-col gap-xs">
                <span className="font-label text-label-md">Source branch</span>
                <select
                  value={fromBranch}
                  onChange={(e) => setFromBranch(e.target.value)}
                  className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-code text-code-sm focus:ring-0"
                >
                  {displayedBranches.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-md hover:opacity-90 disabled:opacity-60"
              >
                {submitting ? 'Creating...' : 'Create branch'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setShowNew(false);
                }}
                className="px-md py-sm rounded border border-light-outline dark:border-dark-outline font-label text-label-md"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Live SVG Branch & Merge Topology Graph */}
        <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-md">
          <div className="flex items-center justify-between">
            <h3 className="font-title text-title-md">Branch &amp; merge graph</h3>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Live topology across {displayedBranches.length} active refs
            </span>
          </div>
          <div className="overflow-x-auto">
            <svg viewBox="0 0 800 135" className="w-full min-w-[600px] h-32" aria-label="Branching and merging topology visualization">
              <line x1="30" y1="35" x2="760" y2="35" className="stroke-light-primary dark:stroke-dark-primary" strokeWidth="2.5" />
              <path
                d="M 140 35 C 180 35, 180 75, 220 75 L 510 75 C 550 75, 550 35, 590 35"
                fill="none"
                className="stroke-light-success dark:stroke-dark-success"
                strokeWidth="2.5"
              />
              <path
                d="M 280 35 C 320 35, 320 112, 360 112 L 660 112"
                fill="none"
                className="stroke-light-warning dark:stroke-dark-warning"
                strokeWidth="2.5"
              />
              <circle cx="50" cy="35" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-primary dark:stroke-dark-primary" strokeWidth="2.5" />
              <circle cx="140" cy="35" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-primary dark:stroke-dark-primary" strokeWidth="2.5" />
              <circle cx="280" cy="35" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-primary dark:stroke-dark-primary" strokeWidth="2.5" />
              <circle cx="590" cy="35" r="7" className="fill-light-success dark:fill-dark-success" />
              <circle cx="720" cy="35" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-primary dark:stroke-dark-primary" strokeWidth="2.5" />
              <circle cx="240" cy="75" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-success dark:stroke-dark-success" strokeWidth="2.5" />
              <circle cx="480" cy="75" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-success dark:stroke-dark-success" strokeWidth="2.5" />
              <circle cx="380" cy="112" r="6" className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-warning dark:stroke-dark-warning" strokeWidth="2.5" />
              <circle cx="660" cy="112" r="6" className="fill-light-warning dark:fill-dark-warning" />
              <text x="40" y="18" className="fill-light-primary dark:fill-dark-primary font-code text-code-sm">
                {repo.defaultBranch} (default)
              </text>
              <text x="230" y="64" className="fill-light-success dark:fill-dark-success font-code text-code-sm">
                {repo.branches[1]?.name || 'feat/zero-copy-packfile'} (merged)
              </text>
              <text x="380" y="100" className="fill-light-warning dark:fill-dark-warning font-code text-code-sm">
                {repo.branches[2]?.name || 'fix/2fa-token-rotation'} (2 ahead)
              </text>
            </svg>
          </div>
        </section>

        {/* Branch Table */}
        <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-sidebar dark:bg-dark-surface-secondary border-b border-light-outline dark:border-dark-outline">
              <tr>
                <th className="px-lg py-sm font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Branch
                </th>
                <th className="px-lg py-sm font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Latest commit
                </th>
                <th className="px-lg py-sm font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Author
                </th>
                <th className="px-lg py-sm font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Updated
                </th>
                <th className="px-lg py-sm font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline dark:divide-dark-outline">
              {displayedBranches.map((b) => (
                <tr key={b.name} className="hover:bg-light-surface-secondary/50 dark:hover:bg-dark-surface-secondary/40">
                  <td className="px-lg py-md whitespace-nowrap">
                    <div className="flex items-center gap-sm">
                      <span
                        className={`font-code text-code-md ${
                          b.isDefault ? 'text-light-primary dark:text-dark-primary' : ''
                        }`}
                      >
                        {b.name}
                      </span>
                      {b.isDefault && (
                        <span className="px-sm py-xs rounded-full bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-sm">
                          Default
                        </span>
                      )}
                      {b.protected && (
                        <span className="px-sm py-xs rounded-full bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success font-label text-label-sm">
                          Protected
                        </span>
                      )}
                      {b.status === 'merged' && (
                        <span className="px-sm py-xs rounded-full bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-label text-label-sm">
                          Merged
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-lg py-md font-code text-code-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {b.lastCommitHash} — {b.lastCommitMsg}
                  </td>
                  <td className="px-lg py-md font-body text-body-sm whitespace-nowrap">
                    <Link to={`/profile/${b.author}`} className="hover:underline">
                      {b.author}
                    </Link>
                  </td>
                  <td className="px-lg py-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                    {b.updated}
                  </td>
                  <td className="px-lg py-md text-right whitespace-nowrap">
                    {b.isDefault ? (
                      <Link
                        to={`${base}/settings`}
                        className="px-sm py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                      >
                        Protection rules
                      </Link>
                    ) : (
                      <div className="inline-flex items-center gap-xs">
                        <button
                          type="button"
                          onClick={() => navigate(`${base}/pulls`, { state: { createFrom: b.name } })}
                          className="px-sm py-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90"
                        >
                          New PR
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBranch(repo.owner, repo.name, b.name)}
                          className="px-sm py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-danger dark:text-dark-danger hover:bg-light-danger-subtle dark:hover:bg-dark-danger-subtle"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </AppLayout>
  );
}
