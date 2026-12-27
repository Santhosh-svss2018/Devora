import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import RepoHeader from '../components/RepoHeader';
import { useApp } from '../context/AppContext';

export default function CommitHistoryPage() {
  const { owner, repo: repoName } = useParams();
  const { getRepo, repos, showToast, fetchRepoCommits } = useApp();
  const repo = getRepo(owner, repoName) || repos[0];

  const [liveCommits, setLiveCommits] = useState(null);
  const [query, setQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [authorFilter, setAuthorFilter] = useState('all');
  const [diffMode, setDiffMode] = useState('unified');
  const [selectedHash, setSelectedHash] = useState(repo.commits[0]?.hash || null);

  useEffect(() => {
    let active = true;
    if (!repo.isLive) {
      setLiveCommits(null);
      return;
    }
    fetchRepoCommits(repo.owner, repo.name, repo.defaultBranch).then((res) => {
      if (!active || !res) return;
      setLiveCommits(res.commits || []);
      if (res.commits?.[0]?.hash) setSelectedHash(res.commits[0].hash);
    });
    return () => {
      active = false;
    };
  }, [repo.isLive, repo.owner, repo.name, repo.defaultBranch, fetchRepoCommits]);

  const allCommits = liveCommits ?? repo.commits;

  const branches = useMemo(
    () => Array.from(new Set(allCommits.map((c) => c.branch))),
    [allCommits]
  );
  const authors = useMemo(
    () => Array.from(new Set(allCommits.map((c) => c.author))),
    [allCommits]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allCommits.filter((c) => {
      if (branchFilter !== 'all' && c.branch !== branchFilter) return false;
      if (authorFilter !== 'all' && c.author !== authorFilter) return false;
      if (
        q &&
        !c.message.toLowerCase().includes(q) &&
        !c.hash.toLowerCase().includes(q) &&
        !c.author.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allCommits, query, branchFilter, authorFilter]);

  const activeCommit =
    filtered.find((c) => c.hash === selectedHash) || filtered[0] || allCommits[0];

  // Build side-by-side split rows from unified diff lines
  const splitRows = useMemo(() => {
    if (!activeCommit) return [];
    const rows = [];
    const lines = activeCommit.unified || [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.type === 'ctx') {
        rows.push({ left: line, right: line });
      } else if (line.type === 'del') {
        const next = lines[i + 1];
        if (next && next.type === 'add') {
          rows.push({ left: line, right: next });
          i++;
        } else {
          rows.push({ left: line, right: null });
        }
      } else if (line.type === 'add') {
        rows.push({ left: null, right: line });
      }
    }
    return rows;
  }, [activeCommit]);

  const copyHash = (hash) => {
    if (navigator.clipboard) navigator.clipboard.writeText(hash).catch(() => {});
    showToast(`Copied commit hash ${hash}`);
  };

  return (
    <AppLayout breadcrumb={`${repo.owner} / ${repo.name} / Commits`}>
      <div className="flex flex-col gap-xl">
        <RepoHeader repo={repo} />

        {/* Filters Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
          <div>
            <h2 className="font-headline text-headline-lg">Commit history</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
              Inspect snapshots pushed via <code className="font-code text-light-primary dark:text-dark-primary">dev commit -m</code> and{' '}
              <code className="font-code text-light-primary dark:text-dark-primary">dev push</code>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-sm">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search commits..."
              className="px-md py-1.5 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline font-body text-body-sm focus:border-light-primary dark:focus:border-dark-primary focus:ring-0"
            />
            <select
              aria-label="Filter by branch"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-md py-1.5 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline font-body text-body-sm focus:ring-0"
            >
              <option value="all">All branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>
                  Branch: {b}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by author"
              value={authorFilter}
              onChange={(e) => setAuthorFilter(e.target.value)}
              className="px-md py-1.5 rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline font-body text-body-sm focus:ring-0"
            >
              <option value="all">All authors</option>
              {authors.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Commits List */}
        <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md divide-y divide-light-outline dark:divide-dark-outline">
          {filtered.length === 0 ? (
            <div className="px-lg py-xl text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No commits match your current filters.
            </div>
          ) : (
            filtered.map((c) => {
              const selected = activeCommit?.hash === c.hash;
              return (
                <div
                  key={c.hash}
                  onClick={() => setSelectedHash(c.hash)}
                  className={`px-lg py-md flex flex-col sm:flex-row sm:items-center justify-between gap-md cursor-pointer transition-colors ${
                    selected
                      ? 'bg-light-primary/5 dark:bg-dark-primary/10'
                      : 'hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary'
                  }`}
                >
                  <div className="flex items-start gap-md min-w-0">
                    <Avatar username={c.author} size="md" className="mt-xs" />
                    <div className="min-w-0">
                      <p className="font-title text-title-md flex flex-wrap items-center gap-sm">
                        <span>{c.message}</span>
                        {c.verified && (
                          <span className="px-sm py-0.5 rounded-full bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success font-label text-[11px]">
                            Verified
                          </span>
                        )}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <Link
                          to={`/profile/${c.author}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-label hover:underline text-light-on-surface dark:text-dark-on-surface"
                        >
                          {c.author}
                        </Link>{' '}
                        committed {c.timestamp} on <span className="font-code">{c.branch}</span> · {c.filesChanged}{' '}
                        {c.filesChanged === 1 ? 'file' : 'files'} changed (
                        <span className="text-light-success dark:text-dark-success font-code">+{c.additions}</span>{' '}
                        <span className="text-light-danger dark:text-dark-danger font-code">−{c.deletions}</span>)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      copyHash(c.hash);
                    }}
                    title="Copy short commit hash"
                    className="self-start sm:self-center px-md py-xs rounded border border-light-outline dark:border-dark-outline font-code text-code-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary shrink-0"
                  >
                    {c.hash}
                  </button>
                </div>
              );
            })
          )}
        </section>

        {/* Commit Diff Viewer (Unified / Split Toggle) */}
        {activeCommit && (
          <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
            <div className="px-lg py-md bg-light-surface-sidebar dark:bg-dark-surface-secondary border-b border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-md">
              <div className="flex flex-wrap items-center gap-sm">
                <span className="font-code text-code-sm px-sm py-0.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline">
                  {activeCommit.hash}
                </span>
                <span className="font-title text-title-md">{activeCommit.file}</span>
              </div>
              <div
                className="flex items-center gap-xs bg-light-surface dark:bg-dark-surface p-xs rounded border border-light-outline dark:border-dark-outline"
                role="group"
                aria-label="Diff view mode"
              >
                <button
                  type="button"
                  onClick={() => setDiffMode('unified')}
                  className={`px-md py-xs rounded font-label text-label-sm transition-colors ${
                    diffMode === 'unified'
                      ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Unified
                </button>
                <button
                  type="button"
                  onClick={() => setDiffMode('split')}
                  className={`px-md py-xs rounded font-label text-label-sm transition-colors ${
                    diffMode === 'split'
                      ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Split
                </button>
              </div>
            </div>

            {diffMode === 'unified' ? (
              <div className="font-code text-code-sm overflow-x-auto">
                <div className="px-lg py-xs bg-light-surface-sidebar dark:bg-dark-surface-sidebar text-light-on-surface-variant dark:text-dark-on-surface-variant border-b border-light-outline-subtle dark:border-dark-outline-subtle">
                  {activeCommit.hunkHeader}
                </div>
                {(activeCommit.unified || []).map((line, i) => (
                  <div
                    key={i}
                    className={`flex items-center px-lg py-1 whitespace-pre ${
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
            ) : (
              <div className="font-code text-code-sm overflow-x-auto">
                <div className="grid grid-cols-2 border-b border-light-outline dark:border-dark-outline bg-light-surface-sidebar dark:bg-dark-surface-sidebar text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <div className="px-md py-xs border-r border-light-outline dark:border-dark-outline">
                    Parent ({activeCommit.hunkHeader})
                  </div>
                  <div className="px-md py-xs">Commit {activeCommit.hash}</div>
                </div>
                {splitRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-light-outline dark:divide-dark-outline"
                  >
                    <div
                      className={`px-md py-1 flex items-center whitespace-pre overflow-x-auto ${
                        row.left?.type === 'del'
                          ? 'bg-light-danger-subtle dark:bg-dark-danger-subtle text-light-danger dark:text-dark-danger'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      <span className="w-8 text-right pr-sm select-none opacity-60 tabular-nums">
                        {row.left?.oldLine ?? ''}
                      </span>
                      <span className="w-4 select-none">{row.left?.type === 'del' ? '−' : ' '}</span>
                      <span>{row.left?.text ?? ''}</span>
                    </div>
                    <div
                      className={`px-md py-1 flex items-center whitespace-pre overflow-x-auto ${
                        row.right?.type === 'add'
                          ? 'bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      <span className="w-8 text-right pr-sm select-none opacity-60 tabular-nums">
                        {row.right?.newLine ?? ''}
                      </span>
                      <span className="w-4 select-none">{row.right?.type === 'add' ? '+' : ' '}</span>
                      <span>{row.right?.text ?? ''}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </AppLayout>
  );
}
