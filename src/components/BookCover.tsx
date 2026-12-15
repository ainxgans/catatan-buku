import { useState } from 'react';
import { getBookCoverPlaceholder } from '../utils/format';

interface BookCoverProps {
  title: string;
  coverUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'h-14 w-10 text-xs rounded-md',
  md: 'h-20 w-14 text-sm rounded-lg',
  lg: 'h-28 w-20 text-base rounded-xl',
};

export function BookCover({ title, coverUrl, size = 'md' }: BookCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const placeholder = getBookCoverPlaceholder(title);
  const showImage = Boolean(coverUrl) && failedUrl !== coverUrl;

  if (showImage) {
    return (
      <img
        src={coverUrl}
        alt={`Sampul ${title}`}
        loading="lazy"
        onError={() => setFailedUrl(coverUrl ?? null)}
        className={`${SIZE_CLASSES[size]} shrink-0 border border-line object-cover shadow-xs`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      style={{ backgroundColor: placeholder.bg, color: placeholder.text }}
      className={`${SIZE_CLASSES[size]} flex shrink-0 items-center justify-center border border-black/10 font-serif font-bold tracking-wide shadow-xs select-none`}
    >
      {placeholder.initials}
    </div>
  );
}
