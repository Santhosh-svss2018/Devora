import { useApp } from '../context/AppContext';

const SIZE_CLASSES = {
  xs: 'w-5 h-5 text-[10px]',
  sm: 'w-6 h-6 text-[10px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-9 h-9 text-xs',
  xl: 'w-10 h-10 text-sm',
  '2xl': 'w-44 h-44 text-5xl',
};

export default function Avatar({ username, size = 'md', className = '' }) {
  const { users } = useApp();
  const user = users[username] || {
    name: username || 'Developer',
    initials: (username || 'DV').slice(0, 2).toUpperCase(),
    avatarBg: 'from-[#2F81F7] to-[#1A7F37]',
  };

  return (
    <span
      title={user.name}
      aria-label={user.name}
      className={`inline-flex items-center justify-center rounded-full bg-gradient-to-br ${user.avatarBg} text-white font-semibold select-none shrink-0 border border-light-outline/40 dark:border-dark-outline/60 ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
    >
      {user.initials}
    </span>
  );
}
