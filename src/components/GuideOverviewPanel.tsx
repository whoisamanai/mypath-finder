import type { CSSProperties } from 'react';
import { ArrowRight, MapPin, Package, ShieldCheck, Truck } from 'lucide-react';
import { CITY_KEYS } from '../data/cities';
import type { Lang } from '../types/transit';

interface GuideOverviewPanelProps {
  lang: Lang;
  onGoSender: () => void;
  onGoPartners: () => void;
  onOpenChat: () => void;
}

export function GuideOverviewPanel({
  lang,
  onGoSender,
  onGoPartners,
  onOpenChat,
}: GuideOverviewPanelProps) {
  const slabs = [
    { rangeEn: 'Up to 1/3 of route', rangeHi: '1/3 रूट तक', price: '₹20' },
    { rangeEn: 'Up to 1/2 of route', rangeHi: 'आधे रूट तक', price: '₹30' },
    { rangeEn: 'Up to 3/4 of route', rangeHi: '3/4 रूट तक', price: '₹40' },
    { rangeEn: 'Full corridor', rangeHi: 'पूरा रूट', price: '₹50' },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* Travel Guide section */}
      <section className="route-card space-y-2.5" style={{ '--rc': '#2563eb' } as CSSProperties}>
        <div className="flex items-center gap-2 text-[15px] font-bold text-[#0f172a]">
          <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'hi' ? 'ट्रैवल गाइड नेटवर्क' : 'Travel Guide Network'}
          </span>
        </div>
        <p className="text-[13px] text-[#334155] leading-[1.55]">
          {lang === 'hi'
            ? `${CITY_KEYS.length} मध्य भारत के शहरों के लोकल टेम्पो, ऑटो और हाईवे बस रूट्स — पूरी तरह ऑफ़लाइन सर्च, दोनों दिशाओं की टाइमलाइन और WhatsApp कार्ड शेयर के साथ।`
            : `Local tempo, auto, and highway bus routes across ${CITY_KEYS.length} Central India cities — instant offline search, bi-directional timelines, and one-tap WhatsApp route cards.`}
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenChat}
            className="tap-spring inline-flex items-center gap-1.5 rounded-full bg-[#0f172a] text-white px-4 py-2 text-[12px] font-semibold hover:bg-[#1e293b] cursor-pointer"
          >
            <span>{lang === 'hi' ? 'रूट खोजें (Chat)' : 'Search routes in Chat'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Transparent parcel pricing section */}
      <section className="route-card space-y-3" style={{ '--rc': '#0f172a' } as CSSProperties}>
        <div className="flex items-center gap-2 text-[15px] font-bold text-[#0f172a]">
          <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'hi' ? 'पार्सल किराया (प्रति बॉक्स)' : 'Local Parcel Pricing (per box)'}
          </span>
        </div>
        <p className="text-[12.5px] text-[#475569] leading-[1.5]">
          {lang === 'hi'
            ? 'हर बॉक्स ≤10 kg होना चाहिए। एक ही ऑर्डर ID में 1 से 10 बॉक्स भेजें — किराया सीधे ड्राइवर को नकद दें।'
            : 'Each box must weigh ≤10 kg. Ship 1 to 10 boxes under a single Order ID and pay cash directly to the driver.'}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {slabs.map((s) => (
            <div
              key={s.price}
              className="rounded-[11px] bg-[#f8fafc] border border-[rgba(15,23,42,0.08)] px-3 py-2.5 text-center"
            >
              <div className="text-[18px] font-bold text-[#0f172a] tabular-nums">{s.price}</div>
              <div className="text-[11px] text-[#64748b] mt-0.5 leading-snug">
                {lang === 'hi' ? s.rangeHi : s.rangeEn}
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-semibold text-[#475569]">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            {lang === 'hi' ? '4-डिजिट ड्राइवर OTP सुरक्षा' : '4-digit driver OTP handover'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{lang === 'hi' ? '+5 मिनट स्टॉप बफ़र' : '+5 min arrival buffer'}</span>
        </div>
        <div>
          <button
            type="button"
            onClick={onGoSender}
            className="tap-spring inline-flex items-center gap-1.5 rounded-full border border-[rgba(15,23,42,0.16)] bg-white px-4 py-2 text-[12px] font-bold text-[#0f172a] hover:bg-[#f1f5f9] cursor-pointer"
          >
            <Package className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'hi' ? 'पार्सल भेजें' : 'Send a Parcel'}</span>
          </button>
        </div>
      </section>

      {/* Driver partner overview */}
      <section className="route-card space-y-2.5" style={{ '--rc': '#10b981' } as CSSProperties}>
        <div className="flex items-center gap-2 text-[15px] font-bold text-[#0f172a]">
          <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'hi' ? 'ड्राइवर / टेम्पो पार्टनर्स के लिए' : 'For Tempo & Auto Drivers'}
          </span>
        </div>
        <p className="text-[12.5px] text-[#334155] leading-[1.55]">
          {lang === 'hi'
            ? 'कोई नया रास्ता नहीं, कोई कमीशन नहीं। अपने मौजूदा रूट पर चलते हुए छोटे पार्सल पहुँचाएँ और 100% नकद किराया सीधे अपने पास रखें।'
            : 'No extra detours and zero commission. Carry lightweight local boxes along your existing permit route and keep 100% of every cash fare.'}
        </p>
        <div>
          <button
            type="button"
            onClick={onGoPartners}
            className="tap-spring inline-flex items-center gap-1.5 rounded-full bg-emerald-700 text-white px-4 py-2 text-[12px] font-semibold hover:bg-emerald-800 cursor-pointer"
          >
            <Truck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'hi' ? 'पार्टनर के रूप में जुड़ें' : 'Join as Driver Partner'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
