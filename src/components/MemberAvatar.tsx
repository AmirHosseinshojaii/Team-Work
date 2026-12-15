import { useState } from 'react';

interface MemberAvatarProps {
  name: string;
  photoURL?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function MemberAvatar({ name, photoURL, size = 'sm' }: MemberAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (name || 'ت').trim().charAt(0).toUpperCase();

  const sizeClass =
    size === 'lg'
      ? 'w-10 h-10 text-sm'
      : size === 'md'
      ? 'w-8 h-8 text-xs'
      : 'w-6 h-6 text-[11px]';

  if (!photoURL || imgFailed) {
    return (
      <div
        className={`${sizeClass} rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold flex items-center justify-center shrink-0 border border-indigo-200/70 dark:border-indigo-800/70`}
        title={name}
      >
        {initial}
      </div>
    );
  }

  return (
    <img
      src={photoURL}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${sizeClass} rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700`}
    />
  );
}
