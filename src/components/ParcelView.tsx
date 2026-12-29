import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { User } from 'firebase/auth';
import {
  Camera,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { CITIES } from '../data/cities';
import { signInWithGoogle } from '../lib/firebase';
import {
  buildParcelWhatsAppHref,
  cancelParcelOrder,
  compressParcelPhoto,
  computeParcelPricing,
  computeParcelSlice,
  confirmParcelDeliveryWithOtp,
  createParcelOrder,
  fetchMySentParcels,
  getParcelOrderById,
  getParcelOtpForSender,
  normalizeOrderId,
  PARCEL_BUFFER_MINS,
  PARCEL_LIMITS,
  PARCEL_MAX_BOXES,
  type ParcelOrderDoc,
  type ParcelPayAt,
} from '../lib/parcels';
import { copyTextSafely } from '../lib/router';
import type { CityData, Lang, ParcelPrefill } from '../types/transit';
import { GuideOverviewPanel } from './GuideOverviewPanel';
import { PartnersPanel } from './PartnersPanel';
import { RouteTimeline } from './RouteTimeline';

interface ParcelViewProps {
  city: CityData;
  user: User | null;
  lang: Lang;
  prefill?: ParcelPrefill | null;
  onNotify: (msg: string) => void;
  onOpenChat: () => void;
}

function formatRemaining(totalSeconds: number): string {
  if (totalSeconds <= 0) return '00:00';
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ParcelView({ city, user, lang, prefill, onNotify, onOpenChat }: ParcelViewProps) {
  const [mode, setMode] = useState<'sender' | 'receiver' | 'partners' | 'guide'>('sender');

  // Sender form state (city is always auto-synced from active Chat city)
  const selectedCity = city;
  const [routeId, setRouteId] = useState(selectedCity.routes[0]?.id || '');
  const selectedRoute = useMemo(
    () => selectedCity.routes.find((r) => r.id === routeId) || selectedCity.routes[0],
    [selectedCity, routeId]
  );
  const [fromStop, setFromStop] = useState(selectedRoute?.stops[0] || '');
  const [toStop, setToStop] = useState(
    selectedRoute?.stops[selectedRoute.stops.length - 1] || ''
  );
  const [itemName, setItemName] = useState('');
  const [boxCount, setBoxCount] = useState(1);
  const [isFragile, setIsFragile] = useState(false);
  const [underTenKg, setUnderTenKg] = useState(false);
  const [payAt, setPayAt] = useState<ParcelPayAt>('drop');
  const [vehicleId, setVehicleId] = useState('');
  const [photoPreview, setPhotoPreview] = useState<{ dataUrl: string; sizeKb: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [senderError, setSenderError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{
    order: ParcelOrderDoc;
    otpCode: string;
    photoDataUrl?: string;
  } | null>(null);
  const [myParcels, setMyParcels] = useState<ParcelOrderDoc[]>([]);
  const [revealedOtps, setRevealedOtps] = useState<Record<string, string>>({});
  const [loadingMyParcels, setLoadingMyParcels] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Receiver tracking state
  const [lookupId, setLookupId] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<ParcelOrderDoc | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [boxesVerified, setBoxesVerified] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const lastAppliedNonceRef = useRef<number | null>(null);
  const lastCityKeyRef = useRef<string>(city.key);

  // Apply route/stop prefill from Chat or Routes card, or reset defaults when Chat city changes
  useEffect(() => {
    if (prefill && prefill.nonce !== lastAppliedNonceRef.current) {
      const targetCity = CITIES[prefill.cityKey] || city;
      const targetRoute = targetCity.routes.find((r) => r.id === prefill.routeId);
      if (targetRoute && prefill.cityKey === city.key) {
        lastAppliedNonceRef.current = prefill.nonce;
        lastCityKeyRef.current = city.key;
        setMode('sender');
        setRouteId(targetRoute.id);
        setFromStop(
          targetRoute.stops.includes(prefill.fromStop) ? prefill.fromStop : targetRoute.stops[0]
        );
        setToStop(
          targetRoute.stops.includes(prefill.toStop)
            ? prefill.toStop
            : targetRoute.stops[targetRoute.stops.length - 1]
        );
        return;
      }
    }

    if (city.key !== lastCityKeyRef.current) {
      lastCityKeyRef.current = city.key;
      const nextRoute = city.routes[0];
      if (nextRoute) {
        setRouteId(nextRoute.id);
        setFromStop(nextRoute.stops[0]);
        setToStop(nextRoute.stops[nextRoute.stops.length - 1]);
      }
    }
  }, [city, prefill]);

  const handleRouteChange = (nextRouteId: string) => {
    setRouteId(nextRouteId);
    const r = selectedCity.routes.find((rt) => rt.id === nextRouteId);
    if (r) {
      setFromStop(r.stops[0]);
      setToStop(r.stops[r.stops.length - 1]);
    }
  };

  const sliceInfo = useMemo(() => {
    if (!selectedRoute) {
      return { isReverse: false, estimatedMins: 20, sliceStops: [] as string[] };
    }
    return computeParcelSlice(selectedRoute, fromStop, toStop);
  }, [selectedRoute, fromStop, toStop]);

  const pricing = useMemo(() => {
    if (!selectedRoute) {
      return {
        unitPriceInr: 30 as const,
        totalPriceInr: 30 * boxCount,
        routeSharePct: 50,
        slabLabelEn: 'Mid hop (≤50% of route)',
        slabLabelHi: 'आधा रूट (≤50%)',
      };
    }
    return computeParcelPricing(selectedRoute, fromStop, toStop, boxCount);
  }, [selectedRoute, fromStop, toStop, boxCount]);

  const loadMyParcels = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setMyParcels([]);
      return;
    }
    setLoadingMyParcels(true);
    try {
      const list = await fetchMySentParcels();
      setMyParcels(list);
    } catch {
      // Keep UI quiet on transient fetch issue
    } finally {
      setLoadingMyParcels(false);
    }
  }, [user]);

  useEffect(() => {
    if (mode === 'sender') {
      void loadMyParcels();
    }
  }, [mode, loadMyParcels]);

  // Live ETA countdown ticker (only active while tracking an in-transit parcel & tab visible)
  useEffect(() => {
    if (mode !== 'receiver' || !trackedOrder || trackedOrder.status !== 'in_transit') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, trackedOrder]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setSenderError(null);
    setConfirmError(null);
    try {
      await signInWithGoogle();
    } catch {
      onNotify(lang === 'hi' ? 'साइन इन पूरा नहीं हुआ' : 'Sign-in cancelled or failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressParcelPhoto(file);
      setPhotoPreview(compressed);
      setSenderError(null);
    } catch {
      setSenderError(
        lang === 'hi'
          ? 'फ़ोटो लोड नहीं हो सकी। कृपया दूसरी इमेज चुनें।'
          : 'Could not read image. Please try another photo.'
      );
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoute) return;
    setSenderError(null);

    if (!underTenKg) {
      setSenderError(
        lang === 'hi'
          ? 'कृपया पुष्टि करें कि पार्सल 10 kg से कम और सुरक्षित है।'
          : 'Please confirm the parcel weighs under 10 kg and is safe.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const { orderId, otpCode, totalPriceInr } = await createParcelOrder({
        cityKey: selectedCity.key,
        routeId: selectedRoute.id,
        fromStop,
        toStop,
        isReverse: sliceInfo.isReverse,
        estimatedMins: sliceInfo.estimatedMins,
        itemName,
        underTenKg: true,
        boxCount,
        unitPriceInr: pricing.unitPriceInr,
        isFragile,
        payAt,
        vehicleId,
        photoAttached: Boolean(photoPreview),
      });

      setCreatedOrder({
        order: {
          orderId,
          cityKey: selectedCity.key,
          routeId: selectedRoute.id,
          fromStop,
          toStop,
          isReverse: sliceInfo.isReverse,
          estimatedMins: sliceInfo.estimatedMins,
          bufferMins: PARCEL_BUFFER_MINS,
          itemName: itemName.trim(),
          underTenKg: true,
          boxCount,
          unitPriceInr: pricing.unitPriceInr,
          totalPriceInr,
          isFragile,
          payAt,
          vehicleId: vehicleId.trim().toUpperCase(),
          photoAttached: Boolean(photoPreview),
          status: 'in_transit',
          senderUid: user?.uid || '',
        },
        otpCode,
        photoDataUrl: photoPreview?.dataUrl,
      });

      setItemName('');
      setVehicleId('');
      setBoxCount(1);
      setIsFragile(false);
      setUnderTenKg(false);
      setPhotoPreview(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onNotify(
        lang === 'hi'
          ? `ऑर्डर ${orderId} बन गया! ड्राइवर को 4-डिजिट कोड दें।`
          : `Order ${orderId} created! Share the 4-digit code with the driver.`
      );
      void loadMyParcels();
    } catch (err) {
      setSenderError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
            ? 'ऑर्डर नहीं बन पाया।'
            : 'Could not create parcel order.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleOtpReveal = async (orderId: string) => {
    if (revealedOtps[orderId]) {
      setRevealedOtps((prev) => {
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
      return;
    }
    try {
      const code = await getParcelOtpForSender(orderId);
      if (code) {
        setRevealedOtps((prev) => ({ ...prev, [orderId]: code }));
      }
    } catch {
      onNotify(lang === 'hi' ? 'कोड लोड नहीं हुआ' : 'Could not fetch code');
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await cancelParcelOrder(orderId);
      onNotify(lang === 'hi' ? 'पार्सल ऑर्डर कैंसल हुआ' : 'Parcel order cancelled');
      void loadMyParcels();
    } catch {
      onNotify(lang === 'hi' ? 'कैंसल नहीं हो पाया' : 'Could not cancel order');
    }
  };

  const handleLookupOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeOrderId(lookupId);
    if (cleaned.length < PARCEL_LIMITS.orderIdMin) {
      setLookupError(
        lang === 'hi'
          ? 'कृपया सही ऑर्डर ID लिखें (जैसे TG-48219)।'
          : 'Enter a valid Order ID (e.g. TG-48219).'
      );
      return;
    }
    setLookupBusy(true);
    setLookupError(null);
    setConfirmError(null);
    setOtpInput('');
    setBoxesVerified(false);
    try {
      const order = await getParcelOrderById(cleaned);
      if (!order) {
        setTrackedOrder(null);
        setLookupError(
          lang === 'hi'
            ? 'इस ऑर्डर ID से कोई पार्सल नहीं मिला।'
            : 'No parcel found with that Order ID.'
        );
      } else {
        setTrackedOrder(order);
        setNowMs(Date.now());
      }
    } catch {
      setLookupError(
        lang === 'hi' ? 'ऑर्डर चेक करने में त्रुटि आई।' : 'Unable to check Order ID right now.'
      );
    } finally {
      setLookupBusy(false);
    }
  };

  const handleConfirmDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackedOrder) return;
    setConfirmError(null);
    setConfirmBusy(true);
    try {
      await confirmParcelDeliveryWithOtp(trackedOrder.orderId, otpInput);
      setTrackedOrder({
        ...trackedOrder,
        status: 'delivered',
        pickupCode: otpInput.trim(),
      });
      setOtpInput('');
      onNotify(
        lang === 'hi' ? 'पार्सल सफलतापूर्वक रिसीव हो गया!' : 'Parcel pickup verified and delivered!'
      );
    } catch (err) {
      setConfirmError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
            ? 'कोड मेल नहीं खाया।'
            : 'Driver code did not match.'
      );
    } finally {
      setConfirmBusy(false);
    }
  };

  const trackedCity = trackedOrder ? CITIES[trackedOrder.cityKey] || city : city;
  const trackedRoute = trackedOrder
    ? trackedCity.routes.find((r) => r.id === trackedOrder.routeId)
    : null;

  const etaStats = useMemo(() => {
    if (!trackedOrder) return null;
    const totalWindowMins = trackedOrder.estimatedMins + trackedOrder.bufferMins;
    const totalSec = totalWindowMins * 60;
    const createdMs = trackedOrder.createdAt?.toMillis() ?? nowMs;
    const elapsedSec = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
    const remainingSec = Math.max(0, totalSec - elapsedSec);
    const progress = Math.min(100, Math.round((elapsedSec / Math.max(1, totalSec)) * 100));
    const baseArrivalPassed = elapsedSec >= trackedOrder.estimatedMins * 60;
    return { totalWindowMins, remainingSec, progress, baseArrivalPassed };
  }, [trackedOrder, nowMs]);

  return (
    <div className="flex flex-col gap-3 pb-12">
      {/* Frosted header card with inset Sender / Receiver switch */}
      <div className="rounded-[14px] bg-white/92 backdrop-blur-[10px] border border-[var(--border)] px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold text-[#0f172a] leading-tight flex items-center gap-2">
              <Package className="w-4.5 h-4.5 text-[#0f172a]" aria-hidden="true" />
              <span>{lang === 'hi' ? 'लोकल रूट पार्सल' : 'Local Route Parcel'}</span>
            </h2>
            <p className="text-[12.5px] text-[#64748b] mt-1 leading-[1.45]">
              {lang === 'hi'
                ? 'परमिट वाले टेम्पो/ऑटो रूट्स से 10 kg तक का पार्सल भेजें। नकद भुगतान सीधे ड्राइवर को।'
                : 'Send parcels under 10 kg along permitted tempo/auto routes. Cash paid directly to the driver.'}
            </p>
          </div>

          <div className="inset-track flex rounded-full p-[3px] shrink-0 max-w-full overflow-x-auto" role="tablist">
            {(
              [
                { id: 'sender', en: 'Sender', hi: 'सेंडर' },
                { id: 'receiver', en: 'Receiver', hi: 'रिसीवर' },
                { id: 'partners', en: 'Partners', hi: 'पार्टनर्स' },
                { id: 'guide', en: 'Guide', hi: 'गाइड' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => setMode(tab.id)}
                className={`border-0 bg-transparent rounded-full px-3 py-1.5 max-sm:px-2.5 text-[12px] max-sm:text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors shrink-0 ${
                  mode === tab.id ? 'inset-active' : 'text-[#475569]'
                }`}
              >
                {lang === 'hi' ? tab.hi : tab.en}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ==================== SENDER FLOW ==================== */}
      {mode === 'sender' && (
        <div className="flex flex-col gap-3">
          {createdOrder && (
            <div
              className="slice-card"
              style={{ '--rc': '#10b981', opacity: 1 } as CSSProperties}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="route-pill">{createdOrder.order.orderId}</span>
                  <span className="fare-pill">
                    ~{createdOrder.order.estimatedMins}m + {createdOrder.order.bufferMins}m buffer
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void copyTextSafely(createdOrder.order.orderId).then((ok) => {
                      if (ok) onNotify(lang === 'hi' ? 'ऑर्डर ID कॉपी हो गई' : 'Order ID copied');
                    });
                  }}
                  className="tap-spring inline-flex items-center gap-1 rounded-full border border-[rgba(15,23,42,0.12)] bg-white px-2.5 py-1 text-[11px] font-bold text-[#334155] cursor-pointer"
                >
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'कॉपी ID' : 'Copy ID'}</span>
                </button>
              </div>

              <div className="mt-1.5 text-[14.5px] font-bold text-[#0f172a]">
                {createdOrder.order.itemName} · {createdOrder.order.fromStop} →{' '}
                {createdOrder.order.toStop}
              </div>
              <div className="text-[12px] text-[#334155] mt-0.5 tabular-nums">
                {createdOrder.order.routeId} · {lang === 'hi' ? 'गाड़ी' : 'Vehicle'}:{' '}
                <strong>{createdOrder.order.vehicleId}</strong> ·{' '}
                <strong>
                  {createdOrder.order.boxCount ?? 1}{' '}
                  {(createdOrder.order.boxCount ?? 1) === 1
                    ? lang === 'hi'
                      ? 'बॉक्स'
                      : 'box'
                    : lang === 'hi'
                      ? 'बॉक्स'
                      : 'boxes'}
                  {createdOrder.order.totalPriceInr
                    ? ` · ₹${createdOrder.order.totalPriceInr}`
                    : ''}
                </strong>
                {createdOrder.order.isFragile
                  ? lang === 'hi'
                    ? ' · नाज़ुक'
                    : ' · Fragile'
                  : ''}
              </div>

              {/* Secret 4-digit Driver OTP box */}
              <div className="mt-3 rounded-[12px] bg-[#fef3c7] border border-[#fcd34d] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-[#92400e]">
                    {lang === 'hi'
                      ? 'ड्राइवर हैंडओवर कोड (सिर्फ ड्राइवर को दें, रिसीवर को नहीं)'
                      : 'Driver Handover Code (give ONLY to driver, not receiver)'}
                  </div>
                  <div className="text-[22px] font-bold tracking-[0.18em] text-[#78350f] tabular-nums mt-0.5">
                    {createdOrder.otpCode}
                  </div>
                </div>
                {createdOrder.photoDataUrl && (
                  <img
                    src={createdOrder.photoDataUrl}
                    alt={createdOrder.order.itemName}
                    className="w-14 h-14 rounded-[10px] object-cover border border-[#f59e0b]/40"
                  />
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={buildParcelWhatsAppHref(
                    createdOrder.order,
                    lang === 'hi'
                      ? CITIES[createdOrder.order.cityKey]?.nameHi || ''
                      : CITIES[createdOrder.order.cityKey]?.nameEn || '',
                    lang
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tap-spring inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-[12px] font-bold text-emerald-800 hover:bg-emerald-100 no-underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'hi'
                      ? 'रिसीवर को Order ID भेजें (WhatsApp)'
                      : 'Send Order ID on WhatsApp'}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => setCreatedOrder(null)}
                  className="text-[11.5px] font-semibold text-[#64748b] hover:text-[#0f172a] border-0 bg-transparent cursor-pointer px-2 py-1"
                >
                  {lang === 'hi' ? 'नया पार्सल भेजें' : 'Send another'}
                </button>
              </div>
            </div>
          )}

          {!user ? (
            <div className="route-card text-center py-6 space-y-3" style={{ '--rc': '#0f172a' } as CSSProperties}>
              <p className="text-[13.5px] text-[#334155] max-w-md mx-auto leading-relaxed">
                {lang === 'hi'
                  ? 'ऑर्डर ID और ड्राइवर कोड सुरक्षित रखने के लिए अपने Google अकाउंट से साइन इन करें।'
                  : 'Sign in with Google to generate a verified Order ID and secure 4-digit driver code.'}
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignIn()}
                className="tap-spring rounded-full bg-[#0f172a] text-white px-5 py-2.5 text-[13px] font-semibold hover:bg-[#1e293b] cursor-pointer disabled:opacity-60"
              >
                {authBusy
                  ? lang === 'hi'
                    ? 'साइन इन हो रहा है...'
                    : 'Signing in...'
                  : lang === 'hi'
                    ? 'Google से साइन इन करें'
                    : 'Sign in with Google'}
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleCreateOrder}
              className="route-card space-y-3"
              style={{ '--rc': selectedRoute?.color || '#2563eb' } as CSSProperties}
            >
              {senderError && <div className="warn-badge w-full">{senderError}</div>}

              <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-dashed border-[rgba(15,23,42,0.12)]">
                <div className="text-[12px] text-[#475569]">
                  <strong className="text-[#0f172a]">
                    {lang === 'hi' ? selectedCity.nameHi : selectedCity.nameEn}
                  </strong>{' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span>
                    {lang === 'hi' ? 'चैट से अपने-आप चुना गया' : 'Synced from Chat'}
                  </span>
                </div>
                {selectedRoute && (
                  <span className="text-[11.5px] font-semibold text-[#334155] tabular-nums">
                    {selectedRoute.id} <span aria-hidden="true">·</span> {fromStop} → {toStop}
                  </span>
                )}
              </div>

              <label className="block">
                <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                  {lang === 'hi' ? 'रूट (टेम्पो / ऑटो / बस)' : 'Transit Route'}
                </span>
                <select
                  value={routeId}
                  onChange={(e) => handleRouteChange(e.target.value)}
                  className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none"
                >
                  {selectedCity.routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.name}
                    </option>
                  ))}
                </select>
              </label>

              {selectedRoute && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                      {lang === 'hi' ? 'कहाँ से (पिकअप स्टॉप)' : 'Pickup stop'}
                    </span>
                    <select
                      value={fromStop}
                      onChange={(e) => setFromStop(e.target.value)}
                      className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none"
                    >
                      {selectedRoute.stops.map((s) => (
                        <option key={`from-${s}`} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                      {lang === 'hi' ? 'कहाँ तक (ड्रॉप स्टॉप)' : 'Drop stop'}
                    </span>
                    <select
                      value={toStop}
                      onChange={(e) => setToStop(e.target.value)}
                      className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none"
                    >
                      {selectedRoute.stops.map((s) => (
                        <option key={`to-${s}`} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              {/* Live computed ETA & tiered ₹20–₹50 pricing slab */}
              <div className="info-badge w-full flex items-center gap-2 tabular-nums">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'hi'
                    ? `अनुमानित समय: ~${sliceInfo.estimatedMins} मिनट + ${PARCEL_BUFFER_MINS} मिनट बफ़र = ${sliceInfo.estimatedMins + PARCEL_BUFFER_MINS} मिनट`
                    : `Estimated ETA: ~${sliceInfo.estimatedMins} min + ${PARCEL_BUFFER_MINS} min buffer = ${sliceInfo.estimatedMins + PARCEL_BUFFER_MINS} min`}
                </span>
              </div>

              <div className="rounded-[12px] bg-[#f8fafc] border border-[rgba(15,23,42,0.09)] px-3.5 py-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11.5px] font-semibold text-[#475569]">
                      {lang === 'hi'
                        ? `${pricing.slabLabelHi} (${pricing.routeSharePct}%)`
                        : `${pricing.slabLabelEn} (${pricing.routeSharePct}%)`}
                    </div>
                    <div className="text-[13px] font-bold text-[#0f172a] tabular-nums">
                      ₹{pricing.unitPriceInr} / {lang === 'hi' ? 'बॉक्स' : 'box'}{' '}
                      <span className="font-normal text-[#64748b]">·</span>{' '}
                      <span className="text-emerald-700 font-semibold text-[11.5px]">
                        {lang === 'hi' ? 'ड्राइवर 100% नकद रखता है' : 'Driver keeps 100% cash'}
                      </span>
                    </div>
                  </div>

                  {/* Quantity stepper (1–10 boxes under a single Order ID) */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] font-semibold text-[#475569]">
                      {lang === 'hi' ? 'बॉक्स:' : 'Boxes:'}
                    </span>
                    <div className="inline-flex items-center rounded-full border border-[rgba(15,23,42,0.16)] bg-white">
                      <button
                        type="button"
                        aria-label="Decrease box count"
                        onClick={() => setBoxCount((c) => Math.max(1, c - 1))}
                        disabled={boxCount <= 1}
                        className="tap-spring w-8 h-8 inline-flex items-center justify-center rounded-full border-0 bg-transparent text-[#0f172a] cursor-pointer disabled:opacity-40"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-7 text-center text-[13.5px] font-bold text-[#0f172a] tabular-nums">
                        {boxCount}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase box count"
                        onClick={() => setBoxCount((c) => Math.min(PARCEL_MAX_BOXES, c + 1))}
                        disabled={boxCount >= PARCEL_MAX_BOXES}
                        className="tap-spring w-8 h-8 inline-flex items-center justify-center rounded-full border-0 bg-transparent text-[#0f172a] cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dashed border-[rgba(15,23,42,0.12)]">
                  <label className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#334155] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFragile}
                      onChange={(e) => setIsFragile(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#0f172a]"
                    />
                    <span>{lang === 'hi' ? 'नाज़ुक सामान (Fragile)' : 'Fragile / handle with care'}</span>
                  </label>
                  <div className="text-[14px] font-bold text-[#0f172a] tabular-nums">
                    {lang === 'hi' ? 'कुल नकद:' : 'Total cash:'} ₹{pricing.totalPriceInr}
                  </div>
                </div>

                {boxCount >= 4 && (
                  <div className="warn-badge w-full">
                    {lang === 'hi'
                      ? `${boxCount} बॉक्स के लिए पहले ड्राइवर से गाड़ी में जगह कन्फर्म कर लें। सभी बॉक्स की एक साथ फ़ोटो लें।`
                      : `Check boot space with the driver before handing over ${boxCount} boxes. Take one group photo showing all boxes.`}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                    {lang === 'hi' ? 'सामान का नाम' : 'Item name'}
                  </span>
                  <input
                    type="text"
                    required
                    minLength={PARCEL_LIMITS.itemNameMin}
                    maxLength={PARCEL_LIMITS.itemNameMax}
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder={lang === 'hi' ? 'जैसे डॉक्यूमेंट, टिफ़िन, किताब' : 'e.g. Documents, Tiffin, Books'}
                    className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                    {lang === 'hi' ? 'टैक्सी / ऑटो यूनिक नंबर' : 'Taxi / Auto unique ID'}
                  </span>
                  <input
                    type="text"
                    required
                    minLength={PARCEL_LIMITS.vehicleIdMin}
                    maxLength={PARCEL_LIMITS.vehicleIdMax}
                    value={vehicleId}
                    onChange={(e) => setVehicleId(e.target.value)}
                    placeholder={lang === 'hi' ? 'जैसे MP07 T 1234' : 'e.g. MP07 T 1234'}
                    className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none uppercase"
                  />
                </label>
              </div>

              {/* Camera photo capture (on-device preview; not stored as base64 in Firestore) */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] bg-[#f8fafc] border border-[rgba(15,23,42,0.08)] px-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {photoPreview ? (
                    <img
                      src={photoPreview.dataUrl}
                      alt={lang === 'hi' ? 'पार्सल फ़ोटो' : 'Parcel photo'}
                      className="w-11 h-11 rounded-[8px] object-cover border border-[rgba(15,23,42,0.12)] shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-[8px] bg-[#e2e8f0] flex items-center justify-center text-[#475569] shrink-0">
                      <Camera className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-[#0f172a]">
                      {lang === 'hi' ? 'पार्सल फ़ोटो (हैंडओवर प्रूफ़)' : 'Parcel photo (handover proof)'}
                    </div>
                    <div className="text-[11px] text-[#64748b]">
                      {photoPreview
                        ? `${photoPreview.sizeKb} KB · ${lang === 'hi' ? 'कंप्रेस्ड प्रीव्यू तैयार' : 'Compressed preview ready'}`
                        : lang === 'hi'
                          ? 'कैमरा से फ़ोटो क्लिक करें (ऑन-डिवाइस)'
                          : 'Capture quick photo (stays on-device)'}
                    </div>
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoPick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inset-pill rounded-full px-3 py-1.5 text-[11.5px] font-bold text-[#0f172a] cursor-pointer whitespace-nowrap"
                >
                  {photoPreview
                    ? lang === 'hi'
                      ? 'दोबारा लें'
                      : 'Retake'
                    : lang === 'hi'
                      ? 'फ़ोटो लें'
                      : 'Take photo'}
                </button>
              </div>

              {/* Cash payment timing */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#475569]">
                  {lang === 'hi' ? 'नकद भुगतान (Cash to driver):' : 'Cash paid directly to driver:'}
                </span>
                <div className="inset-track inline-flex rounded-full p-[3px]">
                  <button
                    type="button"
                    onClick={() => setPayAt('pickup')}
                    className={`border-0 bg-transparent rounded-full px-3 py-1 text-[11.5px] font-semibold cursor-pointer ${
                      payAt === 'pickup' ? 'inset-active' : 'text-[#475569]'
                    }`}
                  >
                    {lang === 'hi' ? 'पिकअप पर' : 'At pickup'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayAt('drop')}
                    className={`border-0 bg-transparent rounded-full px-3 py-1 text-[11.5px] font-semibold cursor-pointer ${
                      payAt === 'drop' ? 'inset-active' : 'text-[#475569]'
                    }`}
                  >
                    {lang === 'hi' ? 'ड्रॉप पर' : 'At drop'}
                  </button>
                </div>
              </div>

              {/* Mandatory <=10kg declaration */}
              <label className="flex items-start gap-2.5 cursor-pointer rounded-[11px] bg-[#f8fafc] border border-[rgba(15,23,42,0.08)] px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={underTenKg}
                  onChange={(e) => setUnderTenKg(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#0f172a]"
                />
                <span className="text-[12px] text-[#334155] leading-snug">
                  {lang === 'hi'
                    ? 'मैं पुष्टि करता हूँ कि हर बॉक्स 10 kg से कम है और इसमें कोई प्रतिबंधित या खतरनाक वस्तु नहीं है।'
                    : 'I confirm each box weighs under 10 kg and contains no restricted or hazardous items.'}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="tap-spring w-full rounded-full bg-[#0f172a] text-white py-2.5 text-[13.5px] font-semibold hover:bg-[#1e293b] cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>
                  {submitting
                    ? lang === 'hi'
                      ? 'ऑर्डर बन रहा है...'
                      : 'Generating Order ID...'
                    : lang === 'hi'
                      ? 'Order ID और ड्राइवर कोड बनाएँ'
                      : 'Generate Order ID & Driver Code'}
                </span>
              </button>
            </form>
          )}

          {/* My Sent Parcels */}
          {user && (
            <div className="rounded-[14px] bg-white/92 backdrop-blur-[10px] border border-[var(--border)] px-4 py-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-[#0f172a]">
                  {lang === 'hi' ? 'मेरे भेजे गए पार्सल' : 'My sent parcels'}
                </h3>
                {loadingMyParcels && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#64748b]" aria-hidden="true" />
                )}
              </div>

              {myParcels.length === 0 ? (
                <p className="text-[12.5px] text-[#64748b]">
                  {lang === 'hi' ? 'अभी कोई पार्सल ऑर्डर नहीं है।' : 'No parcel orders yet.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {myParcels.map((p) => {
                    const otp = revealedOtps[p.orderId];
                    const badgeClass =
                      p.status === 'delivered'
                        ? 'bg-emerald-100 text-emerald-800'
                        : p.status === 'cancelled'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-sky-100 text-sky-800';
                    return (
                      <div
                        key={p.orderId}
                        className="rounded-[12px] bg-[#f8fafc] border border-[rgba(15,23,42,0.09)] px-3 py-2.5 text-[12.5px]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#0f172a] tabular-nums">
                            {p.orderId} · {p.itemName}
                          </span>
                          <span className={`text-[10.5px] font-bold rounded-full px-2 py-0.5 ${badgeClass}`}>
                            {p.status}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[#475569] mt-0.5 tabular-nums">
                          {p.routeId}: {p.fromStop} → {p.toStop} · {p.vehicleId} (~{p.estimatedMins + p.bufferMins}m) ·{' '}
                          {p.boxCount ?? 1} {(p.boxCount ?? 1) === 1 ? 'box' : 'boxes'}
                          {p.totalPriceInr ? ` · ₹${p.totalPriceInr}` : ''}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleOtpReveal(p.orderId)}
                            className="tap-spring inline-flex items-center gap-1 rounded-full border border-[rgba(15,23,42,0.14)] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f172a] cursor-pointer"
                          >
                            {otp ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            <span>{otp ? `${lang === 'hi' ? 'कोड' : 'Code'}: ${otp}` : lang === 'hi' ? 'ड्राइवर कोड देखें' : 'Show driver code'}</span>
                          </button>

                          <a
                            href={buildParcelWhatsAppHref(
                              p,
                              lang === 'hi'
                                ? CITIES[p.cityKey]?.nameHi || p.cityKey
                                : CITIES[p.cityKey]?.nameEn || p.cityKey,
                              lang
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tap-spring inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 no-underline"
                          >
                            <MessageCircle className="w-3 h-3" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>

                          {p.status === 'in_transit' && (
                            <button
                              type="button"
                              onClick={() => void handleCancelOrder(p.orderId)}
                              className="tap-spring inline-flex items-center gap-1 rounded-full border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 cursor-pointer"
                            >
                              <XCircle className="w-3 h-3" aria-hidden="true" />
                              <span>{lang === 'hi' ? 'कैंसल' : 'Cancel'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== RECEIVER FLOW ==================== */}
      {mode === 'receiver' && (
        <div className="flex flex-col gap-3">
          <form
            onSubmit={handleLookupOrder}
            className="rounded-[14px] bg-white/92 backdrop-blur-[10px] border border-[var(--border)] px-4 py-3.5 space-y-2.5"
          >
            <label className="block">
              <span className="block text-[12px] font-bold text-[#0f172a] mb-1.5">
                {lang === 'hi' ? 'ऑर्डर ID डालकर पार्सल ट्रैक करें' : 'Enter Order ID to track parcel'}
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={lookupId}
                  onChange={(e) => setLookupId(e.target.value)}
                  placeholder="TG-48219"
                  autoComplete="off"
                  className="inset-input flex-1 min-w-0 rounded-full px-4 py-2 text-[14px] font-semibold text-[#0f172a] uppercase outline-none"
                />
                <button
                  type="submit"
                  disabled={lookupBusy}
                  className="tap-spring inline-flex items-center gap-1.5 rounded-full bg-[#0f172a] text-white px-4 py-2 text-[13px] font-semibold hover:bg-[#1e293b] cursor-pointer disabled:opacity-60 shrink-0"
                >
                  {lookupBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Search className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{lang === 'hi' ? 'ट्रैक करें' : 'Track'}</span>
                </button>
              </div>
            </label>
            {lookupError && <div className="warn-badge w-full">{lookupError}</div>}
          </form>

          {trackedOrder && etaStats && (
            <div
              className="route-card space-y-3"
              style={{ '--rc': trackedRoute?.color || '#2563eb' } as CSSProperties}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="route-pill">{trackedOrder.orderId}</span>
                  <span className="dir-pill">{trackedOrder.routeId}</span>
                  <span className="fare-pill">
                    {trackedOrder.payAt === 'drop'
                      ? lang === 'hi'
                        ? 'ड्रॉप पर नकद'
                        : 'Cash at drop'
                      : lang === 'hi'
                        ? 'पिकअप पर नकद'
                        : 'Cash at pickup'}
                  </span>
                </div>
                <span
                  className={`text-[11px] font-bold rounded-full px-2.5 py-0.5 ${
                    trackedOrder.status === 'delivered'
                      ? 'bg-emerald-100 text-emerald-800'
                      : trackedOrder.status === 'cancelled'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-sky-100 text-sky-800'
                  }`}
                >
                  {trackedOrder.status === 'delivered'
                    ? lang === 'hi'
                      ? 'डिलीवर हो गया'
                      : 'Delivered'
                    : trackedOrder.status === 'cancelled'
                      ? lang === 'hi'
                        ? 'कैंसल'
                        : 'Cancelled'
                      : etaStats.baseArrivalPassed
                        ? lang === 'hi'
                          ? 'स्टॉप पर पहुँचने वाला'
                          : 'Arriving at stop'
                        : lang === 'hi'
                          ? 'रास्ते में'
                          : 'In transit'}
                </span>
              </div>

              <div>
                <h3 className="text-[16px] font-bold text-[#0f172a]">
                  {trackedOrder.itemName} · {trackedOrder.fromStop} → {trackedOrder.toStop}
                </h3>
                <p className="text-[12.5px] text-[#334155] mt-0.5 tabular-nums">
                  {lang === 'hi' ? 'गाड़ी नंबर' : 'Taxi / Auto ID'}:{' '}
                  <strong>{trackedOrder.vehicleId}</strong> ·{' '}
                  <strong>
                    {trackedOrder.boxCount ?? 1}{' '}
                    {(trackedOrder.boxCount ?? 1) === 1 ? 'box' : 'boxes'}
                  </strong>
                  {trackedOrder.totalPriceInr ? (
                    <>
                      {' '}
                      · <strong>₹{trackedOrder.totalPriceInr} cash</strong>
                    </>
                  ) : null}{' '}
                  · {lang === 'hi' ? 'कुल समय' : 'Window'}:{' '}
                  <strong>
                    ~{trackedOrder.estimatedMins}m + {trackedOrder.bufferMins}m ={' '}
                    {etaStats.totalWindowMins} min
                  </strong>
                </p>
                {trackedOrder.isFragile && (
                  <div className="warn-badge mt-1.5">
                    {lang === 'hi' ? 'नाज़ुक सामान — संभाल कर रखें।' : 'Fragile shipment — handle with care.'}
                  </div>
                )}
              </div>

              {/* ETA Countdown Progress */}
              {trackedOrder.status === 'in_transit' && (
                <div className="rounded-[12px] bg-[#f8fafc] border border-[rgba(15,23,42,0.08)] p-3">
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <span className="text-[12px] font-semibold text-[#475569]">
                      {etaStats.remainingSec === 0
                        ? lang === 'hi'
                          ? 'पिकअप समय हो गया — स्टॉप पर ड्राइवर से मिलें'
                          : 'Arrival window reached — meet driver at stop'
                        : lang === 'hi'
                          ? 'अनुमानित शेष समय (+5m बफ़र सहित)'
                          : 'Estimated countdown (incl. +5m buffer)'}
                    </span>
                    <span className="text-[20px] font-bold text-[#0f172a] tabular-nums">
                      {formatRemaining(etaStats.remainingSec)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#e2e8f0] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-transform duration-500 origin-left"
                      style={{
                        backgroundColor: trackedRoute?.color || '#2563eb',
                        transform: `scaleX(${Math.max(0.04, etaStats.progress / 100)})`,
                      }}
                    />
                  </div>
                </div>
              )}

              {trackedRoute && (
                <RouteTimeline
                  key={`${trackedOrder.orderId}-tl`}
                  route={trackedRoute}
                  sliceFrom={trackedOrder.fromStop}
                  sliceTo={trackedOrder.toStop}
                  isReverse={trackedOrder.isReverse}
                  lang={lang}
                />
              )}

              {/* OTP Handover Confirmation */}
              {trackedOrder.status === 'in_transit' ? (
                <div className="pt-2 border-t border-dashed border-[rgba(15,23,42,0.14)] space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#0f172a]">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>
                      {lang === 'hi'
                        ? 'स्टॉप पर ड्राइवर से 4-डिजिट कोड पूछकर दर्ज करें'
                        : 'Ask the tempo/auto driver for the 4-digit handover code'}
                    </span>
                  </div>

                  {!user ? (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleSignIn()}
                      className="tap-spring rounded-full bg-[#0f172a] text-white px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                    >
                      {lang === 'hi'
                        ? 'पिकअप कन्फर्म करने के लिए साइन इन करें'
                        : 'Sign in with Google to confirm pickup'}
                    </button>
                  ) : (
                    <form onSubmit={handleConfirmDelivery} className="space-y-2.5">
                      <label className="flex items-center gap-2 cursor-pointer text-[12px] font-medium text-[#334155]">
                        <input
                          type="checkbox"
                          checked={boxesVerified}
                          onChange={(e) => setBoxesVerified(e.target.checked)}
                          className="w-4 h-4 accent-[#0f172a]"
                        />
                        <span>
                          {lang === 'hi'
                            ? `मैंने सभी ${trackedOrder.boxCount ?? 1} बॉक्स सही से गिनकर देख लिए हैं`
                            : `I checked and received all ${trackedOrder.boxCount ?? 1} ${(trackedOrder.boxCount ?? 1) === 1 ? 'box' : 'boxes'}`}
                        </span>
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          pattern="[0-9]{4}"
                          required
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="0000"
                          aria-label="4-digit driver OTP"
                          className="inset-input w-28 text-center rounded-full px-3 py-2 text-[16px] font-bold tracking-[0.2em] text-[#0f172a] tabular-nums outline-none"
                        />
                        <button
                          type="submit"
                          disabled={confirmBusy || otpInput.length !== 4 || !boxesVerified}
                          className="tap-spring inline-flex items-center gap-1.5 rounded-full bg-emerald-700 text-white px-4 py-2 text-[12.5px] font-semibold hover:bg-emerald-800 cursor-pointer disabled:opacity-60"
                        >
                          {confirmBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{lang === 'hi' ? 'पिकअप कन्फर्म करें' : 'Confirm pickup'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {confirmError && <div className="warn-badge w-full">{confirmError}</div>}
                </div>
              ) : trackedOrder.status === 'delivered' ? (
                <div className="rounded-[12px] bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-[13px] font-semibold text-emerald-900 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'hi'
                      ? 'यह पार्सल OTP वेरिफ़िकेशन के साथ डिलीवर हो चुका है।'
                      : 'This parcel has been verified and delivered.'}
                  </span>
                </div>
              ) : (
                <div className="warn-badge w-full">
                  {lang === 'hi' ? 'यह पार्सल ऑर्डर कैंसल कर दिया गया है।' : 'This parcel order was cancelled by the sender.'}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== PARTNERS ONBOARDING ==================== */}
      {mode === 'partners' && (
        <PartnersPanel city={city} user={user} lang={lang} onNotify={onNotify} />
      )}

      {/* ==================== TRAVEL GUIDE & DRIVERS OVERVIEW ==================== */}
      {mode === 'guide' && (
        <GuideOverviewPanel
          lang={lang}
          onGoSender={() => setMode('sender')}
          onGoPartners={() => setMode('partners')}
          onOpenChat={onOpenChat}
        />
      )}
    </div>
  );
}
