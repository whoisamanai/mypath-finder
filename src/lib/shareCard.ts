import type { ChatMessage, Lang, RouteLeg, TransitRoute } from '../types/transit';

/* =====================================================================
   WHATSAPP SHARE & TRIP CARD IMAGE CONFIG
   CARD_WIDTH / BG / FOOTER colors yahan se customize kar sakte hain!
   ===================================================================== */
const CARD_WIDTH = 1080;
const CARD_BG = '#ffffff';
const CARD_SURFACE = '#f8fafc';
const CARD_TEXT = '#0f172a';
const CARD_MUTED = '#475569';

export interface SharePayload {
  title: string;
  accentColor: string;
  badge: string;
  meta: string;
  stops: string[];
  note?: string;
  lang: Lang;
}

export function buildShareFromRoute(
  route: TransitRoute,
  lang: Lang,
  isReverse = false
): SharePayload {
  const totalMin = route.mins[route.mins.length - 1] || 20;
  const stops = isReverse ? [...route.stops].reverse() : route.stops;
  return {
    title: isReverse
      ? `${stops[0]} → ${stops[stops.length - 1]}`
      : route.name,
    accentColor: route.color,
    badge: isReverse ? `${route.id} (Return)` : route.id,
    meta: `${route.fare} · ${route.freq} · ~${totalMin} min · ${route.timing}`,
    stops,
    note: lang === 'hi' ? route.noteHi : route.noteEn,
    lang,
  };
}

export function buildShareFromLeg(
  leg: RouteLeg,
  lang: Lang,
  flipped = false
): SharePayload {
  const stops = flipped ? [...leg.stops].reverse() : leg.stops;
  const effectiveReverse = flipped ? !leg.isReverse : leg.isReverse;
  const from = stops[0];
  const to = stops[stops.length - 1];
  return {
    title: `${from} → ${to}`,
    accentColor: leg.route.color,
    badge: `${leg.route.id}${effectiveReverse ? ' (Return)' : ''}`,
    meta: `${leg.route.name} · ~${leg.mins} min · ${leg.route.fare}`,
    stops,
    note: lang === 'hi' ? leg.route.noteHi : leg.route.noteEn,
    lang,
  };
}

export function buildShareFromMessage(msg: ChatMessage): SharePayload | null {
  if (msg.kind === 'single_route' && msg.route) {
    return buildShareFromRoute(msg.route, msg.lang);
  }
  if ((msg.kind === 'legs' || msg.kind === 'intercity_legs') && msg.legs?.length) {
    const first = msg.legs[0];
    const last = msg.legs[msg.legs.length - 1];
    const totalMin = msg.legs.reduce((sum, l) => sum + l.mins, 0);
    const mergedStops = msg.legs.flatMap((l, idx) => (idx === 0 ? l.stops : l.stops.slice(1)));
    return {
      title: `${first.stops[0]} → ${last.stops[last.stops.length - 1]}`,
      accentColor: first.route.color,
      badge: msg.legs.map((l) => l.route.id).join(' + '),
      meta: `~${totalMin} min · ${msg.legs.map((l) => l.route.fare).join(' / ')}`,
      stops: mergedStops,
      note: msg.aiSummary || msg.heading,
      lang: msg.lang,
    };
  }
  return null;
}

export function formatWhatsAppText(payload: SharePayload): string {
  const header =
    payload.lang === 'hi'
      ? `🚌 *ट्रैवल गाइड* — ${payload.badge}`
      : `🚌 *Travel Guide* — ${payload.badge}`;
  const lines = [
    header,
    `*${payload.title}*`,
    payload.meta,
    '',
    payload.stops.join(' → '),
  ];
  if (payload.note) {
    lines.push('', `ℹ️ ${payload.note}`);
  }
  return lines.join('\n');
}

