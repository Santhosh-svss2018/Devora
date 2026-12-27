import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { gitCloneUrl } from '../api';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import RepoHeader from '../components/RepoHeader';
import { useApp } from '../context/AppContext';

export default function RepoOverviewPage() {
  const { owner, repo: repoName } = useParams();
  const location = useLocation();
  const {
    getRepo,
    repos,
    showToast,
    fetchRepoTree,
    fetchRepoBlob,
    fetchRepoCommits,
    fetchRepoBranches,
    createBranch,
  } = useApp();
  const repo = getRepo(owner, repoName) || repos[0];

  const [branch, setBranch] = useState(location.state?.branch || repo.defaultBranch);
  const [cloneMode, setCloneMode] = useState('https');
  const [copied, setCopied] = useState(false);
  const [liveTree, setLiveTree] = useState(null);
  const [liveCommits, setLiveCommits] = useState(null);
  const [liveBranches, setLiveBranches] = useState(null);
  const [liveReadme, setLiveReadme] = useState(null);

  // New Branch modal state
  const [showNewBranchModal, setShowNewBranchModal] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchFrom, setNewBranchFrom] = useState(repo.defaultBranch);
  const [branchError, setBranchError] = useState('');
  const [creatingBranch, setCreatingBranch] = useState(false);

  useEffect(() => {
    setBranch(location.state?.branch || repo.defaultBranch);
    setNewBranchFrom(repo.defaultBranch);
  }, [repo.owner, repo.name, repo.defaultBranch, location.state?.branch]);

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    setBranchError('');
    setCreatingBranch(true);
    const res = await createBranch(repo.owner, repo.name, newBranchName, newBranchFrom);
    setCreatingBranch(false);
    if (!res.ok) {
      setBranchError(res.error || 'Could not create branch');
      return;
    }
    const createdName = res.branch?.name || newBranchName.trim();
    if (res.branches) setLiveBranches(res.branches);
    setBranch(createdName);
    setNewBranchName('');
    setShowNewBranchModal(false);
  };

  useEffect(() => {
    let active = true;
    if (!repo.isLive) {
      setLiveTree(null);
      setLiveCommits(null);
      setLiveBranches(null);
      setLiveReadme(null);
      return;
    }

    (async () => {
      const [treeRes, commitsRes, branchesRes, readmeRes] = await Promise.all([
        fetchRepoTree(repo.owner, repo.name, branch),
        fetchRepoCommits(repo.owner, repo.name, branch),
        fetchRepoBranches(repo.owner, repo.name),
        fetchRepoBlob(repo.owner, repo.name, 'README.md', branch),
      ]);
      if (!active) return;
      if (treeRes) setLiveTree(treeRes.tree || []);
      if (commitsRes) setLiveCommits(commitsRes.commits || []);
      if (branchesRes) setLiveBranches(branchesRes.branches || []);
      setLiveReadme(readmeRes?.content || null);
    })();

    return () => {
      active = false;
    };
  }, [repo.isLive, repo.owner, repo.name, branch, fetchRepoTree, fetchRepoCommits, fetchRepoBranches, fetchRepoBlob]);

  const displayedFiles = liveTree ?? repo.files;
  const displayedCommits = liveCommits ?? repo.commits;
  const displayedBranches = liveBranches ?? repo.branches;

  const cloneCommand =
    cloneMode === 'ssh'
      ? `dev clone dev@devora.dev:${repo.owner}/${repo.name}.git`
      : `dev clone ${repo.cloneUrl || gitCloneUrl(repo.owner, repo.name)}`;

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(cloneCommand).catch(() => {});
    }
    setCopied(true);
    showToast('Copied dev clone command to clipboard');
    setTimeout(() => setCopied(false), 1800);
  };

  const base = `/${repo.owner}/${repo.name}`;
  const latestCommit = displayedCommits[0];

  return (
    <AppLayout breadcrumb={`${repo.owner} / ${repo.name}`}>
      <div className="flex flex-col gap-lg">
        <RepoHeader repo={repo} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl">
          <div className="lg:col-span-9 flex flex-col gap-lg min-w-0">
            {/* Branch Dropdown & `dev clone` Box */}
            <div className="flex flex-wrap items-center justify-between gap-md">
              <div className="flex items-center gap-md flex-wrap">
                <div className="relative inline-flex items-center">
                  <span className="material-symbols-outlined absolute left-sm text-title-md pointer-events-none text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    account_tree
                  </span>
                  <select
                    aria-label="Select branch"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="pl-8 pr-8 py-1.5 rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-code text-code-sm focus:border-light-primary dark:focus:border-dark-primary focus:ring-0"
                  >
                    {displayedBranches.map((b) => (
                      <option key={b.name} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setNewBranchFrom(branch);
                    setBranchError('');
                    setShowNewBranchModal(true);
                  }}
                  className="inline-flex items-center gap-xs px-sm py-1.5 rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-sm hover:border-light-primary dark:hover:border-dark-primary"
                >
                  <span className="material-symbols-outlined text-title-md">add</span>
                  New branch
                </button>

                <Link
                  to={`${base}/branches`}
                  className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary tabular-nums"
                >
                  {displayedBranches.length} {displayedBranches.length === 1 ? 'branch' : 'branches'}
                </Link>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {repo.tagsCount} tags
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-xs bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded p-xs max-w-full">
                <button
                  type="button"
                  onClick={() => setCloneMode('https')}
                  className={`px-sm py-xs rounded font-label text-label-sm ${
                    cloneMode === 'https'
                      ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  HTTPS
                </button>
                <button
                  type="button"
                  onClick={() => setCloneMode('ssh')}
                  className={`px-sm py-xs rounded font-label text-label-sm ${
                    cloneMode === 'ssh'
                      ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  SSH
                </button>
                <input
                  type="text"
                  readOnly
                  aria-label="dev clone command"
                  value={cloneCommand}
                  className="min-w-0 flex-1 sm:w-72 px-sm py-xs bg-transparent border-0 font-code text-code-sm text-light-on-surface dark:text-dark-on-surface focus:ring-0"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-sm py-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90"
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>

            {/* File Browser Table */}
            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
              <div className="px-lg py-md bg-light-surface-sidebar dark:bg-dark-surface-secondary border-b border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-sm">
                <div className="flex items-center gap-sm min-w-0">
                  <Avatar username={latestCommit?.author || repo.contributors[0]} size="sm" />
                  <Link
                    to={`/profile/${latestCommit?.author || repo.contributors[0]}`}
                    className="font-label text-label-md hover:underline"
                  >
                    {latestCommit?.author || repo.contributors[0]}
                  </Link>
                  <Link
                    to={`${base}/commits`}
                    className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary truncate"
                  >
                    {latestCommit?.message || 'chore: initial commit'}
                  </Link>
                </div>
                <div className="flex items-center gap-md font-code text-code-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                  <Link to={`${base}/commits`} className="hover:text-light-primary dark:hover:text-dark-primary">
                    {latestCommit?.hash || 'a1b2c3d'}
                  </Link>
                  <span>{latestCommit?.timestamp || 'just now'}</span>
                  <Link to={`${base}/commits`} className="text-light-on-surface dark:text-dark-on-surface hover:underline">
                    {(liveCommits ? liveCommits.length : repo.totalCommits).toLocaleString()} commits
                  </Link>
                </div>
              </div>

              <div className="divide-y divide-light-outline dark:divide-dark-outline">
                {displayedFiles.length === 0 ? (
                  <div className="px-lg py-xl text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    This repository is empty. Run <code className="font-code">{cloneCommand}</code> to get started.
                  </div>
                ) : (
                  displayedFiles.map((item) => (
                    <Link
                      key={item.name}
                      to={`${base}/code`}
                      state={{
                        branch,
                        filePath: item.type === 'dir' ? item.children?.[0]?.path : item.path,
                      }}
                      className="px-lg py-sm grid grid-cols-12 items-center gap-md hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary transition-colors"
                    >
                      <div className="col-span-6 sm:col-span-4 flex items-center gap-sm min-w-0">
                        <span
                          className={`material-symbols-outlined text-title-md shrink-0 ${
                            item.type === 'dir'
                              ? 'text-light-primary dark:text-dark-primary filled'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                          aria-hidden="true"
                        >
                          {item.type === 'dir' ? 'folder' : 'description'}
                        </span>
                        <span className="font-code text-code-md truncate">
                          {item.type === 'dir' ? `${item.name}/` : item.name}
                        </span>
                      </div>
                      <span className="hidden sm:block sm:col-span-6 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {item.lastCommit}
                      </span>
                      <span className="col-span-6 sm:col-span-2 text-right font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {item.updated}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </div>

            {/* README.md Preview */}
            <article className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
              <div className="px-lg py-sm bg-light-surface-sidebar dark:bg-dark-surface-secondary border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
                <span className="font-code text-code-sm inline-flex items-center gap-xs">
                  <span className="material-symbols-outlined text-title-md">menu_book</span>
                  README.md
                </span>
                <Link
                  to={`${base}/code`}
                  state={{ branch, filePath: 'README.md' }}
                  className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                >
                  Open in Code Explorer
                </Link>
              </div>
              <div className="p-xl flex flex-col gap-md">
                {liveReadme ? (
                  <pre className="whitespace-pre-wrap font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    {liveReadme}
                  </pre>
                ) : (
                  <>
                    <h2 className="font-headline text-headline-md">{repo.readmeTitle}</h2>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose">
                      {repo.readmeDesc}
                    </p>
                    <pre className="p-md rounded bg-light-surface-sidebar dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-code text-code-sm overflow-x-auto text-light-primary dark:text-dark-primary">
                      $ {repo.readmeCmd}
                    </pre>
                  </>
                )}
              </div>
            </article>
          </div>

          {/* Right Sidebar: About & Contributors */}
          <aside className="lg:col-span-3 flex flex-col gap-lg">
            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-md">
              <h2 className="font-title text-title-md">About</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {repo.description}
              </p>
              {repo.topics?.length > 0 && (
                <div className="flex flex-wrap gap-xs">
                  {repo.topics.map((topic) => (
                    <span
                      key={topic}
                      className="px-sm py-0.5 rounded-full bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-label text-label-sm"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-xs pt-sm border-t border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="inline-flex items-center gap-xs">
                  <span className="material-symbols-outlined text-title-md">balance</span>
                  License: {repo.license}
                </span>
                <span className="inline-flex items-center gap-xs tabular-nums">
                  <span className="material-symbols-outlined text-title-md">sell</span>
                  Release: {repo.release}
                </span>
              </div>
            </div>

            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-md">
              <h2 className="font-title text-title-md">
                Contributors{' '}
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant font-normal tabular-nums">
                  {repo.contributors.length}
                </span>
              </h2>
              <div className="flex flex-wrap items-center gap-sm">
                {repo.contributors.map((u) => (
                  <Link key={u} to={`/profile/${u}`} title={`@${u}`}>
                    <Avatar username={u} size="md" className="hover:ring-2 hover:ring-light-primary dark:hover:ring-dark-primary" />
                  </Link>
                ))}
              </div>
            </div>

            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-sm">
              <h2 className="font-title text-title-md">Languages</h2>
              <div className="w-full h-2 rounded-full overflow-hidden flex bg-light-surface-secondary dark:bg-dark-surface-secondary">
                <div className="h-full" style={{ width: '82%', backgroundColor: repo.languageColor }} />
                <div className="h-full bg-light-primary dark:bg-dark-primary" style={{ width: '12%' }} />
                <div className="h-full bg-light-success dark:bg-dark-success" style={{ width: '6%' }} />
              </div>
              <div className="flex flex-wrap gap-md text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: repo.languageColor }} />
                  {repo.language} 82%
                </span>
                <span>TOML 12%</span>
                <span>Other 6%</span>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* New Branch Modal */}
      {showNewBranchModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-lg"
          role="dialog"
          aria-modal="true"
          aria-label="Create new branch"
          onClick={() => setShowNewBranchModal(false)}
        >
          <form
            onSubmit={handleCreateBranch}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-md shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm">Create a new branch</h2>
              <button
                type="button"
                onClick={() => setShowNewBranchModal(false)}
                aria-label="Close modal"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            {branchError && (
              <div className="p-sm rounded bg-light-danger-subtle dark:bg-dark-danger-subtle border border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger font-body text-body-sm">
                {branchError}
              </div>
            )}
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md">Branch name</span>
              <input
                type="text"
                required
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                placeholder="feat/my-feature"
                className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-code text-code-md focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md">Source branch</span>
              <select
                value={newBranchFrom}
                onChange={(e) => setNewBranchFrom(e.target.value)}
                className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-code text-code-sm focus:ring-0"
              >
                {displayedBranches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-sm pt-sm border-t border-light-outline dark:border-dark-outline">
              <button
                type="button"
                onClick={() => setShowNewBranchModal(false)}
                className="px-md py-sm rounded border border-light-outline dark:border-dark-outline font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingBranch}
                className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-md hover:opacity-90 disabled:opacity-60"
              >
                {creatingBranch ? 'Creating...' : 'Create branch'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppLayout>
  );
}
