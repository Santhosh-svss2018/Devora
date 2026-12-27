import { useState } from 'react';
import AppLayout from '../components/AppLayout';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';

const SECTIONS = [
  { id: 'profile', label: 'Profile', icon: 'person' },
  { id: 'security', label: 'Password & security', icon: 'shield_lock' },
  { id: 'ssh', label: 'SSH keys & tokens', icon: 'key' },
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'notifications', label: 'Notifications', icon: 'notifications' },
];

export default function UserSettingsPage() {
  const {
    currentUser,
    updateProfile,
    sshKeys,
    addSshKey,
    deleteSshKey,
    tokens,
    addToken,
    deleteToken,
    showToast,
  } = useApp();
  const { theme, setTheme } = useTheme();

  const [activeSection, setActiveSection] = useState('profile');
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [bio, setBio] = useState(currentUser.bio);
  const [location, setLocation] = useState(currentUser.location);

  // Security
  const [twoFaEnabled, setTwoFaEnabled] = useState(true);

  // SSH Key & Token forms
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [keyTitle, setKeyTitle] = useState('');
  const [keyValue, setKeyValue] = useState('');
  const [showTokenForm, setShowTokenForm] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [tokenScope, setTokenScope] = useState('repo:write, read:org');

  // Notification prefs
  const [prefs, setPrefs] = useState({
    reviewRequests: true,
    mentions: true,
    ciFailures: true,
    weeklyDigest: false,
  });

  const handleSaveProfile = (e) => {
    e.preventDefault();
    updateProfile({ name, email, bio, location });
  };

  const handleAddKey = (e) => {
    e.preventDefault();
    if (!keyTitle.trim()) return;
    addSshKey(keyTitle.trim(), keyValue || 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5');
    setKeyTitle('');
    setKeyValue('');
    setShowKeyForm(false);
  };

  const handleAddToken = (e) => {
    e.preventDefault();
    if (!tokenName.trim()) return;
    addToken(tokenName.trim(), tokenScope);
    setTokenName('');
    setShowTokenForm(false);
  };

  const inputClass =
    'px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline font-body text-body-md focus:ring-0 focus:border-light-primary dark:focus:border-dark-primary';

  return (
    <AppLayout breadcrumb="User Settings">
      <div className="max-w-6xl mx-auto w-full grid grid-cols-1 md:grid-cols-12 gap-xl items-start">
        {/* Left Settings Sidebar */}
        <aside className="md:col-span-3 flex flex-row md:flex-col gap-xs overflow-x-auto pb-sm md:pb-0">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSection(s.id)}
              className={`flex items-center gap-sm px-md py-sm rounded font-label text-label-lg text-left whitespace-nowrap transition-colors ${
                activeSection === s.id
                  ? 'bg-light-surface-secondary dark:bg-dark-surface-secondary text-light-on-surface dark:text-dark-on-surface'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary'
              }`}
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  activeSection === s.id ? 'text-light-primary dark:text-dark-primary' : ''
                }`}
              >
                {s.icon}
              </span>
              <span>{s.label}</span>
            </button>
          ))}
        </aside>

        {/* Settings Content */}
        <div className="md:col-span-9 flex flex-col gap-xl min-w-0">
          {activeSection === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-md"
            >
              <h1 className="font-headline text-headline-md">Public profile</h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Display name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Public email</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md">Bio</span>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md">Location</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={inputClass}
                />
              </label>
              <div className="pt-xs">
                <button
                  type="submit"
                  className="px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90"
                >
                  Update profile
                </button>
              </div>
            </form>
          )}

          {activeSection === 'security' && (
            <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-lg">
              <h1 className="font-headline text-headline-md">Password &amp; security</h1>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  showToast('Password changed successfully');
                }}
                className="flex flex-col gap-md pb-lg border-b border-light-outline dark:border-dark-outline"
              >
                <label className="flex flex-col gap-xs">
                  <span className="font-label text-label-md">Current password</span>
                  <input type="password" placeholder="••••••••••••" className={inputClass} />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                  <label className="flex flex-col gap-xs">
                    <span className="font-label text-label-md">New password</span>
                    <input type="password" placeholder="Minimum 12 characters" className={inputClass} />
                  </label>
                  <label className="flex flex-col gap-xs">
                    <span className="font-label text-label-md">Confirm new password</span>
                    <input type="password" placeholder="Re-enter password" className={inputClass} />
                  </label>
                </div>
                <div>
                  <button
                    type="submit"
                    className="px-lg py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                  >
                    Update password
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-md">
                <div>
                  <p className="font-title text-title-md">Two-factor authentication (TOTP)</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Protects your account and <code className="font-code">dev</code> CLI token issuance with an authenticator app.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTwoFaEnabled((v) => !v);
                    showToast(twoFaEnabled ? '2FA disabled' : '2FA enabled', twoFaEnabled ? 'warning' : 'success');
                  }}
                  className={`px-md py-sm rounded font-label text-label-md border ${
                    twoFaEnabled
                      ? 'bg-light-success-subtle dark:bg-dark-success-subtle border-light-success text-light-success dark:text-dark-success'
                      : 'border-light-outline dark:border-dark-outline'
                  }`}
                >
                  {twoFaEnabled ? 'Enabled (Disable)' : 'Enable 2FA'}
                </button>
              </div>
            </section>
          )}

          {activeSection === 'ssh' && (
            <div className="flex flex-col gap-lg">
              <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <h1 className="font-headline text-headline-md">SSH keys</h1>
                  <button
                    type="button"
                    onClick={() => setShowKeyForm((v) => !v)}
                    className="px-md py-xs rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-sm"
                  >
                    New SSH key
                  </button>
                </div>

                {showKeyForm && (
                  <form onSubmit={handleAddKey} className="p-md rounded bg-light-surface-sidebar dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline flex flex-col gap-sm">
                    <input
                      type="text"
                      required
                      value={keyTitle}
                      onChange={(e) => setKeyTitle(e.target.value)}
                      placeholder="Key title (e.g. Work Laptop Ed25519)"
                      className={inputClass}
                    />
                    <textarea
                      rows={2}
                      value={keyValue}
                      onChange={(e) => setKeyValue(e.target.value)}
                      placeholder="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA..."
                      className={`${inputClass} font-code text-code-sm`}
                    />
                    <div className="flex justify-end gap-xs">
                      <button
                        type="button"
                        onClick={() => setShowKeyForm(false)}
                        className="px-md py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-md py-xs rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-sm"
                      >
                        Add key
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex flex-col gap-sm">
                  {sshKeys.map((k) => (
                    <div
                      key={k.id}
                      className="p-md rounded bg-light-surface-sidebar dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline flex flex-wrap items-center justify-between gap-md"
                    >
                      <div className="min-w-0">
                        <p className="font-label text-label-md">{k.title}</p>
                        <p className="font-code text-code-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                          {k.fingerprint}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {k.added} · Last used {k.lastUsed}
                        </p>
                      </div>
                      <div className="flex items-center gap-sm">
                        <span className="font-label text-label-sm text-light-success dark:text-dark-success">
                          {k.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteSshKey(k.id)}
                          className="px-sm py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-danger dark:text-dark-danger"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-md">
                <div className="flex items-center justify-between gap-sm">
                  <h2 className="font-title text-title-md">Personal access tokens (<code className="font-code">dev</code> CLI)</h2>
                  <button
                    type="button"
                    onClick={() => setShowTokenForm((v) => !v)}
                    className="px-md py-xs rounded bg-light-surface-secondary dark:bg-dark-surface-secondary border border-light-outline dark:border-dark-outline font-label text-label-sm"
                  >
                    Generate token
                  </button>
                </div>

                {showTokenForm && (
                  <form onSubmit={handleAddToken} className="p-md rounded bg-light-surface-sidebar dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline flex flex-wrap gap-sm items-end">
                    <label className="flex-1 min-w-[180px] flex flex-col gap-xs">
                      <span className="font-label text-label-sm">Token note</span>
                      <input
                        type="text"
                        required
                        value={tokenName}
                        onChange={(e) => setTokenName(e.target.value)}
                        placeholder="dev-cli-ci"
                        className={`${inputClass} text-code-sm`}
                      />
                    </label>
                    <label className="flex flex-col gap-xs">
                      <span className="font-label text-label-sm">Scope</span>
                      <select
                        value={tokenScope}
                        onChange={(e) => setTokenScope(e.target.value)}
                        className={`${inputClass} text-code-sm`}
                      >
                        <option>repo:write, read:org</option>
                        <option>repo:read</option>
                        <option>admin:org</option>
                      </select>
                    </label>
                    <button
                      type="submit"
                      className="px-md py-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
                    >
                      Create
                    </button>
                  </form>
                )}

                <div className="divide-y divide-light-outline dark:divide-dark-outline border border-light-outline dark:border-dark-outline rounded">
                  {tokens.map((tok) => (
                    <div key={tok.id} className="p-md flex flex-wrap items-center justify-between gap-md">
                      <div>
                        <p className="font-code text-code-md">{tok.name}</p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Scopes: <span className="font-code">{tok.scope}</span> · {tok.expires} · Used {tok.lastUsed}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteToken(tok.id)}
                        className="px-sm py-xs rounded border border-light-outline dark:border-dark-outline font-label text-label-sm text-light-danger dark:text-dark-danger"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeSection === 'appearance' && (
            <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-md">
              <h1 className="font-headline text-headline-md">Appearance</h1>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Choose how DEVORA looks to you. Selection persists in{' '}
                <code className="font-code">localStorage</code> (<code className="font-code">devora_theme</code>).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-md pt-xs">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`p-lg rounded-md border text-left transition-colors flex flex-col gap-sm ${
                    theme === 'dark'
                      ? 'border-light-primary dark:border-dark-primary ring-1 ring-light-primary dark:ring-dark-primary'
                      : 'border-light-outline dark:border-dark-outline hover:border-light-primary/60 dark:hover:border-dark-primary/60'
                  }`}
                >
                  <div className="h-20 rounded border border-[#30363D] bg-[#0D1117] p-sm flex flex-col gap-xs">
                    <div className="flex items-center gap-xs">
                      <span className="w-2 h-2 rounded-full bg-[#2F81F7]" />
                      <span className="w-16 h-2 rounded bg-[#21262D]" />
                    </div>
                    <div className="w-full h-3 rounded bg-[#161B22] border border-[#30363D]" />
                    <div className="w-2/3 h-3 rounded bg-[#12261E] border border-[#3FB950]/40" />
                  </div>
                  <div>
                    <p className="font-label text-label-lg">Dark theme (Primary)</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Low-glare developer workspace
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`p-lg rounded-md border text-left transition-colors flex flex-col gap-sm ${
                    theme === 'light'
                      ? 'border-light-primary dark:border-dark-primary ring-1 ring-light-primary dark:ring-dark-primary'
                      : 'border-light-outline dark:border-dark-outline hover:border-light-primary/60 dark:hover:border-dark-primary/60'
                  }`}
                >
                  <div className="h-20 rounded border border-[#D1D9E0] bg-[#FFFFFF] p-sm flex flex-col gap-xs">
                    <div className="flex items-center gap-xs">
                      <span className="w-2 h-2 rounded-full bg-[#0969DA]" />
                      <span className="w-16 h-2 rounded bg-[#F3F4F6]" />
                    </div>
                    <div className="w-full h-3 rounded bg-[#F6F8FA] border border-[#D1D9E0]" />
                    <div className="w-2/3 h-3 rounded bg-[#DAFBE1] border border-[#1A7F37]/40" />
                  </div>
                  <div>
                    <p className="font-label text-label-lg">Light theme (Alternative)</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      High-brightness daylight mode
                    </p>
                  </div>
                </button>
              </div>
            </section>
          )}

          {activeSection === 'notifications' && (
            <section className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-md p-xl flex flex-col gap-md">
              <h1 className="font-headline text-headline-md">Notification preferences</h1>
              {[
                { key: 'reviewRequests', label: 'Pull request review requests', desc: 'Notify when teammates request your review.' },
                { key: 'mentions', label: '@mentions in issues and diffs', desc: 'Notify when someone tags @elena-vance.' },
                { key: 'ciFailures', label: 'Failed CI status checks', desc: 'Alert immediately when a check fails on your branch.' },
                { key: 'weeklyDigest', label: 'Weekly activity digest', desc: 'Receive a Monday summary of repository metrics.' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-md py-sm border-b last:border-b-0 border-light-outline dark:border-dark-outline cursor-pointer"
                >
                  <div>
                    <p className="font-label text-label-lg">{item.label}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.desc}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={(e) => {
                      setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }));
                      showToast('Notification preference updated');
                    }}
                    className="rounded text-light-primary dark:text-dark-primary focus:ring-0"
                  />
                </label>
              ))}
            </section>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
