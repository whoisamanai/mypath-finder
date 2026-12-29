import { useState, type CSSProperties } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Package,
  RotateCcw,
} from 'lucide-react';
import { CITIES } from '../data/cities';
import { CURATED_FAQS, MORAR_LOOP_TEXT, PHOOLBAGH_WARN, UI_COPY } from '../data/i18n';
import { copyTextSafely } from '../lib/router';
import {
  buildShareFromLeg,
  buildShareFromMessage,
  buildShareFromRoute,
  shareViaWhatsApp,
  type SharePayload,
} from '../lib/shareCard';
import type { ChatMessage, Lang, ParcelPrefill, TransitRoute } from '../types/transit';
import { RouteTimeline } from './RouteTimeline';
import { SkeletonCard } from './SkeletonCard';

interface ChatThreadProps {
  messages: ChatMessage[];
  currentCityKey: string;
  onRetry: (query: string) => void;
  onClear: () => void;
  onRunQuery: (query: string) => void;
  onSendParcel: (prefill: Omit<ParcelPrefill, 'nonce'>) => void;
  onNotify: (message: string) => void;
  lang: Lang;
}

function findCityKeyForRoute(routeId: string, preferredCityKey: string): string | null {
  const preferred = CITIES[preferredCityKey];
  if (preferred?.routes.some((r) => r.id === routeId)) return preferredCityKey;
  for (const key of Object.keys(CITIES)) {
    if (CITIES[key].routes.some((r) => r.id === routeId)) return key;
  }
  return null;
}

function buildCopyText(msg: ChatMessage): string {
  const parts: string[] = [];
  if (msg.aiSummary) parts.push(msg.aiSummary);
  if (msg.heading) parts.push(msg.heading);
  if (msg.route) {
    parts.push(
      `${msg.route.id} — ${msg.route.name} (${msg.route.fare}, ${msg.route.timing}, ${msg.route.freq})\n${msg.route.stops.join(' ↔ ')}`
    );
  }
  if (msg.legs && msg.legs.length > 0) {
    msg.legs.forEach((l) => {
      parts.push(
        `${l.route.id} (${l.mins} min, ${l.route.fare}): ${l.stops[0]} → ${l.stops[l.stops.length - 1]}`
      );
    });
  }
  if (msg.matchingRoutes && msg.matchingRoutes.length > 0) {
    msg.matchingRoutes.forEach((r) => {
      parts.push(`${r.id}: ${r.stops[0]} ↔ ${r.stops[r.stops.length - 1]} (${r.fare})`);
    });
  }
  if (msg.tips && msg.tips.length > 0) parts.push(...msg.tips);
  if (msg.errorText) parts.push(msg.errorText);
  return parts.join('\n\n').trim() || msg.rawQuery;
}

function RouteBadges({ route, dirLabel }: { route: TransitRoute; dirLabel?: string }) {
  return (
    <div className="mb-1">
      <span className="route-pill">{route.id}</span>
      {dirLabel && <span className="dir-pill">{dirLabel}</span>}
      <span className="fare-pill">
        {route.fare} · {route.freq}
      </span>
    </div>
  );
}

