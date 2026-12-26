import { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface MediaFrameProps {
  src: string | null;
  alt: string;
  label?: string;
  aspectClass?: string;
  className?: string;
}

export function MediaFrame({
  src,
  alt,
  label,
  aspectClass = 'aspect-[4/3]',
  className = '',
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EBEAE4] text-[#4C5652] dark:bg-[#1E2624] dark:text-[#A4B0AB] ${aspectClass} ${className}`}
      >
        <BookOpen className="mb-2 h-6 w-6 stroke-[1.5] opacity-70" />
        {label && (
          <span className="max-w-[80%] text-center font-serif text-sm italic opacity-80">
            {label}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#EBEAE4] dark:bg-[#1E2624] ${aspectClass} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-500 ease-out"
      />
    </div>
  );
}
