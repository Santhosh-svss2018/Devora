import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import { useApp } from '../context/AppContext';

export default function CreateRepoPage() {
  const { createRepo, orgs, currentUser } = useApp();
  const navigate = useNavigate();

  const [owner, setOwner] = useState('devora-core');
  const [name, setName] = useState('fast-diff-engine');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [initReadme, setInitReadme] = useState(true);
  const [gitignore, setGitignore] = useState('Rust');
  const [license, setLicense] = useState('MIT');

  const owners = [...Object.keys(orgs), currentUser.username];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const created = await createRepo({
      owner,
      name,
      description,
      visibility,
      initReadme,
      gitignore,
      license,
    });
    if (created) {
      navigate(`/${created.owner}/${created.name}`);
    }
  };

  const inputClass =
    'w-full px-md py-sm rounded bg-light-surface dark:bg-dark-surface-sidebar border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary dark:focus:border-dark-primary focus:ring-0';

  return (
    <AppLayout breadcrumb="New repository">
      <div className="max-w-3xl mx-auto w-full flex flex-col gap-xl">
        <div className="border-b border-light-outline dark:border-dark-outline pb-lg">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Repositories / New
          </p>
          <h1 className="font-headline text-headline-lg mt-xs">Create a new repository</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">
            A repository contains all project files, including revision history managed via the{' '}
            <code className="font-code text-code-sm text-light-primary dark:text-dark-primary">dev</code> CLI.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-lg p-xl flex flex-col gap-xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-md items-end">
            <label className="sm:col-span-4 flex flex-col gap-xs">
              <span className="font-label text-label-md">Owner</span>
              <select value={owner} onChange={(e) => setOwner(e.target.value)} className={inputClass}>
                {owners.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
            <label className="sm:col-span-8 flex flex-col gap-xs">
              <span className="font-label text-label-md">Repository name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="my-awesome-project"
                className={`${inputClass} font-code text-code-md`}
              />
            </label>
          </div>

          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md">
              Description{' '}
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant font-normal">
                (optional)
              </span>
            </span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Myers & Patience diff implementation with SIMD acceleration"
              className={inputClass}
            />
          </label>

          {/* Visibility Radio Cards */}
          <fieldset className="flex flex-col gap-md border-t border-light-outline dark:border-dark-outline pt-lg">
            <legend className="font-title text-title-md mb-sm">Visibility</legend>
            <label
              className={`flex items-start gap-md p-md rounded border cursor-pointer transition-colors ${
                visibility === 'public'
                  ? 'border-light-primary dark:border-dark-primary bg-light-surface-sidebar dark:bg-dark-surface-sidebar'
                  : 'border-light-outline dark:border-dark-outline hover:border-light-primary/60 dark:hover:border-dark-primary/60'
              }`}
            >
              <input
                type="radio"
                name="visibility"
                value="public"
                checked={visibility === 'public'}
                onChange={() => setVisibility('public')}
                className="mt-1 text-light-primary dark:text-dark-primary focus:ring-0"
              />
              <div>
                <p className="font-label text-label-lg flex items-center gap-xs">
                  <span className="material-symbols-outlined text-title-md">public</span>
                  Public
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Anyone on DEVORA can see this repository. You choose who can commit.
                </p>
              </div>
            </label>
            <label
              className={`flex items-start gap-md p-md rounded border cursor-pointer transition-colors ${
                visibility === 'private'
                  ? 'border-light-primary dark:border-dark-primary bg-light-surface-sidebar dark:bg-dark-surface-sidebar'
                  : 'border-light-outline dark:border-dark-outline hover:border-light-primary/60 dark:hover:border-dark-primary/60'
              }`}
            >
              <input
                type="radio"
                name="visibility"
                value="private"
                checked={visibility === 'private'}
                onChange={() => setVisibility('private')}
                className="mt-1 text-light-primary dark:text-dark-primary focus:ring-0"
              />
              <div>
                <p className="font-label text-label-lg flex items-center gap-xs">
                  <span className="material-symbols-outlined text-title-md">lock</span>
                  Private
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  You choose who can see and commit to this repository.
                </p>
              </div>
            </label>
          </fieldset>

          {/* Initialize Checkboxes */}
          <div className="flex flex-col gap-md border-t border-light-outline dark:border-dark-outline pt-lg">
            <h2 className="font-title text-title-md">Initialize this repository with:</h2>
            <label className="flex items-start gap-md cursor-pointer">
              <input
                type="checkbox"
                checked={initReadme}
                onChange={(e) => setInitReadme(e.target.checked)}
                className="mt-1 rounded text-light-primary dark:text-dark-primary focus:ring-0"
              />
              <div>
                <p className="font-label text-label-lg">Add a README file</p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  This is where you can write a long description and{' '}
                  <code className="font-code">dev clone</code> instructions.
                </p>
              </div>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-md pt-xs">
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md">Add .gitignore</span>
                <select value={gitignore} onChange={(e) => setGitignore(e.target.value)} className={inputClass}>
                  <option value="Rust">Rust</option>
                  <option value="Node">Node</option>
                  <option value="Python">Python</option>
                  <option value="Go">Go</option>
                  <option value="None">None</option>
                </select>
              </label>
              <label className="flex flex-col gap-xs">
                <span className="font-label text-label-md">Choose a license</span>
                <select value={license} onChange={(e) => setLicense(e.target.value)} className={inputClass}>
                  <option value="MIT">MIT</option>
                  <option value="Apache-2.0">Apache-2.0</option>
                  <option value="BSD-3-Clause">BSD-3-Clause</option>
                  <option value="None">None</option>
                </select>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-sm pt-md border-t border-light-outline dark:border-dark-outline">
            <Link
              to="/dashboard"
              className="px-md py-sm rounded border border-light-outline dark:border-dark-outline font-label text-label-lg hover:bg-light-surface-secondary dark:hover:bg-dark-surface-secondary"
            >
              Cancel
            </Link>
            <button
              type="submit"
              className="px-lg py-sm rounded bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-lg hover:opacity-90 transition-opacity"
            >
              Create repository
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
