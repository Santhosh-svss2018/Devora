import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import RepoHeader from '../components/RepoHeader';
import { useApp } from '../context/AppContext';

export default function PullRequestsPage() {
  const { owner, repo: repoName } = useParams();
  const location = useLocation();
  const {
    getRepo,
    repos,
    fetchRepoPulls,
    fetchRepoBranches,
    fetchPullDiff,
    createPullRequest,
    mergePullRequest,
    updateReviewStatus,
    addPrComment,
  } = useApp();
  const repo = getRepo(owner, repoName) || repos[0];
  const base = `/${repo.owner}/${repo.name}`;

  const [livePulls, setLivePulls] = useState(null);
  const [liveBranches, setLiveBranches] = useState(null);
  const [view, setView] = useState(location.state?.createFrom ? 'create' : 'list');
  const [statusFilter, setStatusFilter] = useState('open');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(repo.pullRequests[0]?.number || repo.pullRequests[0]?.id || null);
  const [detailTab, setDetailTab] = useState('conversation');
  const [commentText, setCommentText] = useState('');

  // Live diff & merge feedback
  const [prDiff, setPrDiff] = useState(null);
  const [diffLoading, setDiffLoading] = useState(false);
  const [diffError, setDiffError] = useState('');
  const [merging, setMerging] = useState(false);
  const [conflictBanner, setConflictBanner] = useState('');
  const [mergeSuccessHash, setMergeSuccessHash] = useState('');

  // Create PR form state
  const [sourceBranch, setSourceBranch] = useState(
    location.state?.createFrom || repo.branches[1]?.name || repo.defaultBranch
  );
  const [targetBranch, setTargetBranch] = useState(repo.defaultBranch);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isDraft, setIsDraft] = useState(false);
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const displayedPulls = livePulls ?? repo.pullRequests;
  const displayedBranches = liveBranches ?? repo.branches;

  useEffect(() => {
    let active = true;
    if (!repo.isLive) {
      setLivePulls(null);
      setLiveBranches(null);
      return;
    }
    Promise.all([
      fetchRepoPulls(repo.owner, repo.name),
      fetchRepoBranches(repo.owner, repo.name),
    ]).then(([pullsRes, branchesRes]) => {
      if (!active) return;
      if (pullsRes?.pullRequests) {
        setLivePulls(pullsRes.pullRequests);
        if (!selectedId && pullsRes.pullRequests[0]) {
          setSelectedId(pullsRes.pullRequests[0].number || pullsRes.pullRequests[0].id);
        }
      }
      if (branchesRes?.branches) {
        setLiveBranches(branchesRes.branches);
        if (!location.state?.createFrom && branchesRes.branches.length > 1) {
          setSourceBranch(branchesRes.branches.find((b) => b.name !== repo.defaultBranch)?.name || branchesRes.branches[0].name);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [repo.isLive, repo.owner, repo.name, repo.defaultBranch, fetchRepoPulls, fetchRepoBranches]);

  const counts = useMemo(
    () => ({
      open: displayedPulls.filter((p) => p.status === 'open').length,
      closed: displayedPulls.filter((p) => p.status === 'closed' || p.merged).length,
      draft: displayedPulls.filter((p) => p.status === 'draft').length,
    }),
    [displayedPulls]
  );

  const filteredPrs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return displayedPulls.filter((pr) => {
      const matchesStatus =
        statusFilter === 'closed' ? pr.status === 'closed' || pr.merged : pr.status === statusFilter && !pr.merged;
      if (!matchesStatus) return false;
      if (q && !pr.title.toLowerCase().includes(q) && !String(pr.number || pr.id).includes(q)) return false;
      return true;
    });
  }, [displayedPulls, statusFilter, query]);

  const activePr =
    displayedPulls.find((p) => (p.number || p.id) === selectedId) || displayedPulls[0];
  const activePrNumber = activePr?.number || activePr?.id;

  // Load real diff whenever viewing a live PR detail
  useEffect(() => {
    let active = true;
    setConflictBanner('');
    setMergeSuccessHash(activePr?.mergeCommitHash || '');
    if (!repo.isLive || view !== 'detail' || !activePrNumber) {
      setPrDiff(null);
      setDiffError('');
      return;
    }
    setDiffLoading(true);
    setDiffError('');
    fetchPullDiff(repo.owner, repo.name, activePrNumber).then((res) => {
      if (!active) return;
      setDiffLoading(false);
      if (res.ok) {
        setPrDiff(res);
      } else {
        setDiffError(res.error || 'Could not load diff');
      }
    });
    return () => {
      active = false;
    };
  }, [repo.isLive, repo.owner, repo.name, view, activePrNumber, fetchPullDiff]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreateError('');
    setCreating(true);
    const res = await createPullRequest(repo.owner, repo.name, {
      title: title.trim(),
      description: description.trim(),
      sourceBranch,
      targetBranch,
      draft: isDraft,
    });
    setCreating(false);
    if (!res.ok) {
      setCreateError(res.error || 'Could not create pull request');
      return;
    }
    const created = res.pullRequest;
    setTitle('');
    setDescription('');
    setIsDraft(false);
    if (created) {
      setLivePulls((prev) =>
        prev ? [created, ...prev.filter((p) => (p.number || p.id) !== (created.number || created.id))] : [created]
      );
      setSelectedId(created.number || created.id);
    }
    setDetailTab('files');
    setView('detail');
  };

  const handleMerge = async () => {
    if (!activePr) return;
    setConflictBanner('');
    setMerging(true);
    const res = await mergePullRequest(repo.owner, repo.name, activePrNumber);
    setMerging(false);
    if (res.conflict) {
      setConflictBanner(res.message || 'Merge conflict detected. Resolve locally using the dev CLI.');
      return;
    }
    if (!res.ok) {
      setConflictBanner(res.error || res.message || 'Merge failed.');
      return;
    }
    setMergeSuccessHash(res.commitHash || '');
    if (res.pullRequest) {
      setLivePulls((prev) =>
        prev
          ? prev.map((p) =>
              (p.number || p.id) === activePrNumber ? { ...p, ...res.pullRequest, merged: true, status: 'closed' } : p
            )
          : prev
      );
    }
  };

  const handleComment = (e) => {
    e.preventDefault();
    if (!commentText.trim() || !activePr) return;
    addPrComment(repo.owner, repo.name, activePrNumber, commentText.trim());
    setCommentText('');
  };

  return (
    <AppLayout breadcrumb={`${repo.owner} / ${repo.name} / Pull Requests`}>
      <div className="flex flex-col gap-xl">
        <RepoHeader repo={repo} />

        {/* Header & View Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
          <div>
            <h2 className="font-headline text-headline-lg">Pull requests</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
              Propose, review, diff, and merge real Git branches.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-sm">
            <button
              type="button"
              onClick={() => setView('list')}
              className={`px-md py-sm rounded border font-label text-label-md transition-colors ${
                view === 'list'
                  ? 'bg-light-primary/10 dark:bg-dark-primary/15 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                  : 'bg-light-surface-secondary dark:bg-dark-surface-secondary border-light-outline dark:border-dark-outline'
              }`}
            >
              PR List
            </button>
            {activePr && (
              <button
                type="button"
                onClick={() => setView('detail')}
                className={`px-md py-sm rounded border font-label text-label-md transition-colors ${
                  view === 'detail'
                    ? 'bg-light-primary/10 dark:bg-dark-primary/15 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                    : 'bg-light-surface-secondary dark:bg-dark-surface-secondary border-light-outline dark:border-dark-outline'
                }`}
              >
                PR #{activePrNumber} Detail
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCreateError('');
                setView('create');
              }}
              className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-lg hover:opacity-90"
            >
              New pull request
            </button>
          </div>
        </div>

        {/* 1. PR List View */}
        {view === 'list' && (
          <section className="flex flex-col gap-md">
            <div className="flex flex-wrap items-center justify-between gap-md">
              <div className="flex items-center gap-sm flex-wrap">
                {[
                  { id: 'open', label: `${counts.open} Open`, activeClass: 'bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success border-light-success/40' },
                  { id: 'closed', label: `${counts.closed} Closed`, activeClass: 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface border-light-primary dark:border-dark-primary' },
                  { id: 'draft', label: `${counts.draft} Draft`, activeClass: 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface border-light-primary dark:border-dark-primary' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-md py-xs rounded-full border font-label text-label-md tabular-nums transition-colors ${
                      statusFilter === f.id
                        ? f.activeClass
                        : 'border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter pull requests..."
                className="w-full sm:w-72 px-md py-1.5 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline font-body text-body-sm focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
              />
            </div>

            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md divide-y divide-light-outline dark:divide-dark-outline">
              {filteredPrs.length === 0 ? (
                <div className="px-lg py-xl text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No {statusFilter} pull requests found.
                </div>
              ) : (
                filteredPrs.map((pr) => {
                  const num = pr.number || pr.id;
                  return (
                    <div
                      key={num}
                      className="px-lg py-md flex flex-col sm:flex-row sm:items-center justify-between gap-md hover:bg-light-surface-secondary/50 dark:hover:bg-dark-surface-secondary/40"
                    >
                      <div className="flex items-start gap-sm min-w-0">
                        <span
                          className={`material-symbols-outlined text-title-md mt-xs shrink-0 ${
                            pr.merged
                              ? 'text-light-primary dark:text-dark-primary'
                              : pr.hasConflict
                              ? 'text-light-warning dark:text-dark-warning'
                              : 'text-light-success dark:text-dark-success'
                          }`}
                          aria-hidden="true"
                        >
                          {pr.hasConflict ? 'warning' : 'call_merge'}
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(num);
                              setDetailTab('files');
                              setView('detail');
                            }}
                            className="font-title text-title-md hover:text-light-primary dark:hover:text-dark-primary text-left"
                          >
                            {pr.title}
                          </button>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            #{num} opened {pr.openedAt} by {pr.author} ·{' '}
                            <span className="font-code">
                              {pr.sourceBranch} → {pr.targetBranch}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-sm shrink-0">
                        {pr.merged ? (
                          <span className="px-sm py-xs rounded-full bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary font-label text-label-sm">
                            Merged {pr.mergeCommitHash ? `· ${pr.mergeCommitHash}` : ''}
                          </span>
                        ) : pr.hasConflict ? (
                          <span className="px-sm py-xs rounded-full bg-light-danger-subtle dark:bg-dark-danger-subtle text-light-danger dark:text-dark-danger font-label text-label-sm">
                            Merge conflict
                          </span>
                        ) : (
                          <span className="px-sm py-xs rounded-full bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success font-label text-label-sm">
                            Open
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(num);
                            setDetailTab('files');
                            setView('detail');
                          }}
                          className="px-md py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                        >
                          View diff
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* 2. PR Detail View */}
        {view === 'detail' && activePr && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl">
            <div className="lg:col-span-8 flex flex-col gap-lg min-w-0">
              <div className="border-b border-light-outline dark:border-dark-outline pb-md">
                <div className="flex flex-wrap items-center gap-sm mb-xs">
                  <span
                    className={`px-md py-xs rounded-full font-label text-label-sm capitalize ${
                      activePr.merged
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : activePr.status === 'draft'
                        ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        : 'bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success'
                    }`}
                  >
                    {activePr.merged ? 'Merged' : activePr.status}
                  </span>
                  <span className="font-code text-code-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {activePr.sourceBranch} → {activePr.targetBranch}
                  </span>
                  {(mergeSuccessHash || activePr.mergeCommitHash) && (
                    <span className="font-code text-code-sm px-sm py-0.5 rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline">
                      merge commit: {mergeSuccessHash || activePr.mergeCommitHash}
                    </span>
                  )}
                </div>
                <h3 className="font-headline text-headline-md">
                  {activePr.title}{' '}
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant font-normal">
                    #{activePrNumber}
                  </span>
                </h3>
              </div>

              {/* Conversation / Commits / Files Tabs */}
              <div className="flex items-center gap-lg border-b border-light-outline dark:border-dark-outline font-label text-label-md overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setDetailTab('conversation')}
                  className={`py-sm border-b-2 whitespace-nowrap ${
                    detailTab === 'conversation'
                      ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                      : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Conversation ({activePr.timeline?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('commits')}
                  className={`py-sm border-b-2 whitespace-nowrap ${
                    detailTab === 'commits'
                      ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                      : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Commits ({prDiff ? prDiff.commits.length : activePr.commitsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab('files')}
                  className={`py-sm border-b-2 whitespace-nowrap ${
                    detailTab === 'files'
                      ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                      : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Files changed ({prDiff ? prDiff.stats.filesChanged : activePr.filesChangedCount})
                </button>
              </div>

              {/* Conversation Tab */}
              {detailTab === 'conversation' && (
                <div className="flex flex-col gap-md">
                  <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg">
                    <div className="flex items-center gap-sm mb-sm">
                      <Avatar username={activePr.author} size="sm" />
                      <span className="font-label text-label-md">{activePr.author}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        opened {activePr.openedAt}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-pre-line">
                      {activePr.description || 'No description provided.'}
                    </p>
                  </div>

                  {(activePr.timeline || []).map((entry) => (
                    <div
                      key={entry.id}
                      className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-xs"
                    >
                      <div className="flex items-center gap-sm">
                        <Avatar username={entry.author} size="sm" />
                        <span className="font-label text-label-md">{entry.author}</span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          commented {entry.time}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pl-8">
                        {entry.body}
                      </p>
                    </div>
                  ))}

                  <form onSubmit={handleComment} className="flex flex-col gap-sm">
                    <textarea
                      rows={3}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Leave a comment..."
                      className="w-full px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-body text-body-sm focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-md py-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                      >
                        Comment
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Commits Tab */}
              {detailTab === 'commits' && (
                <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md divide-y divide-light-outline dark:divide-dark-outline">
                  {(prDiff?.commits || repo.commits.slice(0, 3)).length === 0 ? (
                    <div className="px-lg py-xl text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      No commits ahead of {activePr.targetBranch}.
                    </div>
                  ) : (
                    (prDiff?.commits || repo.commits.slice(0, 3)).map((c) => (
                      <div key={c.hash} className="px-lg py-md flex items-center justify-between gap-md">
                        <div>
                          <p className="font-title text-title-md">{c.message}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {c.author} committed {c.timestamp}
                          </p>
                        </div>
                        <span className="font-code text-code-sm text-light-primary dark:text-dark-primary">
                          {c.hash}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Real Diff Viewer Tab */}
              {detailTab === 'files' && (
                <div className="flex flex-col gap-md">
                  {diffLoading && (
                    <div className="p-xl text-center bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Loading diff from Git...
                    </div>
                  )}
                  {diffError && !diffLoading && (
                    <div className="p-md rounded bg-light-danger-subtle dark:bg-dark-danger-subtle border border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger font-body text-body-sm">
                      {diffError}
                    </div>
                  )}
                  {!diffLoading && !diffError && prDiff && prDiff.files.length === 0 && (
                    <div className="p-xl text-center bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      No file differences between <code className="font-code">{activePr.targetBranch}</code> and{' '}
                      <code className="font-code">{activePr.sourceBranch}</code>.
                    </div>
                  )}
                  {!diffLoading && prDiff && prDiff.files.length > 0 && (
                    <>
                      <div className="flex items-center gap-md font-code text-code-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span>{prDiff.stats.filesChanged} changed file(s)</span>
                        <span className="text-light-success dark:text-dark-success">+{prDiff.stats.additions}</span>
                        <span className="text-light-danger dark:text-dark-danger">−{prDiff.stats.deletions}</span>
                      </div>
                      {prDiff.files.map((file) => (
                        <div
                          key={file.path}
                          className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden"
                        >
                          <div className="px-lg py-sm bg-light-surface-sidebar dark:bg-dark-surface-secondary border-b border-light-outline dark:border-dark-outline flex items-center justify-between gap-sm">
                            <span className="font-code text-code-sm font-medium">{file.path}</span>
                            <div className="flex items-center gap-sm font-code text-code-sm">
                              <span className="capitalize text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {file.status}
                              </span>
                              <span className="text-light-success dark:text-dark-success">+{file.additions}</span>
                              <span className="text-light-danger dark:text-dark-danger">−{file.deletions}</span>
                            </div>
                          </div>
                          <div className="font-code text-code-sm overflow-x-auto">
                            {file.hunks.map((hunk, hIdx) => (
                              <div key={hIdx}>
                                <div className="px-lg py-xs bg-light-surface-sidebar dark:bg-dark-surface-sidebar text-light-on-surface-variant dark:text-dark-on-surface-variant border-b border-light-outline-subtle dark:border-dark-outline-subtle">
                                  {hunk.header}
                                </div>
                                {hunk.lines.map((line, lIdx) => (
                                  <div
                                    key={lIdx}
                                    className={`flex items-center px-lg py-0.5 whitespace-pre ${
                                      line.type === 'del'
                                        ? 'bg-light-danger-subtle dark:bg-dark-danger-subtle text-light-danger dark:text-dark-danger'
                                        : line.type === 'add'
                                        ? 'bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success'
                                        : ''
                                    }`}
                                  >
                                    <span className="w-8 text-right pr-sm select-none opacity-60 tabular-nums">
                                      {line.oldLine ?? ''}
                                    </span>
                                    <span className="w-8 text-right pr-md select-none opacity-60 tabular-nums">
                                      {line.newLine ?? ''}
                                    </span>
                                    <span className="w-4 select-none">
                                      {line.type === 'del' ? '−' : line.type === 'add' ? '+' : ' '}
                                    </span>
                                    <span>{line.text}</span>
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                  {!repo.isLive && (
                    <div className="p-md bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Demo repository diff —{' '}
                      <Link
                        to={`${base}/pulls/${activePrNumber}/review`}
                        className="text-light-primary dark:text-dark-primary hover:underline"
                      >
                        open side-by-side review
                      </Link>
                      .
                    </div>
                  )}
                </div>
              )}

              {/* Merge Conflict Warning Banner */}
              {conflictBanner && (
                <div className="p-md rounded-md bg-light-warning-subtle dark:bg-dark-warning-subtle border border-light-warning dark:border-dark-warning text-light-warning dark:text-dark-warning flex items-start gap-sm font-body text-body-sm">
                  <span className="material-symbols-outlined text-title-md shrink-0">warning</span>
                  <div>
                    <p className="font-label text-label-md">Merge blocked</p>
                    <p>{conflictBanner}</p>
                  </div>
                </div>
              )}

              {/* Merge Status Card */}
              <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-md">
                <div
                  className={`flex items-center gap-sm ${
                    activePr.merged
                      ? 'text-light-primary dark:text-dark-primary'
                      : conflictBanner || activePr.hasConflict
                      ? 'text-light-warning dark:text-dark-warning'
                      : 'text-light-success dark:text-dark-success'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {activePr.merged ? 'done_all' : conflictBanner || activePr.hasConflict ? 'warning' : 'check_circle'}
                  </span>
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {activePr.merged
                      ? `Pull request #${activePrNumber} was merged into ${activePr.targetBranch}${
                          mergeSuccessHash || activePr.mergeCommitHash
                            ? ` (${mergeSuccessHash || activePr.mergeCommitHash})`
                            : ''
                        }`
                      : conflictBanner || activePr.hasConflict
                      ? 'Resolve merge conflicts before merging'
                      : 'Ready to merge with no conflicts'}
                  </span>
                </div>
                {!activePr.merged && (
                  <div className="flex flex-wrap items-center gap-sm pt-sm border-t border-light-outline dark:border-dark-outline">
                    <button
                      type="button"
                      disabled={merging}
                      onClick={handleMerge}
                      className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                    >
                      {merging ? 'Merging...' : 'Merge pull request'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateReviewStatus(repo.owner, repo.name, activePrNumber, 'approved')}
                      className="px-md py-sm rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-md hover:border-light-success"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateReviewStatus(repo.owner, repo.name, activePrNumber, 'changes_requested')
                      }
                      className="px-md py-sm rounded border border-light-outline dark:border-dark-outline font-label text-label-md text-light-warning dark:text-dark-warning"
                    >
                      Request changes
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Reviewers Sidebar */}
            <aside className="lg:col-span-4 flex flex-col gap-lg">
              <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-md">
                <h3 className="font-title text-title-md">Reviewers</h3>
                {activePr.reviewers.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No reviewers assigned yet.
                  </p>
                ) : (
                  activePr.reviewers.map((r) => (
                    <div key={r.username} className="flex items-center justify-between gap-sm">
                      <Link to={`/profile/${r.username}`} className="flex items-center gap-sm hover:underline">
                        <Avatar username={r.username} size="sm" />
                        <span className="font-body text-body-sm">{r.username}</span>
                      </Link>
                      <span
                        className={`font-label text-label-sm ${
                          r.status === 'approved'
                            ? 'text-light-success dark:text-dark-success'
                            : r.status === 'changes_requested'
                            ? 'text-light-warning dark:text-dark-warning'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {r.status === 'approved'
                          ? 'Approved'
                          : r.status === 'changes_requested'
                          ? 'Changes requested'
                          : 'Pending'}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-sm">
                <h3 className="font-title text-title-md">CLI checkout</h3>
                <pre className="p-sm rounded bg-light-surface-sidebar dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-code text-code-sm overflow-x-auto text-light-primary dark:text-dark-primary">
                  dev checkout {activePr.sourceBranch}
                </pre>
              </div>
            </aside>
          </section>
        )}

        {/* 3. Create PR Form */}
        {view === 'create' && (
          <form
            onSubmit={handleCreate}
            className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-lg"
          >
            <h3 className="font-headline text-headline-md">Create pull request</h3>
            {createError && (
              <div className="p-sm rounded bg-light-danger-subtle dark:bg-dark-danger-subtle border border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger font-body text-body-sm">
                {createError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md">Target branch (base)</span>
                <select
                  value={targetBranch}
                  onChange={(e) => setTargetBranch(e.target.value)}
                  className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-code text-code-sm focus:ring-0"
                >
                  {displayedBranches.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md">Source branch (compare)</span>
                <select
                  value={sourceBranch}
                  onChange={(e) => setSourceBranch(e.target.value)}
                  className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-code text-code-sm focus:ring-0"
                >
                  {displayedBranches.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md">Title</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Describe your changes concisely"
                className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-body text-body-md focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
            <label className="flex flex-col gap-xs">
              <span className="font-label text-label-md">Description</span>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain the motivation, testing steps, and linked issues..."
                className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-body text-body-md focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
            <label className="inline-flex items-center gap-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isDraft}
                onChange={(e) => setIsDraft(e.target.checked)}
                className="rounded text-light-primary dark:text-dark-primary focus:ring-0"
              />
              <span className="font-body text-body-sm">Open as draft pull request</span>
            </label>
            <div className="flex justify-end gap-sm pt-md border-t border-light-outline dark:border-dark-outline">
              <button
                type="button"
                onClick={() => setView('list')}
                className="px-md py-sm rounded border border-light-outline dark:border-dark-outline font-label text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-lg hover:opacity-90 disabled:opacity-60"
              >
                {creating ? 'Creating...' : 'Create pull request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </AppLayout>
  );
}
