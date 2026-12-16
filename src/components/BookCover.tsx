import { useState } from 'react';
import { getBookCoverPlaceholder } from '../utils/format';

interface BookCoverProps {
  title: string;
  coverUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'h-16 w-11 text-[13px] rounded-[3px]',
  md: 'h-24 w-16 text-[15px] rounded-[4px]',
  lg: 'h-36 w-24 sm:h-40 sm:w-28 text-[18px] rounded-[5px]',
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
        className={`${SIZE_CLASSES[size]} shrink-0 object-cover shadow-xs ring-1 ring-black/10`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      style={{ backgroundColor: placeholder.bg, color: placeholder.text }}
      className={`${SIZE_CLASSES[size]} flex shrink-0 items-center justify-center font-serif font-medium tracking-wide shadow-xs ring-1 ring-black/10 select-none`}
    >
      {placeholder.initials}
    </div>
  );
}
