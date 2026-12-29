import { useMemo, useState, type CSSProperties } from 'react';
import { Flag, Package } from 'lucide-react';
import { ALL_FAQS, MORAR_LOOP_TEXT, UI_COPY } from '../data/i18n';
import type { RouteReportDoc } from '../lib/reports';
import type { CityData, Lang, ParcelPrefill } from '../types/transit';

interface RoutesDirectoryProps {
  city: CityData;
  lang: Lang;
  approvedReports: RouteReportDoc[];
  onInspectRoute: (routeId: string) => void;
  onOpenReportModal: () => void;
  onSendParcel: (prefill: Omit<ParcelPrefill, 'nonce'>) => void;
}

export function RoutesDirectory({
  city,
  lang,
  approvedReports,
  onInspectRoute,
  onOpenReportModal,
  onSendParcel,
}: RoutesDirectoryProps) {
  const [faqQuery, setFaqQuery] = useState('');
  const t = UI_COPY[lang];
  const cityName = lang === 'hi' ? city.nameHi : city.nameEn;

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.toLowerCase().trim();
    const base = q
      ? ALL_FAQS
      : ALL_FAQS.filter((f) => !f.cityKey || f.cityKey === city.key);
    const matches = base.filter(
      (f) =>
        !q ||
        f.qEn.toLowerCase().includes(q) ||
        f.aEn.toLowerCase().includes(q) ||
        f.qHi.toLowerCase().includes(q) ||
        f.aHi.toLowerCase().includes(q)
    );
    return matches.slice(0, 40);
  }, [faqQuery, city.key]);

  return (
    <div className="flex flex-col gap-3 pb-10">
      {/* Frosted section heading matching original sec-head */}
      <div className="rounded-[14px] bg-white/92 backdrop-blur-[10px] border border-[var(--border)] px-4 py-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold text-[#0f172a] leading-tight">
              {t.routesHeadPrefix} {cityName}
            </h2>
            <p className="text-[13px] text-[#64748b] mt-1 leading-[1.45]">
              {t.routesSub}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenReportModal}
            className="inset-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-bold text-[#0f172a] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'hi' ? 'अपडेट रिपोर्ट करें' : 'Report update'}</span>
          </button>
        </div>

        {/* Verified community diversion notices (no PII) */}
        {approvedReports.length > 0 && (
          <div className="mt-3 flex flex-col gap-1.5">
            {approvedReports.map((rep) => (
              <div key={rep.id} className="warn-badge w-full">
                <strong>{rep.targetRef}:</strong> {rep.details}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Single-column route cards */}
      {city.routes.map((r) => (
        <article
          key={r.id}
          className="route-card"
          style={{ '--rc': r.color } as CSSProperties}
        >
          <div className="mb-1">
            <span className="route-pill">{r.id}</span>
            <span className="fare-pill">
              {r.fare} · {r.freq}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onInspectRoute(r.id)}
            className="text-left border-0 bg-transparent p-0 text-[15px] font-bold text-[#0f172a] hover:underline cursor-pointer"
          >
            {r.name}
          </button>

          <div className="text-[11.5px] font-semibold text-[#64748b] mt-0.5 tabular-nums">
            {r.timing} · {r.stops.length} {lang === 'hi' ? 'स्टॉप' : 'stops'}
          </div>

          <p className="text-[12.5px] text-[#334155] leading-[1.5] mt-1.5">
            {r.stops.join(' ↔ ')}
          </p>

          {r.loopType && (
            <div className="loop-badge">
              {r.loopType === 'strict' ? t.strictLoop : t.optLoop}: {MORAR_LOOP_TEXT[lang]}
            </div>
          )}

          <div className="mt-2 rounded-[9px] bg-[#f8fafc] px-2.5 py-2 text-[12px] text-[#334155] leading-[1.45]">
            {lang === 'hi' ? r.noteHi : r.noteEn}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-[#64748b] truncate">
              {r.stops[0]} → {r.stops[r.stops.length - 1]}
            </span>
            <button
              type="button"
              onClick={() =>
                onSendParcel({
                  cityKey: city.key,
                  routeId: r.id,
                  fromStop: r.stops[0],
                  toStop: r.stops[r.stops.length - 1],
                })
              }
              className="tap-spring inline-flex items-center gap-1.5 rounded-full border border-[rgba(15,23,42,0.14)] bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#0f172a] hover:bg-[#f1f5f9] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Package className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'hi' ? 'पार्सल भेजें' : 'Send Parcel'}</span>
            </button>
          </div>
        </article>
      ))}

      {/* Single-column FAQ section with search box */}
      <section className="mt-3 flex flex-col gap-2.5">
        <div className="rounded-[14px] bg-white/92 backdrop-blur-[10px] border border-[var(--border)] px-4 py-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[17px] font-bold text-[#0f172a] leading-tight">
              {t.faqHead}
            </h2>
            <span className="text-[11.5px] font-semibold text-[#64748b] tabular-nums">
              {ALL_FAQS.length} {lang === 'hi' ? 'सवाल' : 'total'}
            </span>
          </div>
          <p className="text-[12.5px] text-[#64748b] mt-1 leading-[1.45]">
            {t.faqSub}
          </p>
          <input
            type="text"
            value={faqQuery}
            onChange={(e) => setFaqQuery(e.target.value)}
            placeholder={t.faqSearchPh}
            aria-label={t.faqSearchPh}
            className="inset-input mt-2.5 w-full rounded-[11px] px-3 py-2 text-[13px] font-medium text-[#0f172a] placeholder:text-[#64748b] outline-none"
          />
        </div>

        {filteredFaqs.length === 0 ? (
          <div className="faq-item text-center text-[13px] text-[#64748b] py-5">
            {t.noFaqMatch}
          </div>
        ) : (
          filteredFaqs.map((faq, idx) => (
            <details
              key={`${faq.cityKey || 'gen'}-${idx}-${faqQuery}`}
              className="faq-item"
              open={!faqQuery.trim() && idx < 3}
            >
              <summary className="flex items-center justify-between gap-3">
                <span>{lang === 'hi' ? faq.qHi : faq.qEn}</span>
                <span className="text-[#64748b] text-[15px] leading-none shrink-0">+</span>
              </summary>
              <p className="text-[12.5px] text-[#334155] leading-[1.5] mt-2">
                {lang === 'hi' ? faq.aHi : faq.aEn}
              </p>
            </details>
          ))
        )}
      </section>
    </div>
  );
}
