import { useEffect, useMemo, useRef, useState } from 'react';
import { CITIES, CITY_KEYS } from '../data/cities';
import { UI_COPY } from '../data/i18n';
import type { Lang } from '../types/transit';

interface CityModalProps {
  open: boolean;
  onClose: () => void;
  currentCity: string;
  onSelectCity: (cityKey: string) => void;
  lang: Lang;
}

export function CityModal({
  open,
  onClose,
  currentCity,
  onSelectCity,
  lang,
}: CityModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const t = UI_COPY[lang];

  useEffect(() => {
    if (open) {
      setQuery('');
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredKeys = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return CITY_KEYS;
    return CITY_KEYS.filter((k) => {
      const c = CITIES[k];
      return (
        c.nameEn.toLowerCase().includes(q) ||
        c.nameHi.toLowerCase().includes(q) ||
        c.regionEn.toLowerCase().includes(q) ||
        c.regionHi.toLowerCase().includes(q) ||
        c.searchKeys.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'hi' ? 'शहर चुनें' : 'Select city'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-backdrop-anim fixed inset-0 z-50 flex items-start justify-start pt-[58px] px-[14px] pb-[14px] bg-[rgba(15,23,42,0.25)] backdrop-blur-[4px]"
    >
      <div className="modal-panel-anim w-full max-w-[360px] max-h-[calc(100dvh-76px)] overflow-hidden flex flex-col rounded-[18px] bg-white/98 backdrop-blur-[16px] border border-[rgba(15,23,42,0.14)] shadow-[0_20px_50px_rgba(15,23,42,0.22)]">
        <div className="p-2.5 px-3 border-b border-[rgba(15,23,42,0.08)]">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.citySearchPh}
            autoComplete="off"
            className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] font-medium text-[#0f172a] placeholder:text-[#64748b] outline-none"
          />
        </div>

        <div className="p-1.5 overflow-y-auto flex flex-col gap-0.5">
          {filteredKeys.length === 0 ? (
            <div className="py-5 px-3 text-center text-[13px] text-[#64748b]">
              {t.noCityMatch}
            </div>
          ) : (
            filteredKeys.map((k) => {
              const c = CITIES[k];
              const isActive = k === currentCity;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    onSelectCity(k);
                    onClose();
                  }}
                  className={`w-full text-left border-0 rounded-[12px] px-3 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                    isActive ? 'bg-[#e2e8f0]' : 'bg-transparent hover:bg-[#f1f5f9]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold text-[#0f172a]">
                      {lang === 'hi' ? c.nameHi : c.nameEn}{' '}
                      <span className="font-medium text-[#64748b] text-[12px]">
                        · {lang === 'hi' ? c.regionHi : c.regionEn}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#64748b] mt-0.5 leading-[1.35]">
                      {lang === 'hi' ? c.highlightsHi : c.highlightsEn}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[10.5px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                      isActive ? 'bg-[#0f172a] text-white' : 'bg-[#e2e8f0] text-[#334155]'
                    }`}
                  >
                    {c.routes.length} {lang === 'hi' ? 'रूट' : 'routes'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
