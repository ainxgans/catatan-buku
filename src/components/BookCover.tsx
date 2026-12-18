import { useState } from 'react';
import { getBookCoverPlaceholder } from '../utils/format';

interface BookCoverProps {
  title: string;
  coverUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'h-[68px] w-[46px] text-[13px] rounded-[3px]',
  md: 'h-24 w-16 text-[15px] rounded-[4px]',
  lg: 'h-40 w-[108px] sm:h-44 sm:w-[118px] text-[20px] rounded-[5px]',
};

export function BookCover({ title, coverUrl, size = 'md' }: BookCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const placeholder = getBookCoverPlaceholder(title);
  const showImage = Boolean(coverUrl) && failedUrl !== coverUrl;

  return (
    <div
      className={`${SIZE_CLASSES[size]} relative shrink-0 overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.10),0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/10 select-none`}
    >
      {showImage ? (
        <img
          src={coverUrl}
          alt={`Sampul ${title}`}
          loading="lazy"
          onError={() => setFailedUrl(coverUrl ?? null)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          style={{ backgroundColor: placeholder.bg, color: placeholder.text }}
          className="relative flex h-full w-full items-center justify-center font-serif font-medium tracking-wide"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-1.5 rounded-[2px] border border-white/15"
          />
          <span className="relative">{placeholder.initials}</span>
        </div>
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-white/18 via-black/15 to-transparent"
      />
    </div>
  );
}
