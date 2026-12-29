import { useState, type CSSProperties } from 'react';
import { TL_TAGS, UI_COPY } from '../data/i18n';
import type { Lang, TransitRoute } from '../types/transit';

interface RouteTimelineProps {
  route: TransitRoute;
  sliceFrom?: string;
  sliceTo?: string;
  isReverse?: boolean;
  lang: Lang;
}

export function RouteTimeline({
  route,
  sliceFrom,
  sliceTo,
  isReverse = false,
  lang,
}: RouteTimelineProps) {
  const [expanded, setExpanded] = useState(false);
  const t = UI_COPY[lang];

  const baseStops = isReverse ? [...route.stops].reverse() : route.stops;
  const maxMin = route.mins[route.mins.length - 1] || 0;
  const baseMins = isReverse
    ? [...route.mins].reverse().map((m) => maxMin - m)
    : route.mins;

  let startIdx = 0;
  let endIdx = baseStops.length - 1;

  if (sliceFrom && sliceTo) {
    const i1 = baseStops.indexOf(sliceFrom);
    const i2 = baseStops.indexOf(sliceTo);
    if (i1 !== -1 && i2 !== -1) {
      startIdx = Math.min(i1, i2);
      endIdx = Math.max(i1, i2);
    }
  }

  const originMin = baseMins[startIdx] ?? 0;
  const hasHiddenStops = startIdx > 0 || endIdx < baseStops.length - 1;
  const visibleStops = expanded
    ? baseStops.map((stop, idx) => ({ stop, idx }))
    : baseStops.map((stop, idx) => ({ stop, idx })).slice(startIdx, endIdx + 1);

  return (
    <div
      className="inline-tl"
      style={{ '--rc': route.color } as CSSProperties}
    >
      {visibleStops.map(({ stop, idx }, visPos) => {
        const isActive = idx >= startIdx && idx <= endIdx;
        const isEnd = idx === startIdx || idx === endIdx;
        const isLastVisible = visPos === visibleStops.length - 1;
        const relMin = (baseMins[idx] ?? 0) - originMin;
        const tag = TL_TAGS[lang]?.[stop];
        const isWarn = stop === 'Phoolbagh';
        const showMin = isActive ? (relMin === 0 ? 'Start' : `+${relMin}m`) : `${baseMins[idx] ?? 0}m`;

        return (
          <div
            key={`${stop}-${idx}`}
            className={`tl-stop${isActive ? ' on' : ' dimmed'}${isEnd ? ' end' : ''}`}
            style={{ '--i': visPos } as CSSProperties}
          >
            <div
              className={`text-[11px] font-semibold text-right pr-2 pt-[1px] tabular-nums ${
                isEnd ? 'text-[#0f172a] font-bold' : 'text-[#64748b]'
              }`}
            >
              {showMin}
            </div>

            <div className="relative flex justify-center self-stretch">
              {!isLastVisible && (
                <div className={`tl-line${isActive && idx < endIdx ? ' on' : ''}`} />
              )}
              <div className="tl-dot" />
            </div>

            <div className="pb-2.5 pl-1.5 min-w-0">
              <div
                className={`text-[13px] leading-[1.3] ${
                  isEnd ? 'font-bold text-[#0f172a]' : isActive ? 'font-semibold text-[#1e293b]' : 'font-medium text-[#64748b]'
                }`}
              >
                {stop}
              </div>
              {tag && (
                <span className={`tl-tag${isWarn ? ' warn' : ''}`}>
                  {tag}
                </span>
              )}
            </div>
          </div>
        );
      })}

      {hasHiddenStops && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="toggle-full-btn"
        >
          {expanded
            ? `− ${t.hideFull}`
            : `+ ${t.showFull} (${baseStops.length})`}
        </button>
      )}
    </div>
  );
}