export function buildWhatsAppHref(payload: SharePayload): string {
  return `https://wa.me/?text=${encodeURIComponent(formatWhatsAppText(payload))}`;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderTripCardBlob(payload: SharePayload): Promise<Blob | null> {
  const visibleStops = payload.stops.slice(0, 10);
  const extraCount = Math.max(0, payload.stops.length - visibleStops.length);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const pad = 64;
  const contentW = CARD_WIDTH - pad * 2;
  ctx.font = '500 28px system-ui, -apple-system, "Noto Sans Devanagari", sans-serif';
  const noteLines = payload.note ? wrapLines(ctx, payload.note, contentW - 48).slice(0, 3) : [];

  const stopsHeight = visibleStops.length * 54 + (extraCount > 0 ? 40 : 0);
  const noteHeight = noteLines.length > 0 ? 48 + noteLines.length * 38 : 0;
  const cardHeight = 290 + stopsHeight + noteHeight + 110;

  canvas.width = CARD_WIDTH;
  canvas.height = cardHeight;

  // Background
  ctx.fillStyle = CARD_BG;
  ctx.fillRect(0, 0, CARD_WIDTH, cardHeight);

  // Colored top strip
  ctx.fillStyle = payload.accentColor;
  ctx.fillRect(0, 0, CARD_WIDTH, 16);

  // Outer card frame
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.1)';
  ctx.lineWidth = 2;
  roundRect(ctx, 28, 38, CARD_WIDTH - 56, cardHeight - 76, 28);
  ctx.stroke();

  // Brand kicker + route badge pill
  ctx.fillStyle = CARD_MUTED;
  ctx.font = '700 24px system-ui, -apple-system, "Noto Sans Devanagari", sans-serif';
  ctx.fillText(payload.lang === 'hi' ? 'ट्रैवल गाइड' : 'TRAVEL GUIDE', pad, 108);

  ctx.font = '700 26px system-ui, sans-serif';
  const badgeW = Math.max(120, ctx.measureText(payload.badge).width + 48);
  ctx.fillStyle = payload.accentColor;
  roundRect(ctx, CARD_WIDTH - pad - badgeW, 74, badgeW, 50, 25);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(payload.badge, CARD_WIDTH - pad - badgeW / 2, 108);
  ctx.textAlign = 'left';

  // Main route title
  ctx.fillStyle = CARD_TEXT;
  ctx.font = '800 42px system-ui, -apple-system, "Noto Sans Devanagari", sans-serif';
  const titleLines = wrapLines(ctx, payload.title, contentW).slice(0, 2);
  let y = 182;
  for (const tl of titleLines) {
    ctx.fillText(tl, pad, y);
    y += 50;
  }

  // Meta row
  ctx.fillStyle = CARD_MUTED;
  ctx.font = '600 25px system-ui, -apple-system, "Noto Sans Devanagari", sans-serif';
  ctx.fillText(payload.meta, pad, y + 6);
  y += 52;

  // Vertical timeline stops
  const lineX = pad + 18;
  for (let i = 0; i < visibleStops.length; i++) {
    const isEnd = i === 0 || i === visibleStops.length - 1;
    if (i < visibleStops.length - 1) {
      ctx.strokeStyle = payload.accentColor;
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(lineX, y + 12);
      ctx.lineTo(lineX, y + 54);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.beginPath();
    ctx.arc(lineX, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = isEnd ? payload.accentColor : '#ffffff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = payload.accentColor;
    ctx.stroke();

    ctx.fillStyle = isEnd ? CARD_TEXT : '#334155';
    ctx.font = `${isEnd ? '700' : '500'} 28px system-ui, -apple-system, "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(visibleStops[i], lineX + 34, y + 9);
    y += 54;
  }

  if (extraCount > 0) {
    ctx.fillStyle = CARD_MUTED;
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(
      payload.lang === 'hi' ? `+ ${extraCount} और स्टॉप` : `+ ${extraCount} more stops`,
      lineX + 34,
      y + 4
    );
    y += 38;
  }

  // Note callout box
  if (noteLines.length > 0) {
    const boxH = 34 + noteLines.length * 38;
    ctx.fillStyle = CARD_SURFACE;
    roundRect(ctx, pad, y + 12, contentW, boxH, 16);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.font = '500 24px system-ui, -apple-system, "Noto Sans Devanagari", sans-serif';
    let ny = y + 50;
    for (const nl of noteLines) {
      ctx.fillText(nl, pad + 24, ny);
      ny += 38;
    }
    y += boxH + 24;
  }

  // Footer
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('Travel Guide · Offline-ready MP & Bundelkhand Transit', pad, cardHeight - 62);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function shareViaWhatsApp(
  payload: SharePayload
): Promise<'shared' | 'desktop_fallback' | 'failed'> {
  const blob = await renderTripCardBlob(payload);
  if (!blob) return 'failed';

  const safeName = payload.badge.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const file = new File([blob], `travel-guide-${safeName}.png`, { type: 'image/png' });

  // Mobile / Web Share Level 2: share PNG image directly into WhatsApp!
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: `Travel Guide — ${payload.badge}`,
        text: formatWhatsAppText(payload),
        files: [file],
      });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') return 'shared';
  }

  // Desktop fallback: download PNG card AND open WhatsApp Web via anchor click
  try {
    const url = URL.createObjectURL(blob);
    const dlLink = document.createElement('a');
    dlLink.href = url;
    dlLink.download = `travel-guide-${safeName}.png`;
    document.body.appendChild(dlLink);
    dlLink.click();
    dlLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);

    const waLink = document.createElement('a');
    waLink.href = buildWhatsAppHref(payload);
    waLink.target = '_blank';
    waLink.rel = 'noopener noreferrer';
    document.body.appendChild(waLink);
    waLink.click();
    waLink.remove();

    return 'desktop_fallback';
  } catch {
    return 'failed';
  }
}
