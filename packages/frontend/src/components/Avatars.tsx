import { useState } from 'react';

export default function Avatar({
  src,
  name,
  size = 40,
  className = '',
  altFallback,
}: {
  src?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
  altFallback?: string;
}) {
  const [imgOk, setImgOk] = useState(true);

  const initial = (name?.[0] ?? 'U').toUpperCase();
  const dimension = `${size}px`;

  if (!src || !imgOk) {
    return (
      <div
        className={`rounded-full overflow-hidden bg-gradient-to-br from-gray-700 to-gray-600 flex items-center justify-center text-white font-bold ${className}`}
        style={{ width: dimension, height: dimension }}
        aria-hidden="true"
      >
        {initial}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={altFallback ?? name ?? 'User avatar'}
      onError={() => setImgOk(false)}
      className={`rounded-full object-cover ${className}`}
      style={{ width: dimension, height: dimension }}
      loading="lazy"
    />
  );
}