import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import Avatar from '../components/Avatar';
import { useApp } from '../context/AppContext';

export default function CodeReviewPage() {
  const { owner, repo: repoName, id } = useParams();
  const { getRepo, repos, updateReviewStatus, resolveReviewThread, replyReviewThread } = useApp();
  const repo = getRepo(owner, repoName) || repos[0];
  const prId = Number(id);
  const pr =
    repo.pullRequests.find((p) => p.id === prId) ||
    repo.pullRequests.find((p) => p.reviewFiles?.length) ||
    repo.pullRequests[0];

  const [replyDrafts, setReplyDrafts] = useState({});
  const [openReply, setOpenReply] = useState({});

  const fallbackFiles = [
    {
      filename: 'src/delta_stream.rs',
      additions: 42,
      deletions: 11,
      left: [
        { num: 42, type: 'ctx', text: 'pub async fn send_chunk(&mut self, buf: &[u8]) {' },
        { num: 43, type: 'del', text: '    self.tx.send(buf.to_vec()).await.unwrap();' },
        { num: 44, type: 'ctx', text: '}' },
      ],
      right: [
        { num: 42, type: 'ctx', text: 'pub async fn send_chunk(&mut self, buf: Bytes) -> Result<()> {' },
        { num: 43, type: 'add', text: '    self.tx.send(buf).await.map_err(StreamError::Closed)?;' },
        { num: 44, type: 'add', text: '    Ok(())' },
        { num: 45, type: 'ctx', text: '}' },
      ],
      threads: [],
    },
  ];

  const files = pr?.reviewFiles?.length ? pr.reviewFiles : fallbackFiles;
  const approvedCount = pr ? pr.reviewers.filter((r) => r.status === 'approved').length : 0;

  const handleReplySubmit = (e, threadId) => {
    e.preventDefault();
    const text = (replyDrafts[threadId] || '').trim();
    if (!text || !pr) return;
    replyReviewThread(repo.owner, repo.name, pr.id, threadId, text);
    setReplyDrafts((prev) => ({ ...prev, [threadId]: '' }));
    setOpenReply((prev) => ({ ...prev, [threadId]: false }));
  };

  return (
    <AppLayout breadcrumb={`${repo.owner} / ${repo.name} / PR #${pr?.id || id} Review`}>
      <div className="flex flex-col gap-lg">
        {/* Sticky-feeling Review Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md pb-md border-b border-light-outline dark:border-dark-outline">
          <div className="flex flex-col gap-xs min-w-0">
            <Link
              to={`/${repo.owner}/${repo.name}/pulls`}
              className="inline-flex items-center gap-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline self-start"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_back
              </span>
              Back to PR #{pr?.id || id}
            </Link>
            <h1 className="font-headline text-headline-md truncate">
              {pr?.title || 'Pull Request Code Review'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-sm shrink-0">
            <span className="px-sm py-xs rounded-full bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success font-label text-label-sm tabular-nums">
              {approvedCount}/{pr?.reviewers.length || 2} approvals
            </span>
            <button
              type="button"
              onClick={() => pr && updateReviewStatus(repo.owner, repo.name, pr.id, 'changes_requested')}
              className="px-md py-xs rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-md text-light-warning dark:text-dark-warning hover:border-light-warning"
            >
              Request changes
            </button>
            <button
              type="button"
              onClick={() => pr && updateReviewStatus(repo.owner, repo.name, pr.id, 'approved')}
              className="px-lg py-xs rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-md hover:opacity-90"
            >
              Approve changes
            </button>
          </div>
        </div>

        {/* Review Diff Files */}
        {files.map((file) => (
          <section
            key={file.filename}
            className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md overflow-hidden"
          >
            <div className="px-lg py-md bg-light-surface-sidebar dark:bg-dark-surface-secondary border-b border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-sm">
              <div className="flex items-center gap-md">
                <span className="font-code text-code-md">{file.filename}</span>
                <span className="font-code text-code-sm text-light-success dark:text-dark-success">
                  +{file.additions}
                </span>
                <span className="font-code text-code-sm text-light-danger dark:text-dark-danger">
                  −{file.deletions}
                </span>
              </div>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {file.threads.filter((t) => !t.resolved).length} unresolved{' '}
                {file.threads.filter((t) => !t.resolved).length === 1 ? 'thread' : 'threads'}
              </span>
            </div>

            {/* Side-by-Side Diff */}
            <div className="grid grid-cols-1 md:grid-cols-2 font-code text-code-sm divide-y md:divide-y-0 md:divide-x divide-light-outline dark:divide-dark-outline">
              <div className="overflow-x-auto">
                <div className="px-md py-xs bg-light-surface-sidebar dark:bg-dark-surface-sidebar border-b border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Base ({pr?.targetBranch || 'main'})
                </div>
                <div className="p-md flex flex-col gap-xs">
                  {file.left.map((line) => (
                    <div
                      key={`l-${line.num}`}
                      className={`px-sm py-xs whitespace-pre ${
                        line.type === 'del'
                          ? 'bg-light-danger-subtle dark:bg-dark-danger-subtle text-light-danger dark:text-dark-danger'
                          : ''
                      }`}
                    >
                      <span className="inline-block w-8 select-none opacity-60 tabular-nums">{line.num}</span>
                      <span className="inline-block w-4 select-none">{line.type === 'del' ? '−' : ' '}</span>
                      {line.text}
                    </div>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <div className="px-md py-xs bg-light-surface-sidebar dark:bg-dark-surface-sidebar border-b border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Head ({pr?.sourceBranch || 'feat/http2-delta'})
                </div>
                <div className="p-md flex flex-col gap-xs">
                  {file.right.map((line) => (
                    <div
                      key={`r-${line.num}`}
                      className={`px-sm py-xs whitespace-pre ${
                        line.type === 'add'
                          ? 'bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success'
                          : ''
                      }`}
                    >
                      <span className="inline-block w-8 select-none opacity-60 tabular-nums">{line.num}</span>
                      <span className="inline-block w-4 select-none">{line.type === 'add' ? '+' : ' '}</span>
                      {line.text}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Inline Line-Level Review Threads */}
            {file.threads.length > 0 && (
              <div className="border-t border-light-outline dark:border-dark-outline bg-light-surface-sidebar dark:bg-dark-surface-sidebar divide-y divide-light-outline dark:divide-dark-outline">
                {file.threads.map((thread) => (
                  <div key={thread.id} className="p-lg flex flex-col gap-md">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-md">
                      <div className="flex items-start gap-md min-w-0">
                        <Avatar username={thread.author} size="md" />
                        <div className="min-w-0">
                          <p className="font-label text-label-md flex flex-wrap items-center gap-xs">
                            <span>{thread.author}</span>
                            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant font-normal">
                              commented on line {thread.line} · {thread.time}
                            </span>
                            {thread.resolved && (
                              <span className="px-sm py-0.5 rounded-full bg-light-success-subtle dark:bg-dark-success-subtle text-light-success dark:text-dark-success font-label text-[11px]">
                                Resolved
                              </span>
                            )}
                          </p>
                          <p
                            className={`font-body text-body-md mt-xs ${
                              thread.resolved ? 'line-through opacity-65' : ''
                            }`}
                          >
                            {thread.body}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-xs shrink-0">
                        <button
                          type="button"
                          onClick={() => setOpenReply((prev) => ({ ...prev, [thread.id]: !prev[thread.id] }))}
                          className="px-md py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                        >
                          Reply
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveReviewThread(repo.owner, repo.name, pr.id, thread.id)}
                          className={`px-md py-xs rounded border font-label text-label-sm transition-colors ${
                            thread.resolved
                              ? 'border-light-success/50 text-light-success dark:text-dark-success bg-light-success-subtle dark:bg-dark-success-subtle'
                              : 'border-light-outline dark:border-dark-outline hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary'
                          }`}
                        >
                          {thread.resolved ? 'Resolved' : 'Resolve conversation'}
                        </button>
                      </div>
                    </div>

                    {thread.replies?.length > 0 && (
                      <div className="pl-11 flex flex-col gap-sm">
                        {thread.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className="p-md rounded bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline flex items-start gap-sm"
                          >
                            <Avatar username={rep.author} size="sm" />
                            <div>
                              <p className="font-label text-label-sm">
                                {rep.author}{' '}
                                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant font-normal">
                                  · {rep.time}
                                </span>
                              </p>
                              <p className="font-body text-body-sm mt-0.5">{rep.body}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {openReply[thread.id] && (
                      <form onSubmit={(e) => handleReplySubmit(e, thread.id)} className="pl-11 flex flex-col gap-xs">
                        <textarea
                          rows={2}
                          value={replyDrafts[thread.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [thread.id]: e.target.value }))
                          }
                          placeholder="Write a reply..."
                          className="w-full px-md py-xs rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline font-body text-body-sm focus:ring-0"
                        />
                        <div className="flex justify-end gap-xs">
                          <button
                            type="button"
                            onClick={() => setOpenReply((prev) => ({ ...prev, [thread.id]: false }))}
                            className="px-sm py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-md py-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
                          >
                            Post reply
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </AppLayout>
  );
}
