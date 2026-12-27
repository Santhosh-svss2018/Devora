import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import RepoHeader from '../components/RepoHeader';
import { useApp } from '../context/AppContext';

export default function IssuesPage() {
  const { owner, repo: repoName } = useParams();
  const { getRepo, repos, createIssue, addIssueComment, toggleIssueStatus } = useApp();
  const repo = getRepo(owner, repoName) || repos[0];

  const [showNew, setShowNew] = useState(false);
  const [statusFilter, setStatusFilter] = useState('open');
  const [selectedId, setSelectedId] = useState(repo.issues[0]?.id || null);

  // New issue form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('High');
  const [milestone, setMilestone] = useState('v2.5');
  const [commentText, setCommentText] = useState('');

  const openCount = useMemo(
    () => repo.issues.filter((i) => i.status === 'open').length,
    [repo.issues]
  );
  const closedCount = useMemo(
    () => repo.issues.filter((i) => i.status === 'closed').length,
    [repo.issues]
  );

  const visibleIssues = useMemo(
    () => repo.issues.filter((i) => i.status === statusFilter),
    [repo.issues, statusFilter]
  );

  const activeIssue =
    repo.issues.find((i) => i.id === selectedId) || visibleIssues[0] || repo.issues[0];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const newId = createIssue(repo.owner, repo.name, {
      title: title.trim(),
      description: description.trim(),
      priority,
      milestone,
      labels: [priority],
    });
    setTitle('');
    setDescription('');
    setShowNew(false);
    setStatusFilter('open');
    setSelectedId(newId);
  };

  const handleComment = (e) => {
    e.preventDefault();
    if (!commentText.trim() || !activeIssue) return;
    addIssueComment(repo.owner, repo.name, activeIssue.id, commentText.trim());
    setCommentText('');
  };

  const badgeTone = (label) => {
    if (label === 'High' || label === 'Bug') {
      return 'bg-light-danger-subtle dark:bg-dark-danger-subtle text-light-danger dark:text-dark-danger';
    }
    if (label === 'Enhancement' || label === 'Medium') {
      return 'bg-light-warning-subtle dark:bg-dark-warning-subtle text-light-warning dark:text-dark-warning';
    }
    return 'border border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant';
  };

  return (
    <AppLayout breadcrumb={`${repo.owner} / ${repo.name} / Issues`}>
      <div className="flex flex-col gap-xl">
        <RepoHeader repo={repo} />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md">
          <div>
            <h2 className="font-headline text-headline-lg">Issues</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
              Track bugs, enhancements, and release milestones.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-lg hover:opacity-90 self-start sm:self-auto"
          >
            {showNew ? 'Close form' : 'New issue'}
          </button>
        </div>

        {/* Collapsible New Issue Creation Form */}
        {showNew && (
          <form
            onSubmit={handleSubmit}
            className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-md"
          >
            <h3 className="font-title text-title-md">Create new issue</h3>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Issue title"
              className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-body text-body-md focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
            />
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the bug or enhancement..."
              className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-body text-body-md focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md">Priority</span>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-body text-body-sm focus:ring-0"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                  <option value="Enhancement">Enhancement</option>
                </select>
              </label>
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md">Milestone</span>
                <select
                  value={milestone}
                  onChange={(e) => setMilestone(e.target.value)}
                  className="px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-code text-code-sm focus:ring-0"
                >
                  <option value="v2.5">v2.5</option>
                  <option value="v2.4.1">v2.4.1</option>
                  <option value="v3.0">v3.0</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-sm pt-xs">
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="px-md py-sm rounded border border-light-outline dark:border-dark-outline font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90"
              >
                Submit issue
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-start">
          {/* Issues List */}
          <section className="lg:col-span-7 flex flex-col gap-md">
            <div className="flex items-center gap-md">
              <button
                type="button"
                onClick={() => setStatusFilter('open')}
                className={`font-label text-label-md tabular-nums ${
                  statusFilter === 'open'
                    ? 'text-light-success dark:text-dark-success underline underline-offset-4'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {openCount} Open
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('closed')}
                className={`font-label text-label-md tabular-nums ${
                  statusFilter === 'closed'
                    ? 'text-light-on-surface dark:text-dark-on-surface underline underline-offset-4'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {closedCount} Closed
              </button>
            </div>

            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md divide-y divide-light-outline dark:divide-dark-outline">
              {visibleIssues.length === 0 ? (
                <div className="px-lg py-xl text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No {statusFilter} issues.
                </div>
              ) : (
                visibleIssues.map((issue) => {
                  const selected = activeIssue?.id === issue.id;
                  return (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => setSelectedId(issue.id)}
                      className={`w-full text-left px-lg py-md flex items-start justify-between gap-md transition-colors ${
                        selected
                          ? 'bg-light-primary/5 dark:bg-dark-primary/10'
                          : 'hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary'
                      }`}
                    >
                      <div className="flex items-start gap-sm min-w-0">
                        <span
                          className={`material-symbols-outlined text-title-md mt-xs shrink-0 ${
                            issue.status === 'open'
                              ? 'text-light-success dark:text-dark-success'
                              : 'text-light-primary dark:text-dark-primary'
                          }`}
                          aria-hidden="true"
                        >
                          {issue.status === 'open' ? 'adjust' : 'check_circle'}
                        </span>
                        <div className="min-w-0">
                          <p className="font-title text-title-md">{issue.title}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            #{issue.id} opened {issue.openedAt} by {issue.author} · Milestone: {issue.milestone}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-xs shrink-0 flex-wrap justify-end">
                        {issue.labels.map((label) => (
                          <span
                            key={label}
                            className={`px-sm py-xs rounded-full font-label text-label-sm ${badgeTone(label)}`}
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Issue Detail & Timeline Sidebar */}
          {activeIssue && (
            <aside className="lg:col-span-5 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-lg flex flex-col gap-md">
              <div className="flex items-center justify-between gap-sm border-b border-light-outline dark:border-dark-outline pb-md">
                <h3 className="font-title text-title-md">Issue #{activeIssue.id} Timeline</h3>
                <span
                  className={`px-sm py-xs rounded-full font-label text-label-sm capitalize ${
                    activeIssue.status === 'open'
                      ? 'bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success'
                      : 'bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary'
                  }`}
                >
                  {activeIssue.status}
                </span>
              </div>

              <p className="font-title text-title-md">{activeIssue.title}</p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {activeIssue.description}
              </p>

              <div className="flex flex-col gap-md font-body text-body-sm pt-xs">
                {activeIssue.timeline.map((ev) =>
                  ev.comment ? (
                    <div
                      key={ev.id}
                      className="p-md rounded bg-light-surface-sidebar dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline"
                    >
                      <div className="flex items-center gap-xs mb-xs">
                        <Avatar username={ev.author} size="xs" />
                        <p className="font-label text-label-md">{ev.author}</p>
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-label-sm">
                          · {ev.time}
                        </span>
                      </div>
                      <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {ev.comment}
                      </p>
                    </div>
                  ) : (
                    <div key={ev.id} className="flex items-center gap-sm">
                      <Avatar username={ev.author} size="sm" />
                      <span>
                        <span className="font-label">{ev.author}</span> {ev.text} ·{' '}
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {ev.time}
                        </span>
                      </span>
                    </div>
                  )
                )}
              </div>

              <form onSubmit={handleComment} className="flex flex-col gap-xs pt-md border-t border-light-outline dark:border-dark-outline">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add a comment to this issue..."
                  className="w-full px-md py-xs rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-body text-body-sm focus:ring-0"
                />
                <div className="flex items-center justify-between gap-sm pt-xs">
                  <button
                    type="button"
                    onClick={() => toggleIssueStatus(repo.owner, repo.name, activeIssue.id)}
                    className="px-md py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                  >
                    {activeIssue.status === 'open' ? 'Close issue' : 'Reopen issue'}
                  </button>
                  <button
                    type="submit"
                    className="px-md py-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
                  >
                    Comment
                  </button>
                </div>
              </form>
            </aside>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
