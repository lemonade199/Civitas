import { useState } from "react";
import { ShieldCheck } from "lucide-react";

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function ResilientImage({
  src,
  alt,
  className = "",
  fallbackTitle = "Dokumentasi CIVITAS",
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#010038] via-[#293A80] to-[#537EC5] text-white p-6 ${className}`}
      >
        <ShieldCheck className="h-8 w-8 text-[#F39422] mb-2" aria-hidden="true" />
        <span className="font-display text-sm font-semibold tracking-tight text-center">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
