import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import Avatar from './Avatar';
import DevoraLogo from './DevoraLogo';

export default function AppLayout({ children, breadcrumb, fullWidth = false }) {
  const { currentUser, repos, unreadCount, toast } = useApp();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef(null);

  // `/` keyboard shortcut to focus global search
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
        setMobileOpen(false);
        searchRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return repos.slice(0, 4);
    return repos.filter(
      (r) =>
        `${r.owner}/${r.name}`.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.language.toLowerCase().includes(q)
    );
  }, [search, repos]);

  const navItems = [
    { label: 'Overview', icon: 'dashboard', to: '/dashboard', match: location.pathname === '/dashboard' },
    {
      label: 'Repositories',
      icon: 'folder_code',
      to: '/devora-core/engine',
      match:
        location.pathname === '/devora-core/engine' ||
        location.pathname === '/new' ||
        (location.pathname.split('/').length === 3 &&
          !location.pathname.startsWith('/orgs') &&
          !location.pathname.startsWith('/profile')),
    },
    {
      label: 'Pull Requests',
      icon: 'call_merge',
      to: '/devora-core/engine/pulls',
      match: location.pathname.includes('/pulls'),
    },
    {
      label: 'Issues',
      icon: 'adjust',
      to: '/devora-core/engine/issues',
      match: location.pathname.includes('/issues'),
    },
    {
      label: 'Branches',
      icon: 'account_tree',
      to: '/devora-core/engine/branches',
      match: location.pathname.includes('/branches'),
    },
    {
      label: 'Organizations',
      icon: 'corporate_fare',
      to: '/orgs/devora-core',
      match: location.pathname.startsWith('/orgs'),
    },
    {
      label: 'Settings',
      icon: 'settings',
      to: '/settings',
      match: location.pathname === '/settings',
    },
  ];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchResults.length > 0) {
      navigate(`/${searchResults[0].owner}/${searchResults[0].name}`);
      setSearchFocused(false);
      setSearch('');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-30 h-14 px-lg border-b border-light-outline dark:border-dark-outline bg-light-surface-sidebar dark:bg-dark-surface-sidebar flex items-center justify-between gap-md">
        <div className="flex items-center gap-md min-w-0">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 768) {
                setMobileOpen((v) => !v);
              } else {
                setCollapsed((v) => !v);
              }
            }}
            aria-label="Toggle sidebar"
            className="inline-flex items-center justify-center w-9 h-9 rounded hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              menu
            </span>
          </button>

          <Link to="/dashboard" className="flex items-center gap-sm shrink-0">
            <DevoraLogo size="sm" />
          </Link>

          {breadcrumb && (
            <div className="hidden sm:flex items-center gap-sm min-w-0">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">/</span>
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                {breadcrumb}
              </span>
            </div>
          )}
        </div>

        {/* Global Search with / shortcut */}
        <div className="hidden md:flex flex-1 max-w-md relative">
          <form onSubmit={handleSearchSubmit} className="w-full relative flex items-center">
            <span
              className="material-symbols-outlined absolute left-md text-title-md text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
              placeholder="Search repositories, commits, PRs..."
              className="w-full pl-9 pr-10 py-1.5 rounded bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-0"
            />
            <kbd className="absolute right-sm px-1.5 py-0.5 rounded border border-light-outline dark:border-dark-outline font-code text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant leading-none">
              /
            </kbd>
          </form>

          {searchFocused && (
            <div className="absolute top-full left-0 right-0 mt-xs bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md shadow-xl overflow-hidden z-50">
              <div className="px-md py-xs border-b border-light-outline dark:border-dark-outline text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-between">
                <span>Repositories</span>
                <span className="font-code">{searchResults.length} matches</span>
              </div>
              {searchResults.length === 0 ? (
                <div className="px-md py-md text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No repositories matching “{search}”.
                </div>
              ) : (
                <div className="divide-y divide-light-outline-subtle dark:divide-dark-outline-subtle">
                  {searchResults.map((r) => (
                    <Link
                      key={r.id}
                      to={`/${r.owner}/${r.name}`}
                      onClick={() => setSearch('')}
                      className="px-md py-sm flex items-center justify-between hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
                    >
                      <div className="flex items-center gap-sm min-w-0">
                        <span className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary">
                          folder_code
                        </span>
                        <span className="font-code text-code-sm truncate">
                          {r.owner}/{r.name}
                        </span>
                      </div>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {r.language}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Global Actions */}
        <div className="flex items-center gap-sm shrink-0">
          <Link
            to="/new"
            title="Create repository"
            className="inline-flex items-center gap-xs px-sm py-xs rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary font-label text-label-md transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span className="hidden sm:inline">New</span>
          </Link>

          <Link
            to="/notifications"
            aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              notifications
            </span>
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary ring-2 ring-light-surface-sidebar dark:ring-dark-surface-sidebar" />
            )}
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center justify-center w-9 h-9 rounded hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          <Link to={`/profile/${currentUser.username}`} className="flex items-center pl-xs" title={currentUser.name}>
            <Avatar username={currentUser.username} size="md" />
          </Link>
        </div>
      </header>

      <div className="flex-1 flex min-w-0 relative">
        {/* Mobile Backdrop */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 md:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Collapsible Left Sidebar */}
        <aside
          className={`${
            mobileOpen ? 'fixed inset-y-14 left-0 z-40 flex' : 'hidden md:flex'
          } ${
            collapsed ? 'md:w-16' : 'w-60'
          } shrink-0 border-r border-light-outline dark:border-dark-outline bg-light-surface-sidebar dark:bg-dark-surface-sidebar p-md flex-col justify-between transition-[width] duration-150 sticky top-14 h-[calc(100vh-3.5rem)]`}
        >
          <nav aria-label="Workspace" className="flex flex-col gap-xs">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-md px-md py-sm rounded font-label text-label-lg transition-colors ${
                  item.match
                    ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary hover:text-light-on-surface dark:hover:text-dark-on-surface'
                } ${collapsed ? 'md:justify-center md:px-0' : ''}`}
              >
                <span
                  className={`material-symbols-outlined text-title-md shrink-0 ${
                    item.match ? 'text-light-primary dark:text-dark-primary' : ''
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className={collapsed ? 'md:hidden' : 'truncate'}>{item.label}</span>
              </Link>
            ))}

            <div className={`pt-md mt-md border-t border-light-outline dark:border-dark-outline ${collapsed ? 'md:hidden' : ''}`}>
              <p className="px-md pb-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Quick links
              </p>
              <Link
                to="/notifications"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between px-md py-xs rounded font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                <span className="flex items-center gap-sm">
                  <span className="material-symbols-outlined text-title-md">inbox</span>
                  <span>Inbox</span>
                </span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-code text-[11px] leading-none tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-sm px-md py-xs rounded font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                <span className="material-symbols-outlined text-title-md">explore</span>
                <span>Explore</span>
              </Link>
            </div>
          </nav>

          <div
            className={`pt-lg border-t border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant ${
              collapsed ? 'md:hidden' : ''
            }`}
          >
            Signed in as{' '}
            <Link
              to={`/profile/${currentUser.username}`}
              className="font-code text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary"
            >
              @{currentUser.username}
            </Link>
          </div>
        </aside>

        {/* Main Content */}
        <main
          className={`flex-1 min-w-0 p-lg sm:p-xl ${
            fullWidth ? 'w-full' : 'max-w-7xl mx-auto w-full'
          }`}
        >
          {children}
        </main>
      </div>

      {/* Interactive Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-lg right-lg z-50 px-lg py-md rounded-md border shadow-xl flex items-center gap-sm font-label text-label-md ${
            toast.tone === 'danger'
              ? 'bg-light-danger-subtle dark:bg-dark-danger-subtle border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger'
              : toast.tone === 'warning'
              ? 'bg-light-warning-subtle dark:bg-dark-warning-subtle border-light-warning dark:border-dark-warning text-light-warning dark:text-dark-warning'
              : 'bg-light-surface-card dark:bg-dark-surface-card border-light-success dark:border-dark-success text-light-on-surface dark:text-dark-on-surface'
          }`}
        >
          <span
            className={`material-symbols-outlined text-title-md ${
              toast.tone === 'danger'
                ? 'text-light-danger dark:text-dark-danger'
                : toast.tone === 'warning'
                ? 'text-light-warning dark:text-dark-warning'
                : 'text-light-success dark:text-dark-success'
            }`}
          >
            {toast.tone === 'danger' ? 'delete' : toast.tone === 'warning' ? 'info' : 'check_circle'}
          </span>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
