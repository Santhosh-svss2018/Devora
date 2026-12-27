import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import CodeViewer from '../components/CodeViewer';
import RepoHeader from '../components/RepoHeader';
import { useApp } from '../context/AppContext';
import { flattenFiles } from '../data/mockData';

export default function CodeExplorerPage() {
  const { owner, repo: repoName } = useParams();
  const location = useLocation();
  const { getRepo, repos, showToast, fetchRepoTree, fetchRepoBlob } = useApp();
  const repo = getRepo(owner, repoName) || repos[0];

  const [liveTree, setLiveTree] = useState(null);
  const [liveBlob, setLiveBlob] = useState(null);
  const [expandedDirs, setExpandedDirs] = useState(() => {
    const dirs = {};
    repo.files.filter((f) => f.type === 'dir').forEach((d) => {
      dirs[d.name] = true;
    });
    return dirs;
  });

  const displayedTree = liveTree ?? repo.files;
  const allFiles = useMemo(() => flattenFiles(displayedTree), [displayedTree]);
  const initialPath = location.state?.filePath || allFiles[0]?.path || '';
  const [activePath, setActivePath] = useState(initialPath);

  useEffect(() => {
    let active = true;
    if (!repo.isLive) {
      setLiveTree(null);
      setLiveBlob(null);
      return;
    }
    fetchRepoTree(repo.owner, repo.name, repo.defaultBranch).then((res) => {
      if (!active || !res) return;
      setLiveTree(res.tree || []);
      const dirs = {};
      (res.tree || []).filter((f) => f.type === 'dir').forEach((d) => {
        dirs[d.name] = true;
      });
      setExpandedDirs((prev) => ({ ...dirs, ...prev }));
      const firstPath =
        location.state?.filePath ||
        res.entries?.[0]?.path ||
        '';
      if (firstPath) setActivePath(firstPath);
    });
    return () => {
      active = false;
    };
  }, [repo.isLive, repo.owner, repo.name, repo.defaultBranch, fetchRepoTree, location.state?.filePath]);

  useEffect(() => {
    let active = true;
    if (!repo.isLive || !activePath) {
      setLiveBlob(null);
      return;
    }
    fetchRepoBlob(repo.owner, repo.name, activePath, repo.defaultBranch).then((blob) => {
      if (active) setLiveBlob(blob);
    });
    return () => {
      active = false;
    };
  }, [repo.isLive, repo.owner, repo.name, repo.defaultBranch, activePath, fetchRepoBlob]);

  const baseFile = allFiles.find((f) => f.path === activePath) || allFiles[0];
  const activeFile = repo.isLive && liveBlob ? liveBlob : baseFile;
  const segments = activeFile ? activeFile.path.split('/') : [];

  const handleCopy = () => {
    if (!activeFile) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(activeFile.content).catch(() => {});
    }
    showToast(`Copied ${activeFile.name} to clipboard`);
  };

  const handleDownload = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.name;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${activeFile.name}`);
  };

  const toggleDir = (name) => {
    setExpandedDirs((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <AppLayout breadcrumb={`${repo.owner} / ${repo.name} / Code`} fullWidth>
      <div className="max-w-7xl mx-auto w-full flex flex-col gap-lg">
        <RepoHeader repo={repo} />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-lg items-start">
          {/* Folder Tree Sidebar */}
          <aside className="md:col-span-3 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-md flex flex-col gap-md">
            <div className="flex items-center justify-between px-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Files
              </span>
              <span className="font-code text-code-sm text-light-primary dark:text-dark-primary">
                {repo.defaultBranch}
              </span>
            </div>

            <nav aria-label="File tree" className="flex flex-col gap-xs font-code text-code-sm">
              {displayedTree.map((node) => {
                if (node.type === 'dir') {
                  const open = !!expandedDirs[node.name];
                  return (
                    <div key={node.name}>
                      <button
                        type="button"
                        onClick={() => toggleDir(node.name)}
                        className="w-full flex items-center gap-xs px-sm py-xs rounded text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                      >
                        <span
                          className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary filled"
                          aria-hidden="true"
                        >
                          {open ? 'folder_open' : 'folder'}
                        </span>
                        <span>{node.name}/</span>
                      </button>
                      {open && node.children && (
                        <div className="pl-lg flex flex-col gap-xs mt-xs">
                          {node.children.map((child) => {
                            const selected = activeFile?.path === child.path;
                            return (
                              <button
                                key={child.path}
                                type="button"
                                onClick={() => setActivePath(child.path)}
                                className={`w-full flex items-center gap-xs px-sm py-xs rounded text-left transition-colors ${
                                  selected
                                    ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface font-medium'
                                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary'
                                }`}
                              >
                                <span
                                  className={`material-symbols-outlined text-title-md ${
                                    selected ? 'text-light-warning dark:text-dark-warning' : ''
                                  }`}
                                  aria-hidden="true"
                                >
                                  code
                                </span>
                                <span className="truncate">{child.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                const selected = activeFile?.path === node.path;
                return (
                  <button
                    key={node.path}
                    type="button"
                    onClick={() => setActivePath(node.path)}
                    className={`w-full flex items-center gap-xs px-sm py-xs rounded text-left transition-colors ${
                      selected
                        ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface font-medium'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      description
                    </span>
                    <span className="truncate">{node.name}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Code Viewer Surface */}
          <div className="md:col-span-9 flex flex-col gap-md min-w-0">
            {activeFile ? (
              <>
                {/* Breadcrumbs & Copy/Download Actions */}
                <div className="flex flex-wrap items-center justify-between gap-md">
                  <div className="flex flex-wrap items-center gap-xs font-code text-code-md">
                    <Link
                      to={`/${repo.owner}/${repo.name}`}
                      className="text-light-primary dark:text-dark-primary hover:underline"
                    >
                      {repo.name}
                    </Link>
                    {segments.map((seg, idx) => (
                      <span key={idx} className="inline-flex items-center gap-xs">
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">/</span>
                        <span
                          className={
                            idx === segments.length - 1
                              ? 'font-semibold'
                              : 'text-light-primary dark:text-dark-primary'
                          }
                        >
                          {seg}
                        </span>
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-sm">
                    <span className="font-code text-code-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {(activeFile.content || '').split('\n').length} lines · {activeFile.size}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-xs px-md py-xs rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-md hover:border-light-primary dark:hover:border-dark-primary"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        content_copy
                      </span>
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-xs px-md py-xs rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-md hover:border-light-primary dark:hover:border-dark-primary"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        download
                      </span>
                      Download
                    </button>
                  </div>
                </div>

                {/* Last Commit Bar */}
                <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md px-lg py-sm flex flex-wrap items-center justify-between gap-sm">
                  <div className="flex items-center gap-sm min-w-0">
                    <Avatar username={activeFile.author} size="sm" />
                    <Link to={`/profile/${activeFile.author}`} className="font-label text-label-md hover:underline">
                      {activeFile.author}
                    </Link>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {activeFile.lastCommit}
                    </span>
                  </div>
                  <Link
                    to={`/${repo.owner}/${repo.name}/commits`}
                    className="font-code text-code-sm text-light-primary dark:text-dark-primary hover:underline tabular-nums shrink-0"
                  >
                    {activeFile.hash} · {activeFile.updated}
                  </Link>
                </div>

                {/* Syntax-Highlighted Viewer */}
                <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-x-auto py-sm">
                  <CodeViewer code={activeFile.content} />
                </div>
              </>
            ) : (
              <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No files in this repository yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
