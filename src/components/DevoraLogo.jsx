export default function DevoraLogo({ size = 'md', showWordmark = true }) {
  const iconClass = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  return (
    <span className="inline-flex items-center gap-sm shrink-0">
      <svg className={`${iconClass} shrink-0`} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect
          width="32"
          height="32"
          rx="7"
          className="fill-light-surface-card dark:fill-dark-surface-card stroke-light-outline dark:stroke-dark-outline"
          strokeWidth="1.5"
        />
        <path
          d="M9 8h6.5c4.694 0 8.5 3.582 8.5 8s-3.806 8-8.5 8H9V8z"
          className="stroke-light-primary dark:stroke-dark-primary"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M13 12v8"
          className="stroke-light-on-surface dark:stroke-dark-on-surface"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="18.5" cy="16" r="2.25" className="fill-light-success dark:fill-dark-success" />
      </svg>
      {showWordmark && (
        <span className="font-headline text-title-md tracking-tight text-light-on-surface dark:text-dark-on-surface">
          DEVORA
        </span>
      )}
    </span>
  );
}
