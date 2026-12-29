import type { Lang } from '../types/transit';
import { UI_COPY } from '../data/i18n';

interface SkeletonCardProps {
  lang: Lang;
}

/* =====================================================================
   SKELETON LOADER CARD
   Smart search ya async route lookup ke dauran dikhta hai.
   Shimmer ki speed src/index.css me --shimmer-duration se control hoti hai.
   ===================================================================== */
export function SkeletonCard({ lang }: SkeletonCardProps) {
  const t = UI_COPY[lang];

  return (
    <div
      className="skeleton-card w-full max-w-[94%] sm:max-w-[90%] px-4 py-3.5"
      role="status"
      aria-live="polite"
      aria-label={t.smartSearching}
    >
      {/* Top pill skeletons */}
      <div className="flex items-center gap-2 mb-2.5">
        <div className="skeleton-bar h-4 w-14" />
        <div className="skeleton-bar h-4 w-24" />
        <div className="skeleton-bar h-4 w-16" />
      </div>

      {/* Heading & summary line skeletons */}
      <div className="skeleton-bar h-4 w-3/4 mb-2" />
      <div className="skeleton-bar h-3.5 w-11/12 mb-3.5" />

      {/* Mini timeline row skeletons */}
      <div className="border-t border-dashed border-[#e2e8f0] pt-3 space-y-3">
        <div className="flex items-center gap-3">
          <div className="skeleton-bar h-3 w-10 shrink-0" />
          <div className="skeleton-bar h-3 w-3 shrink-0" />
          <div className="skeleton-bar h-3.5 w-2/5" />
        </div>
        <div className="flex items-center gap-3">
          <div className="skeleton-bar h-3 w-10 shrink-0" />
          <div className="skeleton-bar h-3 w-3 shrink-0" />
          <div className="skeleton-bar h-3.5 w-1/2" />
        </div>
        <div className="flex items-center gap-3">
          <div className="skeleton-bar h-3 w-10 shrink-0" />
          <div className="skeleton-bar h-3 w-3 shrink-0" />
          <div className="skeleton-bar h-3.5 w-1/3" />
        </div>
      </div>

      <p className="text-[11.5px] font-medium text-[#64748b] mt-3">
        {t.smartSearching}
      </p>
    </div>
  );
}
