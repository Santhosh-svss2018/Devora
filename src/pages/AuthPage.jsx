import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import DevoraLogo from '../components/DevoraLogo';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';

const TABS = [
  { id: 'login', label: 'Sign in' },
  { id: 'register', label: 'Create account' },
  { id: 'forgot', label: 'Forgot password' },
  { id: 'reset', label: 'Reset password' },
  { id: 'verify', label: 'Email verify' },
  { id: 'twofa', label: '2FA' },
];

export default function AuthPage() {
  const { isDark, toggleTheme } = useTheme();
  const { showToast, login, register } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [tab, setTab] = useState('login');
  const [username, setUsername] = useState('elena-vance');
  const [email, setEmail] = useState('elena@helixdb.dev');
  const [password, setPassword] = useState('devora1234');
  const [regUser, setRegUser] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [verifyCode, setVerifyCode] = useState('849201');
  const [totpCode, setTotpCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const hash = location.hash.replace('#', '');
    if (TABS.some((t) => t.id === hash)) {
      setTab(hash);
    }
  }, [location.hash]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    const result = await login({ username, password });
    setSubmitting(false);
    if (result.ok) {
      navigate('/dashboard');
    } else {
      setAuthError(result.error);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (regPass !== regConfirm) {
      setAuthError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    const result = await register({ username: regUser, email, password: regPass });
    setSubmitting(false);
    if (result.ok) {
      navigate('/dashboard');
    } else {
      setAuthError(result.error);
    }
  };

  const inputClass =
    'w-full px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary dark:focus:border-dark-primary focus:ring-0';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <header className="px-lg sm:px-xl h-16 flex items-center justify-between border-b border-light-outline dark:border-dark-outline bg-light-surface-sidebar dark:bg-dark-surface-sidebar">
        <Link to="/" className="flex items-center gap-sm">
          <DevoraLogo />
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            {isDark ? 'light_mode' : 'dark_mode'}
          </span>
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-lg sm:p-xl gap-xl">
        {/* 6 Interactive Auth Flow Tabs */}
        <div
          className="w-full max-w-2xl flex flex-wrap items-center justify-center gap-xs bg-light-surface-sidebar dark:bg-dark-surface-sidebar p-xs rounded-md border border-light-outline dark:border-dark-outline"
          role="tablist"
          aria-label="Authentication views"
        >
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`px-md py-xs rounded font-label text-label-md transition-colors ${
                  active
                    ? 'bg-light-surface-card dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface border border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Centered Auth Card */}
        <div className="w-full max-w-md bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-lg">
          {tab === 'login' && (
            <section className="flex flex-col gap-lg">
              <div>
                <h1 className="font-headline text-headline-md">Sign in to DEVORA</h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
                  Code. Collaborate. Create.
                </p>
              </div>
              <form onSubmit={handleLogin} className="flex flex-col gap-md">
                {authError && (
                  <div className="p-sm rounded bg-light-danger-subtle dark:bg-dark-danger-subtle border border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger font-body text-body-sm">
                    {authError}
                  </div>
                )}
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Username or email address</span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md">Password</span>
                    <button
                      type="button"
                      onClick={() => setTab('forgot')}
                      className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-xs px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60"
                >
                  {submitting ? 'Signing in...' : 'Sign in'}
                </button>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-center">
                  Demo account: <code className="font-code">elena-vance</code> /{' '}
                  <code className="font-code">devora1234</code>
                </p>
              </form>
              <div className="border-t border-light-outline dark:border-dark-outline pt-md flex flex-col gap-sm">
                <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-center">
                  OAuth providers (coming soon)
                </p>
                <div className="grid grid-cols-2 gap-sm">
                  <button
                    type="button"
                    disabled
                    className="flex items-center justify-center gap-xs px-md py-sm rounded border border-light-outline dark:border-dark-outline bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-60 cursor-not-allowed font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">key</span>
                    <span>SSO / SAML</span>
                  </button>
                  <button
                    type="button"
                    disabled
                    className="flex items-center justify-center gap-xs px-md py-sm rounded border border-light-outline dark:border-dark-outline bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-60 cursor-not-allowed font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">passkey</span>
                    <span>Passkey</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {tab === 'register' && (
            <section className="flex flex-col gap-lg">
              <div>
                <h1 className="font-headline text-headline-md">Create your DEVORA account</h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
                  Start hosting repositories and collaborating with your team.
                </p>
              </div>
              <form onSubmit={handleRegister} className="flex flex-col gap-md">
                {authError && (
                  <div className="p-sm rounded bg-light-danger-subtle dark:bg-dark-danger-subtle border border-light-danger dark:border-dark-danger text-light-danger dark:text-dark-danger font-body text-body-sm">
                    {authError}
                  </div>
                )}
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Username</span>
                  <input
                    type="text"
                    required
                    value={regUser}
                    onChange={(e) => setRegUser(e.target.value)}
                    placeholder="e.g. elena-vance"
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Email</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="elena@helixdb.dev"
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Password</span>
                  <input
                    type="password"
                    required
                    value={regPass}
                    onChange={(e) => setRegPass(e.target.value)}
                    placeholder="Minimum 12 characters"
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Confirm password</span>
                  <input
                    type="password"
                    required
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    className={inputClass}
                  />
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-xs px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60"
                >
                  {submitting ? 'Creating account...' : 'Create account'}
                </button>
              </form>
            </section>
          )}

          {tab === 'forgot' && (
            <section className="flex flex-col gap-lg">
              <div>
                <h1 className="font-headline text-headline-md">Reset your password</h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
                  Enter your verified email address and we will send a recovery link.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  showToast('Password reset link sent to your email');
                  setTab('reset');
                }}
                className="flex flex-col gap-md"
              >
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Email address</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="elena@helixdb.dev"
                    className={inputClass}
                  />
                </label>
                <button
                  type="submit"
                  className="w-full px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90"
                >
                  Send password reset email
                </button>
              </form>
            </section>
          )}

          {tab === 'reset' && (
            <section className="flex flex-col gap-lg">
              <div>
                <h1 className="font-headline text-headline-md">Set a new password</h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
                  Choose a strong password for <span className="font-code">@elena-vance</span>.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  showToast('Password updated successfully');
                  setTab('login');
                }}
                className="flex flex-col gap-md"
              >
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">New password</span>
                  <input type="password" required placeholder="Minimum 12 characters" className={inputClass} />
                </label>
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Confirm new password</span>
                  <input type="password" required placeholder="Confirm new password" className={inputClass} />
                </label>
                <button
                  type="submit"
                  className="w-full px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90"
                >
                  Update password
                </button>
              </form>
            </section>
          )}

          {tab === 'verify' && (
            <section className="flex flex-col gap-lg">
              <div className="flex items-center gap-sm text-light-primary dark:text-dark-primary">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  mark_email_read
                </span>
                <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Verify your email
                </h1>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                We sent a 6-digit verification code to{' '}
                <span className="font-code text-light-on-surface dark:text-dark-on-surface">{email}</span>.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  showToast('Email address verified');
                  setTab('twofa');
                }}
                className="flex flex-col gap-md"
              >
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Verification code</span>
                  <input
                    type="text"
                    maxLength={6}
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className={`${inputClass} font-code text-headline-sm tracking-[0.4em] text-center`}
                  />
                </label>
                <button
                  type="submit"
                  className="w-full px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90"
                >
                  Verify email address
                </button>
              </form>
            </section>
          )}

          {tab === 'twofa' && (
            <section className="flex flex-col gap-lg">
              <div className="flex items-center gap-sm text-light-success dark:text-dark-success">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  shield_lock
                </span>
                <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Two-factor authentication
                </h1>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Open your authenticator app and enter the 6-digit TOTP code for DEVORA.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  showToast('2FA verified — welcome back!');
                  navigate('/dashboard');
                }}
                className="flex flex-col gap-md"
              >
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Authentication code</span>
                  <input
                    type="text"
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className={`${inputClass} font-code text-headline-sm tracking-[0.4em] text-center`}
                  />
                </label>
                <button
                  type="submit"
                  className="w-full px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90"
                >
                  Verify and continue
                </button>
              </form>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