export function ChatThread({
  messages,
  currentCityKey,
  onRetry,
  onClear,
  onRunQuery,
  onSendParcel,
  onNotify,
  lang,
}: ChatThreadProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyCardId, setBusyCardId] = useState<string | null>(null);
  // In-place Reverse/Swap state per card (no duplicate chat messages!)
  const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({});
  const t = UI_COPY[lang];

  const handleCopy = async (msg: ChatMessage) => {
    const ok = await copyTextSafely(buildCopyText(msg));
    if (ok) {
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1500);
    }
  };

  const toggleFlipCard = (cardKey: string) => {
    setFlippedMap((prev) => ({ ...prev, [cardKey]: !prev[cardKey] }));
  };

  const handleWhatsAppShare = async (cardKey: string, payload: SharePayload, ml: Lang) => {
    setBusyCardId(cardKey);
    const result = await shareViaWhatsApp(payload);
    setBusyCardId(null);
    if (result === 'desktop_fallback') {
      onNotify(
        ml === 'hi'
          ? 'कार्ड इमेज डाउनलोड हो गई और WhatsApp Web खुल गया — इमेज अटैच करें!'
          : 'Trip card PNG downloaded & WhatsApp Web opened — attach the image!'
      );
    } else if (result === 'failed') {
      onNotify(
        ml === 'hi' ? 'व्हाट्सएप कार्ड बनाने में त्रुटि आई' : 'Could not share trip card'
      );
    }
  };

  if (messages.length === 0) return null;

  return (
    <div className="flex flex-col gap-3.5 pb-4">
      {messages.map((msg) => {
        if (msg.role === 'user') {
          return (
            <div key={msg.id} className="flex justify-end">
              <div className="msg-user max-w-[85%] sm:max-w-[76%] px-3.5 py-2.5 text-[14px] leading-[1.45]">
                {msg.rawQuery}
              </div>
            </div>
          );
        }

        const ml = msg.lang;
        const mt = UI_COPY[ml];

        if (msg.loading) {
          return (
            <div key={msg.id} className="flex justify-start">
              <SkeletonCard lang={ml} />
            </div>
          );
        }

        const themeColor = msg.themeColor || msg.route?.color || msg.legs?.[0]?.route.color;
        const isThemed = Boolean(themeColor);
        const msgSharePayload = buildShareFromMessage(msg);

        return (
          <div key={msg.id} className="flex justify-start">
            <div
              className={`msg-bot${isThemed ? ' themed' : ''} w-full max-w-[94%] sm:max-w-[90%] px-4 py-3.5 text-[14px] leading-[1.52]`}
              style={isThemed ? ({ '--rc': themeColor } as CSSProperties) : undefined}
            >
              {/* Top context line for switched city */}
              {msg.switchedCityNotice && (
                <div className="flex flex-wrap items-center gap-1.5 mb-2 text-[11px] font-semibold text-[#475569]">
                  <span>{msg.switchedCityNotice}</span>
                </div>
              )}

              {msg.heading && (
                <div className="text-[14px] font-bold text-[#0f172a] mb-1.5">
                  {msg.heading}
                </div>
              )}

              {msg.aiSummary && (
                <p className="text-[13.5px] text-[#1e293b] leading-[1.5] mb-2">
                  {msg.aiSummary}
                </p>
              )}

              {msg.kind === 'fallback' && (() => {
                const fallbackCity = CITIES[msg.cityKey || currentCityKey];
                if (!fallbackCity) return null;
                const chips = (ml === 'hi' ? fallbackCity.chipsHi : fallbackCity.chipsEn).slice(0, 5);
                return (
                  <div className="mt-2 space-y-1.5">
                    <div className="text-[11.5px] font-semibold text-[#64748b]">
                      {ml === 'hi'
                        ? `${fallbackCity.nameHi} के पॉपुलर रूट्स ट्राई करें:`
                        : `Try popular routes in ${fallbackCity.nameEn}:`}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {chips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => onRunQuery(chip)}
                          className="tap-spring rounded-full border border-[rgba(15,23,42,0.14)] bg-[#f8fafc] px-3 py-1.5 text-[11.5px] font-semibold text-[#0f172a] hover:bg-[#e2e8f0] cursor-pointer whitespace-nowrap"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {msg.kind === 'error' && (
                <div className="space-y-2.5">
                  <div className="warn-badge w-full">{msg.errorText}</div>
                  <div>
                    <button
                      type="button"
                      onClick={() => onRetry(msg.rawQuery)}
                      className="tap-spring inline-flex items-center gap-1.5 rounded-full bg-[#0f172a] text-white px-3.5 py-1.5 text-[12px] font-semibold hover:bg-[#1e293b] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{mt.retry}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Single Route Detail (in-place reverse flip + single merged WhatsApp button) */}
              {msg.kind === 'single_route' && msg.route && (() => {
                const cardKey = `${msg.id}-single`;
                const isFlipped = Boolean(flippedMap[cardKey]);
                const stops = isFlipped ? [...msg.route.stops].reverse() : msg.route.stops;
                const first = stops[0];
                const last = stops[stops.length - 1];
                const sharePayload = buildShareFromRoute(msg.route, ml, isFlipped);

                return (
                  <div
                    className="slice-card"
                    style={{ '--rc': msg.route.color } as CSSProperties}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <RouteBadges
                        route={msg.route}
                        dirLabel={isFlipped ? mt.reversePill : mt.fullRoutePill}
                      />
                      <button
                        type="button"
                        onClick={() => toggleFlipCard(cardKey)}
                        aria-pressed={isFlipped}
                        title={ml === 'hi' ? 'इसी कार्ड में उल्टा रूट देखें' : 'Flip stops & times inside card'}
                        className={`tap-spring inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer shrink-0 whitespace-nowrap ${
                          isFlipped
                            ? 'bg-[#0f172a] text-white border-[#0f172a]'
                            : 'bg-white text-[#0f172a] border-[rgba(15,23,42,0.14)] hover:bg-[#f1f5f9]'
                        }`}
                      >
                        <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                        <span>{ml === 'hi' ? 'रिवर्स' : 'Reverse'}</span>
                      </button>
                    </div>

                    <div className="text-[14.5px] font-bold text-[#0f172a] mt-0.5">
                      {msg.route.name}
                    </div>
                    <div className="text-[12.5px] text-[#334155] mt-1 tabular-nums">
                      {first} → {last} · ~
                      {msg.route.mins[msg.route.mins.length - 1] || 20} min · {msg.route.timing}
                    </div>
                    <div className="mt-2 text-[12px] text-[#334155] bg-white/80 rounded-[9px] px-2.5 py-1.5 leading-[1.45]">
                      {ml === 'hi' ? msg.route.noteHi : msg.route.noteEn}
                    </div>
                    {msg.route.loopType && (
                      <div className="loop-badge">
                        {msg.route.loopType === 'strict' ? mt.strictLoop : mt.optLoop}:{' '}
                        {MORAR_LOOP_TEXT[ml]}
                      </div>
                    )}
                    {msg.route.stops.includes('Phoolbagh') && (
                      <div className="warn-badge">{PHOOLBAGH_WARN[ml]}</div>
                    )}

                    {/* Remount timeline on flip so stops replay calmly one by one */}
                    <RouteTimeline
                      key={`${cardKey}-${isFlipped}`}
                      route={msg.route}
                      isReverse={isFlipped}
                      lang={ml}
                    />

                    {/* Single merged WhatsApp share button + pre-filled Send Parcel button */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyCardId === cardKey}
                        onClick={() => void handleWhatsAppShare(cardKey, sharePayload, ml)}
                        className="tap-spring inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11.5px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer disabled:opacity-65 whitespace-nowrap"
                      >
                        {busyCardId === cardKey ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {busyCardId === cardKey
                            ? ml === 'hi'
                              ? 'कार्ड बन रहा है...'
                              : 'Preparing card...'
                            : ml === 'hi'
                              ? 'WhatsApp पर शेयर करें'
                              : 'Share on WhatsApp'}
                        </span>
                      </button>

                      {(() => {
                        const resolvedCityKey = findCityKeyForRoute(
                          msg.route!.id,
                          msg.cityKey || currentCityKey
                        );
                        if (!resolvedCityKey) return null;
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              onSendParcel({
                                cityKey: resolvedCityKey,
                                routeId: msg.route!.id,
                                fromStop: first,
                                toStop: last,
                              })
                            }
                            className="tap-spring inline-flex items-center gap-1.5 rounded-full border border-[rgba(15,23,42,0.16)] bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#0f172a] hover:bg-[#f1f5f9] cursor-pointer whitespace-nowrap"
                          >
                            <Package className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{ml === 'hi' ? 'पार्सल भेजें' : 'Send Parcel'}</span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                );
              })()}

              {/* Direct / Interchange / Intercity Legs */}
              {(msg.kind === 'legs' || msg.kind === 'intercity_legs') && msg.legs && (
                <div>
                  {msg.legs.map((leg, i) => {
                    const cardKey = `${msg.id}-leg-${i}`;
                    const isFlipped = Boolean(flippedMap[cardKey]);
                    const effectiveStops = isFlipped ? [...leg.stops].reverse() : leg.stops;
                    const effectiveReverse = isFlipped ? !leg.isReverse : leg.isReverse;
                    const from = effectiveStops[0];
                    const to = effectiveStops[effectiveStops.length - 1];
                    const dirLabel =
                      msg.kind === 'intercity_legs'
                        ? isFlipped
                          ? mt.reversePill
                          : mt.intercityPill
                        : effectiveReverse
                          ? mt.reversePill
                          : mt.forwardPill;
                    const legShare = buildShareFromLeg(leg, ml, isFlipped);

                    return (
                      <div
                        key={`${leg.route.id}-${i}`}
                        className="slice-card"
                        style={
                          {
                            '--rc': leg.route.color,
                            animationDelay: `${i * 180}ms`,
                          } as CSSProperties
                        }
                      >
                        <div className="flex items-start justify-between gap-2">
                          <RouteBadges route={leg.route} dirLabel={dirLabel} />
                          <button
                            type="button"
                            onClick={() => toggleFlipCard(cardKey)}
                            aria-pressed={isFlipped}
                            title={ml === 'hi' ? 'इसी कार्ड में स्टॉप और टाइम पलटें' : 'Flip stops & times inside card'}
                            className={`tap-spring inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer shrink-0 whitespace-nowrap ${
                              isFlipped
                                ? 'bg-[#0f172a] text-white border-[#0f172a]'
                                : 'bg-white text-[#0f172a] border-[rgba(15,23,42,0.14)] hover:bg-[#f1f5f9]'
                            }`}
                          >
                            <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                            <span>{ml === 'hi' ? 'रिवर्स' : 'Swap'}</span>
                          </button>
                        </div>

                        <div className="text-[13.5px] text-[#0f172a] leading-[1.48] tabular-nums">
                          {ml === 'hi' ? (
                            <>
                              <strong>{leg.route.name}</strong> से <strong>{from}</strong> से{' '}
                              <strong>{to}</strong> तक जाएँ — लगभग <strong>{leg.mins} मिनट</strong>।
                            </>
                          ) : (
                            <>
                              Take <strong>{leg.route.name}</strong> from <strong>{from}</strong> to{' '}
                              <strong>{to}</strong> — approx <strong>{leg.mins} min</strong>.
                            </>
                          )}
                        </div>
                        <div className="text-[11.5px] text-[#64748b] mt-0.5">
                          {leg.route.timing}
                        </div>
                        {leg.route.loopType && (
                          <div className="loop-badge">
                            {leg.route.loopType === 'strict' ? mt.strictLoop : mt.optLoop}:{' '}
                            {MORAR_LOOP_TEXT[ml]}
                          </div>
                        )}
                        {effectiveStops.includes('Phoolbagh') && (
                          <div className="warn-badge">{PHOOLBAGH_WARN[ml]}</div>
                        )}

                        <RouteTimeline
                          key={`${cardKey}-${isFlipped}`}
                          route={leg.route}
                          sliceFrom={from}
                          sliceTo={to}
                          isReverse={effectiveReverse}
                          lang={ml}
                        />

                        {(() => {
                          const resolvedCityKey =
                            msg.kind === 'legs'
                              ? findCityKeyForRoute(leg.route.id, msg.cityKey || currentCityKey)
                              : null;
                          const showWhatsApp = Boolean(msg.legs && msg.legs.length === 1);
                          if (!showWhatsApp && !resolvedCityKey) return null;
                          return (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              {showWhatsApp && (
                                <button
                                  type="button"
                                  disabled={busyCardId === cardKey}
                                  onClick={() => void handleWhatsAppShare(cardKey, legShare, ml)}
                                  className="tap-spring inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11.5px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer disabled:opacity-65 whitespace-nowrap"
                                >
                                  {busyCardId === cardKey ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  <span>
                                    {busyCardId === cardKey
                                      ? ml === 'hi'
                                        ? 'कार्ड बन रहा है...'
                                        : 'Preparing card...'
                                      : ml === 'hi'
                                        ? 'WhatsApp पर शेयर करें'
                                        : 'Share on WhatsApp'}
                                  </span>
                                </button>
                              )}
                              {resolvedCityKey && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSendParcel({
                                      cityKey: resolvedCityKey,
                                      routeId: leg.route.id,
                                      fromStop: from,
                                      toStop: to,
                                    })
                                  }
                                  className="tap-spring inline-flex items-center gap-1.5 rounded-full border border-[rgba(15,23,42,0.16)] bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#0f172a] hover:bg-[#f1f5f9] cursor-pointer whitespace-nowrap"
                                >
                                  <Package className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{ml === 'hi' ? 'पार्सल भेजें' : 'Send Parcel'}</span>
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}

                  {msg.altLegs && (msg.altLabelEn || msg.altLabelHi) && (
                    <div className="info-badge w-full mt-2.5">
                      {mt.altCorridorLabel}: {ml === 'hi' ? msg.altLabelHi : msg.altLabelEn}
                    </div>
                  )}
                </div>
              )}

              {/* City Overview */}
              {msg.kind === 'city_overview' && msg.cityKey && CITIES[msg.cityKey] && (
                <div>
                  <p className="text-[12px] text-[#64748b] mb-2">{mt.allRoutesHint}</p>
                  {CITIES[msg.cityKey].routes.map((r, i) => (
                    <div
                      key={r.id}
                      className="slice-card"
                      style={
                        {
                          '--rc': r.color,
                          animationDelay: `${i * 75}ms`,
                        } as CSSProperties
                      }
                    >
                      <RouteBadges route={r} />
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <button
                          type="button"
                          onClick={() => onRunQuery(r.id)}
                          className="text-[13.5px] font-bold text-[#0f172a] hover:underline text-left cursor-pointer border-0 bg-transparent p-0"
                        >
                          {r.name}
                        </button>
                        <span className="text-[11px] font-semibold text-[#64748b] shrink-0 tabular-nums">
                          {r.stops.length} stops
                        </span>
                      </div>
                      <p className="text-[12px] text-[#334155] mt-1 leading-[1.45]">
                        {r.stops.join(' ↔ ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Single Stop Connecting Routes */}
              {msg.kind === 'single_stop' && msg.matchingRoutes && (
                <div>
                  {msg.stopName && (
                    <div className="text-[14px] font-bold text-[#0f172a] mb-1">
                      {msg.stopName}
                    </div>
                  )}
                  {msg.matchingRoutes.map((r, i) => (
                    <div
                      key={r.id}
                      className="slice-card"
                      style={
                        {
                          '--rc': r.color,
                          animationDelay: `${i * 90}ms`,
                        } as CSSProperties
                      }
                    >
                      <RouteBadges route={r} />
                      <button
                        type="button"
                        onClick={() => onRunQuery(r.id)}
                        className="block text-[13.5px] font-bold text-[#0f172a] hover:underline text-left cursor-pointer border-0 bg-transparent p-0 mt-0.5"
                      >
                        {r.name}
                      </button>
                      <p className="text-[12px] text-[#334155] mt-1 leading-[1.45]">
                        {r.stops.join(' ↔ ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* FAQ Shortcut */}
              {msg.kind === 'faqs' && (
                <div className="flex flex-col gap-2 mt-1">
                  {CURATED_FAQS.map((f, i) => (
                    <div
                      key={i}
                      className="rounded-[10px] bg-[#f8fafc] border border-[rgba(15,23,42,0.08)] px-3 py-2"
                    >
                      <p className="text-[13px] font-bold text-[#0f172a]">
                        {ml === 'hi' ? f.qHi : f.qEn}
                      </p>
                      <p className="text-[12px] text-[#334155] leading-[1.45] mt-1">
                        {ml === 'hi' ? f.aHi : f.aEn}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Tips */}
              {msg.tips && msg.tips.length > 0 && (
                <div className="flex flex-col gap-1 mt-1.5">
                  {msg.tips.map((tip, i) => (
                    <div key={i} className="info-badge w-full">
                      {tip}
                    </div>
                  ))}
                </div>
              )}

              {/* Footer copy & merged multi-leg WhatsApp share button */}
              {msg.kind !== 'error' && (
                <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5">
                  {msgSharePayload && msg.legs && msg.legs.length > 1 && (
                    <button
                      type="button"
                      disabled={busyCardId === msg.id}
                      onClick={() => void handleWhatsAppShare(msg.id, msgSharePayload, ml)}
                      className="tap-spring inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11.5px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer disabled:opacity-65"
                    >
                      {busyCardId === msg.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <MessageCircle className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>
                        {busyCardId === msg.id
                          ? ml === 'hi'
                            ? 'कार्ड बन रहा है...'
                            : 'Preparing...'
                          : 'WhatsApp'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopy(msg)}
                    className="tap-spring inline-flex items-center gap-1 rounded-full border border-[rgba(15,23,42,0.12)] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#334155] hover:bg-[#f1f5f9] cursor-pointer"
                  >
                    {copiedId === msg.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                        <span className="text-emerald-700">{mt.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>{mt.copy}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}

      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={onClear}
          className="tap-spring rounded-full border border-[rgba(15,23,42,0.14)] bg-white/95 px-4 py-1.5 text-[12px] font-semibold text-[#475569] hover:text-[#0f172a] hover:bg-[#f1f5f9] shadow-[0_2px_8px_rgba(15,23,42,0.05)] cursor-pointer"
        >
          {t.clear}
        </button>
      </div>
    </div>
  );
}
