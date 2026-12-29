import { useState } from 'react';
import { isSafeImageUrl } from '../lib/assets';
import { getInitials } from '../lib/format';

interface OfficerPortraitProps {
  src?: string | null;
  fullName: string;
  className?: string;
  aspectClass?: string;
}

export function OfficerPortrait({
  src,
  fullName,
  className = '',
  aspectClass = 'aspect-[3/4]',
}: OfficerPortraitProps) {
  const [failed, setFailed] = useState(false);
  const valid = !failed && isSafeImageUrl(src);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-b from-[#93171C] to-[#7A1216] ${aspectClass} ${className}`}
    >
      {valid ? (
        <img
          src={src!}
          alt={`Ảnh chân dung ${fullName}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center select-none">
          <div className="w-16 h-16 rounded-full border border-[#C99A2E]/60 bg-[#4A090C]/60 flex items-center justify-center mb-2">
            <span className="font-serif text-xl font-semibold tracking-wider text-[#E5C158]">
              {getInitials(fullName)}
            </span>
          </div>
          <span className="text-[11px] text-slate-300/80 tracking-wide">
            Phòng Kỹ thuật Bảo vệ
          </span>
        </div>
      )}
    </div>
  );
}
