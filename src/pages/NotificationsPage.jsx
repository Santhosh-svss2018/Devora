import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import { useApp } from '../context/AppContext';

export default function NotificationsPage() {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useApp();
  const [filter, setFilter] = useState('all');

  const visible = useMemo(
    () => (filter === 'unread' ? notifications.filter((n) => !n.read) : notifications),
    [notifications, filter]
  );

  const iconForType = (type) => {
    switch (type) {
      case 'review':
        return { icon: 'call_merge', cls: 'text-light-success dark:text-dark-success' };
      case 'issue':
        return { icon: 'adjust', cls: 'text-light-warning dark:text-dark-warning' };
      case 'mention':
        return { icon: 'alternate_email', cls: 'text-light-danger dark:text-dark-danger' };
      case 'org':
        return { icon: 'corporate_fare', cls: 'text-light-primary dark:text-dark-primary' };
      default:
        return { icon: 'sell', cls: 'text-light-primary dark:text-dark-primary' };
    }
  };

  return (
    <AppLayout breadcrumb="Notifications">
      <div className="max-w-5xl mx-auto w-full flex flex-col gap-lg">
        <div className="flex flex-wrap items-center justify-between gap-md">
          <div>
            <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Inbox / Notifications
            </p>
            <h1 className="font-headline text-headline-lg mt-xs">
              Notifications{' '}
              {unreadCount > 0 && (
                <span className="ml-sm px-sm py-0.5 rounded-full bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary font-label text-label-sm align-middle tabular-nums">
                  {unreadCount} unread
                </span>
              )}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-sm">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-md py-xs rounded border font-label text-label-md transition-colors ${
                filter === 'all'
                  ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                  : 'border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-md py-xs rounded border font-label text-label-md transition-colors ${
                filter === 'unread'
                  ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                  : 'border-light-outline dark:border-dark-outline text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              Unread ({unreadCount})
            </button>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={unreadCount === 0}
              className="px-md py-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Mark all as read
            </button>
          </div>
        </div>

        <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md divide-y divide-light-outline dark:divide-dark-outline">
          {visible.length === 0 ? (
            <div className="px-lg py-2xl text-center flex flex-col items-center gap-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="material-symbols-outlined text-headline-lg text-light-success dark:text-dark-success">
                done_all
              </span>
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                You&apos;re all caught up!
              </p>
              <p className="font-body text-body-sm">No unread notifications remain in your inbox.</p>
            </div>
          ) : (
            visible.map((notif) => {
              const typeMeta = iconForType(notif.type);
              return (
                <div
                  key={notif.id}
                  className={`px-lg py-md flex flex-col sm:flex-row sm:items-center justify-between gap-md transition-colors ${
                    notif.read ? 'opacity-80' : 'bg-light-primary/[0.03] dark:bg-dark-primary/[0.05]'
                  }`}
                >
                  <div className="flex items-start gap-md min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full mt-2 shrink-0 ${
                        notif.read ? 'bg-transparent' : 'bg-light-primary dark:bg-dark-primary'
                      }`}
                    />
                    <span className={`material-symbols-outlined text-title-md mt-1 shrink-0 ${typeMeta.cls}`}>
                      {typeMeta.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="font-title text-title-md">{notif.title}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {notif.meta} · {notif.time}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-xs shrink-0 pl-8 sm:pl-0">
                    {!notif.read && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(notif.id)}
                        className="px-sm py-xs rounded font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                      >
                        Mark read
                      </button>
                    )}
                    <Link
                      to={notif.link}
                      onClick={() => markNotificationRead(notif.id)}
                      className="px-md py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                    >
                      {notif.cta}
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </AppLayout>
  );
}
