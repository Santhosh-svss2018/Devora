import { useCallback, useEffect, useMemo, useState } from 'react';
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
  const {
    getRepo,
    repos,
    showToast,
    fetchRepoTree,
    fetchRepoBlob,
    fetchRepoBranches,
    commitFile,
  } = useApp();
  const repo = getRepo(owner, repoName) || repos[0];

  const [branch, setBranch] = useState(location.state?.branch || repo.defaultBranch);
  const [liveBranches, setLiveBranches] = useState(null);
  const [liveTree, setLiveTree] = useState(null);
  const [liveBlob, setLiveBlob] = useState(null);
  const [expandedDirs, setExpandedDirs] = useState(() => {
    const dirs = {};
    repo.files.filter((f) => f.type === 'dir').forEach((d) => {
      dirs[d.name] = true;
    });
    return dirs;
  });

  // Editor state (`view` | `edit` | `new`)
  const [mode, setMode] = useState('view');
  const [editorPath, setEditorPath] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [editorError, setEditorError] = useState('');
  const [committing, setCommitting] = useState(false);

  useEffect(() => {
    setBranch(location.state?.branch || repo.defaultBranch);
  }, [repo.owner, repo.name, repo.defaultBranch, location.state?.branch]);

  const loadTree = useCallback(async () => {
    if (!repo.isLive) {
      setLiveTree(null);
      return null;
    }
    const [treeRes, branchesRes] = await Promise.all([
      fetchRepoTree(repo.owner, repo.name, branch),
      fetchRepoBranches(repo.owner, repo.name),
    ]);
    if (branchesRes?.branches) setLiveBranches(branchesRes.branches);
    if (treeRes) {
      setLiveTree(treeRes.tree || []);
      const dirs = {};
      (treeRes.tree || []).filter((f) => f.type === 'dir').forEach((d) => {
        dirs[d.name] = true;
      });
      setExpandedDirs((prev) => ({ ...dirs, ...prev }));
    }
    return treeRes;
  }, [repo.isLive, repo.owner, repo.name, branch, fetchRepoTree, fetchRepoBranches]);

  const displayedTree = liveTree ?? repo.files;
  const displayedBranches = liveBranches ?? repo.branches;
  const allFiles = useMemo(() => flattenFiles(displayedTree), [displayedTree]);
  const initialPath = location.state?.filePath || allFiles[0]?.path || '';
  const [activePath, setActivePath] = useState(initialPath);

  useEffect(() => {
    let active = true;
    if (!repo.isLive) {
      setLiveTree(null);
      setLiveBlob(null);
      setLiveBranches(null);
      return;
    }
    loadTree().then((res) => {
      if (!active || !res) return;
      const preferred =
        location.state?.filePath && res.entries?.some((e) => e.path === location.state.filePath)
          ? location.state.filePath
          : res.entries?.some((e) => e.path === activePath)
          ? activePath
          : res.entries?.[0]?.path || '';
      if (preferred) setActivePath(preferred);
    });
    return () => {
      active = false;
    };
  }, [repo.isLive, repo.owner, repo.name, branch, loadTree]);

  const loadBlob = useCallback(
    async (filePath) => {
      if (!repo.isLive || !filePath) {
        setLiveBlob(null);
        return null;
      }
      const blob = await fetchRepoBlob(repo.owner, repo.name, filePath, branch);
      setLiveBlob(blob);
      return blob;
    },
    [repo.isLive, repo.owner, repo.name, branch, fetchRepoBlob]
  );

  useEffect(() => {
    if (!repo.isLive || !activePath) {
      setLiveBlob(null);
      return;
    }
    loadBlob(activePath);
  }, [repo.isLive, activePath, branch, loadBlob]);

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

  const startEditFile = () => {
    if (!activeFile) return;
    setEditorPath(activeFile.path);
    setEditorContent(activeFile.content || '');
    setCommitMessage(`Update ${activeFile.name}`);
    setEditorError('');
    setMode('edit');
  };

  const startNewFile = () => {
    setEditorPath('');
    setEditorContent('');
    setCommitMessage('Add new file');
    setEditorError('');
    setMode('new');
  };

  const handleCommit = async (e) => {
    e.preventDefault();
    const targetPath = editorPath.trim().replace(/^\/+/, '');
    if (!targetPath) {
      setEditorError('Please enter a file path (e.g. src/helper.js).');
      return;
    }
    setEditorError('');
    setCommitting(true);
    const res = await commitFile(repo.owner, repo.name, {
      branch,
      path: targetPath,
      content: editorContent,
      message: commitMessage.trim() || `Update ${targetPath}`,
    });
    setCommitting(false);
    if (!res.ok) {
      setEditorError(res.error || 'Failed to commit changes.');
      return;
    }
    setMode('view');
    setActivePath(res.commit.path);
    await loadTree();
    await loadBlob(res.commit.path);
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
            <div className="flex items-center justify-between gap-xs">
              <select
                aria-label="Select branch"
                value={branch}
                onChange={(e) => {
                  setBranch(e.target.value);
                  setMode('view');
                }}
                className="flex-1 min-w-0 px-sm py-xs rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-code text-code-sm focus:ring-0"
              >
                {displayedBranches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={startNewFile}
                title="Create new file"
                className="inline-flex items-center gap-xs px-sm py-xs rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-sm hover:opacity-90 shrink-0"
              >
                <span className="material-symbols-outlined text-title-md">add</span>
                New
              </button>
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
                            const selected = mode === 'view' && activeFile?.path === child.path;
                            return (
                              <button
                                key={child.path}
                                type="button"
                                onClick={() => {
                                  setMode('view');
                                  setActivePath(child.path);
                                }}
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

                const selected = mode === 'view' && activeFile?.path === node.path;
                return (
                  <button
                    key={node.path}
                    type="button"
                    onClick={() => {
                      setMode('view');
                      setActivePath(node.path);
                    }}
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

          {/* Code Viewer / Browser Editor Surface */}
          <div className="md:col-span-9 flex flex-col gap-md min-w-0">
            {mode !== 'view' ? (
              <form
                onSubmit={handleCommit}
                className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden flex flex-col"
              >
                <div className="px-lg py-md bg-light-surface-sidebar dark:bg-dark-surface-secondary border-b border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-md">
                  <div className="flex flex-wrap items-center gap-sm flex-1 min-w-0">
                    <span className="font-code text-code-sm px-sm py-0.5 rounded bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary">
                      {branch}
                    </span>
                    {mode === 'new' ? (
                      <input
                        type="text"
                        required
                        value={editorPath}
                        onChange={(e) => {
                          setEditorPath(e.target.value);
                          if (!commitMessage || commitMessage.startsWith('Create ') || commitMessage === 'Add new file') {
                            setCommitMessage(`Create ${e.target.value.trim() || 'new file'}`);
                          }
                        }}
                        placeholder="path/to/new-file.js"
                        className="flex-1 min-w-[200px] px-md py-xs rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-code text-code-sm focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
                      />
                    ) : (
                      <span className="font-code text-code-md font-semibold truncate">{editorPath}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className="px-md py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm"
                  >
                    Cancel
                  </button>
                </div>

                {editorError && (
                  <div className="mx-lg mt-md p-sm rounded bg-light-danger-subtle dark:bg-dark-danger-subtle border border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger font-body text-body-sm">
                    {editorError}
                  </div>
                )}

                <div className="p-lg">
                  <textarea
                    rows={16}
                    value={editorContent}
                    onChange={(e) => setEditorContent(e.target.value)}
                    placeholder="Write code here..."
                    spellCheck={false}
                    className="w-full p-md rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-code text-code-md leading-relaxed focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
                  />
                </div>

                <div className="px-lg py-md bg-light-surface-sidebar dark:bg-dark-surface-secondary border-t border-light-outline dark:border-dark-outline flex flex-col sm:flex-row sm:items-center gap-md">
                  <input
                    type="text"
                    required
                    value={commitMessage}
                    onChange={(e) => setCommitMessage(e.target.value)}
                    placeholder={`Update ${editorPath || 'file'}`}
                    className="flex-1 px-md py-sm rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-body text-body-sm focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
                  />
                  <button
                    type="submit"
                    disabled={committing}
                    className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-md hover:opacity-90 disabled:opacity-60 shrink-0"
                  >
                    {committing ? 'Committing...' : 'Commit changes'}
                  </button>
                </div>
              </form>
            ) : activeFile ? (
              <>
                {/* Breadcrumbs & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-md">
                  <div className="flex flex-wrap items-center gap-xs font-code text-code-md">
                    <Link
                      to={`/${repo.owner}/${repo.name}`}
                      state={{ branch }}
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
                      onClick={startEditFile}
                      className="inline-flex items-center gap-xs px-md py-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        edit
                      </span>
                      Edit File
                    </button>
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
              <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl text-center flex flex-col items-center gap-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <p>No files in branch <span className="font-code">{branch}</span> yet.</p>
                <button
                  type="button"
                  onClick={startNewFile}
                  className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-md"
                >
                  Create your first file
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
