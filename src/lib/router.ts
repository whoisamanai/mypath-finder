import { CITIES, CITY_KEYS } from '../data/cities';
import { INTERCITY_EDGES } from '../data/intercity';
import { CANCER_TIP, GWL_HOSP_TIP, TIGRA_TIP, UI_COPY } from '../data/i18n';
import type { ChatMessage, Lang, RouteLeg, TransitRoute } from '../types/transit';

export const hasDevanagari = (str: string): boolean => /[\u0900-\u097F]/.test(str);

export const detectReplyLang = (raw: string, currentLang: Lang): Lang =>
  hasDevanagari(raw) ? 'hi' : currentLang;

function cleanNaturalLanguage(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[?!.,;:()"']/g, ' ')
    .replace(
      /\b(how (do i|can i|could i|should i|to|will i) (go|reach|get|travel|commute)|what is the (best |fastest |shortest )?(route|tempo|bus|way)|which (tempo|route|auto|bus) (goes|is best|to take|should i take|runs)|where is|tell me (the )?(route|way|tempo|bus)|show me|give me|can you|i want to (go|reach|get|travel)|i need to (go|reach|get|travel)|want to (go|reach|get|travel)|need to (go|reach|get|travel)|going|travelling|traveling|direction|directions|way|please|pls|plz|kindly|bhai|yaar|bro|ka rasta|kaise jaye|kaise jaaye|kahan hai|kidhar hai)\b/gi,
      ' '
    )
    .replace(/\b(tempo|route|auto|bus)\b(?!\s*stand)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[m][n];
}

export function detectCityName(seg: string): string | null {
  const t = seg.toLowerCase().replace(/[?!.,]/g, '').trim();
  if (
    !t ||
    /(station|temple|mandir|fort|kila|mahal|peeth|chauraha|chowk|bazaar|university|college|hospital|aiims|bhel)/i.test(
      t
    )
  ) {
    return null;
  }
  for (const key of CITY_KEYS) {
    const c = CITIES[key];
    if (c.searchKeys.some((k) => t === k || new RegExp(`(^|\\s)${k}(\\s|$)`, 'i').test(t))) {
      return key;
    }
  }
  return null;
}

export function splitOriginDestination(raw: string): string[] {
  const cleaned = cleanNaturalLanguage(raw);

  const betweenMatch = cleaned.match(/^between\s+(.+?)\s+and\s+(.+)$/i);
  if (betweenMatch) return [betweenMatch[1].trim(), betweenMatch[2].trim()];

  const reverseOrderMatch = cleaned.match(/^(?:to|reach|for)\s+(.+?)\s+from\s+(.+)$/i);
  if (reverseOrderMatch) return [reverseOrderMatch[2].trim(), reverseOrderMatch[1].trim()];

  const strippedFrom = cleaned.replace(/^(?:from|se|से)\s+/i, '');
  return strippedFrom
    .split(/\s+(?:se|से|to|towards|till|until|->|→)\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function findRouteByQuery(
  raw: string,
  currentCity: string
): { route: TransitRoute; cityKey: string } | null {
  const q = raw
    .toLowerCase()
    .replace(/[?!.,;:()"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!q || /\b(se|से|to|from|between|->|→)\b/i.test(q)) return null;

  const checkCity = (cityKey: string) => {
    const routes = CITIES[cityKey]?.routes || [];
    for (const r of routes) {
      const idClean = r.id.toLowerCase();
      const idNoHyphen = idClean.replace(/-/g, '');
      const numPart = idClean.replace(/^r-/, '');
      const aliases = (r.routeAliases || []).map((a) => a.toLowerCase());
      if (
        q === idClean ||
        q === idNoHyphen ||
        q === `route ${numPart}` ||
        q === `route no ${numPart}` ||
        q === `रूट ${numPart}` ||
        q === `रूट नंबर ${numPart}` ||
        q === r.name.toLowerCase() ||
        aliases.includes(q)
      ) {
        return { route: r, cityKey };
      }
    }
    if (q.length >= 6) {
      for (const r of routes) {
        if (r.name.toLowerCase().includes(q)) return { route: r, cityKey };
      }
    }
    return null;
  };

  const localHit = checkCity(currentCity);
  if (localHit) return localHit;
  for (const key of CITY_KEYS) {
    if (key === currentCity) continue;
    const hit = checkCity(key);
    if (hit) return hit;
  }
  return null;
}

interface StopMatch {
  stop: string;
  fuzzy: boolean;
  city: string;
}

export function resolveSegmentInCity(seg: string, cityKey: string): StopMatch | null {
  const t = seg.toLowerCase().replace(/[?!.,]/g, '').trim();
  if (!t || !CITIES[cityKey]) return null;

  if (cityKey === 'gwalior') {
    if (/(parashuram|parshuram|परशुराम|परशूराम)/i.test(t)) return { stop: 'Parshuram Chowk', fuzzy: false, city: 'gwalior' };
    if (/(morar|murar|मुरार)/i.test(t) && /(hospital|hosp|हॉस्पिटल|अस्पताल)/i.test(t))
      return { stop: 'Civil Hospital Morar', fuzzy: false, city: 'gwalior' };
    if (/(gwalior|amkho|aamkhoh|ग्वालियर|आमखो)/i.test(t) && /(hospital|hosp|हॉस्पिटल|अस्पताल)/i.test(t))
      return { stop: 'Aamkhoh', fuzzy: false, city: 'gwalior' };
    if (/(30\s*pul|tees\s*pul|unth|oont|ऊँट|ऊंट)/i.test(t)) return { stop: 'Unth Pul', fuzzy: false, city: 'gwalior' };
    if (/(pahadiya|pahariya|girwai|पहाड़िया|पहाडिया|गिरवाई|tigra|तिघरा)/i.test(t))
      return { stop: 'Gol Pahadiya', fuzzy: false, city: 'gwalior' };
    if (/(gole|gola|गोले|गोला)/i.test(t) && /(mandir|मंदिर)/i.test(t))
      return { stop: 'Gola Ka Mandir', fuzzy: false, city: 'gwalior' };
    if (/(sun temple|surya mandir|sur mandir|सन टेंपल|सूर्य मंदिर)/i.test(t))
      return { stop: 'Gola Ka Mandir', fuzzy: false, city: 'gwalior' };
    if (/(krg|केआरजी)/i.test(t)) return { stop: 'KRG College', fuzzy: false, city: 'gwalior' };
    if (/(gargaj|गर्गज)/i.test(t)) return { stop: 'Gargaj Ke Hanuman', fuzzy: false, city: 'gwalior' };
    if (/(hanuman|हनुमान)/i.test(t)) return { stop: 'Hanuman Chauraha', fuzzy: false, city: 'gwalior' };
    if (/(^|\s)12(\s|$)/.test(t)) return { stop: 'Baradari Morar', fuzzy: false, city: 'gwalior' };
  }

  const entries: Array<{ canon: string; al: string }> = [];
  for (const [canon, list] of Object.entries(CITIES[cityKey].aliases)) {
    for (const al of list) entries.push({ canon, al: al.toLowerCase() });
  }
  entries.sort((a, b) => b.al.length - a.al.length);

  for (const e of entries) {
    if (t === e.al || t.includes(e.al)) return { stop: e.canon, fuzzy: false, city: cityKey };
  }

  let best: string | null = null;
  let bestScore = Infinity;
  for (const e of entries) {
    if (Math.abs(e.al.length - t.length) <= 3 && t.length >= 4) {
      const d = levenshtein(t, e.al);
      if (d <= (e.al.length <= 6 ? 1 : 2) && d < bestScore) {
        bestScore = d;
        best = e.canon;
      }
    }
  }
  if (best) return { stop: best, fuzzy: bestScore > 0, city: cityKey };

  const stopWords = new Set(['ke', 'ka', 'ki', 'ko', 'mein', 'me', 'hai', 'se', 'to', 'from', 'the', 'and', 'near', 'for', 'at', 'in']);
  for (const w of t.split(/\s+/)) {
    if (w.length < 3 || stopWords.has(w)) continue;
    for (const e of entries) {
      if (Math.abs(e.al.length - w.length) > 2) continue;
      const d = levenshtein(w, e.al);
      if (d <= (e.al.length <= 4 ? 1 : 2) && d < bestScore) {
        bestScore = d;
        best = e.canon;
      }
    }
  }
  return best ? { stop: best, fuzzy: bestScore > 0, city: cityKey } : null;
}

export function resolveSegmentSmart(seg: string, currentCity: string): StopMatch | null {
  const local = resolveSegmentInCity(seg, currentCity);
  if (local) return local;
  for (const key of CITY_KEYS) {
    if (key === currentCity) continue;
    const match = resolveSegmentInCity(seg, key);
    if (match) return match;
  }
  return null;
}

export function findShortestIntercityLegs(
  fromCityKey: string,
  toCityKey: string,
  excludeCorridorEdgeFrom?: string
): RouteLeg[] | null {
  if (fromCityKey === toCityKey || !CITIES[fromCityKey] || !CITIES[toCityKey]) return null;
  const dist: Record<string, number> = {};
  const prev: Record<string, typeof INTERCITY_EDGES[number]> = {};
  const unvisited = new Set(CITY_KEYS);
  unvisited.forEach((k) => {
    dist[k] = Infinity;
  });
  dist[fromCityKey] = 0;

  while (unvisited.size > 0) {
    let u: string | null = null;
    for (const k of unvisited) {
      if (u === null || dist[k] < dist[u]) u = k;
    }
    if (u === null || dist[u] === Infinity || u === toCityKey) break;
    unvisited.delete(u);

    for (const edge of INTERCITY_EDGES) {
      if (edge.from !== u) continue;
      if (excludeCorridorEdgeFrom && edge.to === excludeCorridorEdgeFrom) continue;
      const alt = dist[u] + edge.mins;
      if (alt < dist[edge.to]) {
        dist[edge.to] = alt;
        prev[edge.to] = edge;
      }
    }
  }

  if (!prev[toCityKey]) return null;
  const legs: RouteLeg[] = [];
  let curr = toCityKey;
  while (prev[curr]) {
    const edge = prev[curr];
    legs.unshift({ route: edge.route, stops: edge.route.stops, mins: edge.mins, isReverse: false });
    curr = edge.from;
  }
  return legs;
}

export function findInterchangePath(
  start: string,
  end: string,
  cityKey: string
): RouteLeg[] | null {
  if (start === end || !CITIES[cityKey]) return null;
  type AdjEdge = { to: string; route: TransitRoute; dt: number; isReverse: boolean };
  const adj: Record<string, AdjEdge[]> = {};

  CITIES[cityKey].routes.forEach((r) => {
    for (let i = 0; i < r.stops.length - 1; i++) {
      const a = r.stops[i];
      const b = r.stops[i + 1];
      const dt = Math.max(2, Math.abs((r.mins[i + 1] || 0) - (r.mins[i] || 0)));
      (adj[a] = adj[a] || []).push({ to: b, route: r, dt, isReverse: false });
      (adj[b] = adj[b] || []).push({ to: a, route: r, dt, isReverse: true });
    }
  });

  type Node = { stop: string; route: TransitRoute | null; dt: number; isReverse: boolean };
  const queue: Node[][] = [[{ stop: start, route: null, dt: 0, isReverse: false }]];
  const visited = new Set<string>([start]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const curr = path[path.length - 1].stop;
    if (curr === end) {
      const legs: RouteLeg[] = [];
      for (let i = 1; i < path.length; i++) {
        const step = path[i];
        if (!step.route) continue;
        if (!legs.length || legs[legs.length - 1].route.id !== step.route.id) {
          legs.push({
            route: step.route,
            stops: [path[i - 1].stop, step.stop],
            mins: step.dt,
            isReverse: step.isReverse,
          });
        } else {
          legs[legs.length - 1].stops.push(step.stop);
          legs[legs.length - 1].mins += step.dt;
        }
      }
      return legs;
    }

    for (const e of adj[curr] || []) {
      if (!visited.has(e.to)) {
        visited.add(e.to);
        queue.push([...path, { stop: e.to, route: e.route, dt: e.dt, isReverse: e.isReverse }]);
      }
    }
  }
  return null;
}

export function collectExtraTips(raw: string, lang: Lang): string[] {
  const lower = raw.toLowerCase();
  const tips: string[] = [];
  if (/(tigra|तिघरा)/i.test(lower)) tips.push(TIGRA_TIP[lang]);
  if (/(cancer|mandhare|mandhre|madre|mate ki mata|ayurved|grmc|gajra|कैंसर|मांढरे|मादरे|आयुर्वेद|गजरा)/i.test(lower)) {
    tips.push(CANCER_TIP[lang]);
  }
  if (/(gwalior|amkho|aamkhoh|ग्वालियर|आमखो)/i.test(lower) && /(hospital|hosp|हॉस्पिटल|अस्पताल)/i.test(lower)) {
    tips.push(GWL_HOSP_TIP[lang]);
  }
  return tips;
}

export function formatDuration(totalMins: number, lang: Lang): string {
  const hrs = Math.floor(totalMins / 60);
  const rem = totalMins % 60;
  if (hrs > 0) {
    return lang === 'hi' ? `~${hrs} घंटे ${rem} मिनट` : `~${hrs} hr ${rem} min`;
  }
  return lang === 'hi' ? `~${totalMins} मिनट` : `~${totalMins} min`;
}

export function resolveLocalQuery(
  raw: string,
  currentCity: string,
  uiLang: Lang
): { message: ChatMessage | null; nextCity: string | null } {
  const lang = detectReplyLang(raw, uiLang);
  const lower = raw.toLowerCase().trim();
  const tips = collectExtraTips(raw, lang);
  const msgId = `bot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  // 1. FAQ shortcut
  if (/^(faq|faqs|questions|सवाल|प्रश्न)$/i.test(lower)) {
    return {
      nextCity: null,
      message: {
        id: msgId,
        role: 'bot',
        rawQuery: raw,
        lang,
        kind: 'faqs',
        heading: lang === 'hi' ? 'प्रमुख प्रश्नोत्तर' : 'Top transit FAQs',
      },
    };
  }

  // 2. Specific route ID / name
  const routeHit = findRouteByQuery(raw, currentCity);
  if (routeHit) {
    const nextCity = routeHit.cityKey !== currentCity ? routeHit.cityKey : null;
    return {
      nextCity,
      message: {
        id: msgId,
        role: 'bot',
        rawQuery: raw,
        lang,
        kind: 'single_route',
        cityKey: routeHit.cityKey,
        route: routeHit.route,
        themeColor: routeHit.route.color,
        tips,
        switchedCityNotice: nextCity
          ? `${UI_COPY[lang].switchedCityPrefix} ${lang === 'hi' ? CITIES[nextCity].nameHi : CITIES[nextCity].nameEn}`
          : undefined,
      },
    };
  }

  // 3. Solo city name or "all routes" request
  const soloCity = detectCityName(lower);
  const isCityAll =
    /(how many|kitne|कितने|all routes|सभी रूट)/i.test(lower) ||
    (soloCity && lower.split(/\s+/).length <= 2 && !/\b(se|से|to|from|between|->|→)\b/i.test(lower));
  if (isCityAll) {
    const targetKey = soloCity || currentCity;
    const nextCity = targetKey !== currentCity ? targetKey : null;
    return {
      nextCity,
      message: {
        id: msgId,
        role: 'bot',
        rawQuery: raw,
        lang,
        kind: 'city_overview',
        cityKey: targetKey,
        heading: `${UI_COPY[lang].allRoutesTitle} ${lang === 'hi' ? CITIES[targetKey].nameHi : CITIES[targetKey].nameEn}`,
        switchedCityNotice: nextCity
          ? `${UI_COPY[lang].switchedCityPrefix} ${lang === 'hi' ? CITIES[nextCity].nameHi : CITIES[nextCity].nameEn}`
          : undefined,
      },
    };
  }

  const parts = splitOriginDestination(raw);
  const fromCity = parts[0] ? detectCityName(parts[0]) : null;
  const toCity = parts[1] ? detectCityName(parts[1]) : null;

  // 4. Inter-city shortest path (+ optional alternate corridor note for Gwalior <-> Bhopal)
  if (parts.length >= 2 && fromCity && toCity && fromCity !== toCity) {
    const legs = findShortestIntercityLegs(fromCity, toCity);
    if (legs) {
      const total = legs.reduce((acc, l) => acc + l.mins, 0);
      const nextCity = fromCity !== currentCity ? fromCity : null;
      let altLegs: RouteLeg[] | undefined;
      let altLabelEn: string | undefined;
      let altLabelHi: string | undefined;

      if (
        (fromCity === 'gwalior' && toCity === 'bhopal') ||
        (fromCity === 'bhopal' && toCity === 'gwalior')
      ) {
        const alt = findShortestIntercityLegs(fromCity, toCity, 'shivpuri');
        if (alt && alt.length > 0) {
          const altTotal = alt.reduce((acc, l) => acc + l.mins, 0);
          altLegs = alt;
          altLabelEn = `Via Datia, Jhansi, Sagar & Vidisha (NH-44 / NH-146 · ${formatDuration(altTotal, 'en')})`;
          altLabelHi = `दतिया, झाँसी, सागर और विदिशा मार्ग (NH-44 / NH-146 · ${formatDuration(altTotal, 'hi')})`;
        }
      }

      return {
        nextCity,
        message: {
          id: msgId,
          role: 'bot',
          rawQuery: raw,
          lang,
          kind: 'intercity_legs',
          cityKey: fromCity,
          legs,
          altLegs,
          altLabelEn,
          altLabelHi,
          themeColor: legs[0].route.color,
          heading:
            lang === 'hi'
              ? `${CITIES[fromCity].nameHi} से ${CITIES[toCity].nameHi} · कुल ${formatDuration(total, 'hi')}`
              : `${CITIES[fromCity].nameEn} to ${CITIES[toCity].nameEn} · Total ${formatDuration(total, 'en')}`,
          tips,
          switchedCityNotice: nextCity
            ? `${UI_COPY[lang].switchedCityPrefix} ${lang === 'hi' ? CITIES[nextCity].nameHi : CITIES[nextCity].nameEn}`
            : undefined,
        },
      };
    }
  }

  // 5. Intra-city direct or BFS interchange
  if (parts.length >= 2) {
    const a = resolveSegmentSmart(parts[0], currentCity);
    const b = resolveSegmentSmart(parts[1], currentCity);
    if (a && b && a.city === b.city && a.stop !== b.stop) {
      const targetKey = a.city;
      const nextCity = targetKey !== currentCity ? targetKey : null;
      const directLegs: RouteLeg[] = CITIES[targetKey].routes
        .filter((r) => r.stops.includes(a.stop) && r.stops.includes(b.stop))
        .map((r) => {
          const i = r.stops.indexOf(a.stop);
          const j = r.stops.indexOf(b.stop);
          const isReverse = i > j;
          return {
            route: r,
            stops: isReverse ? r.stops.slice(j, i + 1).reverse() : r.stops.slice(i, j + 1),
            isReverse,
            mins: Math.max(3, Math.abs((r.mins[j] || 0) - (r.mins[i] || 0))),
          };
        });

      if (directLegs.length > 0) {
        return {
          nextCity,
          message: {
            id: msgId,
            role: 'bot',
            rawQuery: raw,
            lang,
            kind: 'legs',
            cityKey: targetKey,
            legs: directLegs,
            themeColor: directLegs[0].route.color,
            heading: UI_COPY[lang].directTitle,
            tips,
            switchedCityNotice: nextCity
              ? `${UI_COPY[lang].switchedCityPrefix} ${lang === 'hi' ? CITIES[nextCity].nameHi : CITIES[nextCity].nameEn}`
              : undefined,
          },
        };
      }

      const interLegs = findInterchangePath(a.stop, b.stop, targetKey);
      if (interLegs && interLegs.length > 0) {
        return {
          nextCity,
          message: {
            id: msgId,
            role: 'bot',
            rawQuery: raw,
            lang,
            kind: 'legs',
            cityKey: targetKey,
            legs: interLegs,
            themeColor: interLegs[0].route.color,
            heading: UI_COPY[lang].interchangeTitle,
            tips,
            switchedCityNotice: nextCity
              ? `${UI_COPY[lang].switchedCityPrefix} ${lang === 'hi' ? CITIES[nextCity].nameHi : CITIES[nextCity].nameEn}`
              : undefined,
          },
        };
      }
    }
  }

  // 6. Single stop lookup (only for short, direct stop queries so conversational queries reach Gemini)
  const wordCount = raw.trim().split(/\s+/).length;
  if (wordCount <= 4) {
    const single = resolveSegmentSmart(parts[0] || cleanNaturalLanguage(raw), currentCity);
    if (single) {
      const matches = CITIES[single.city].routes.filter((r) => r.stops.includes(single.stop));
      if (matches.length > 0) {
        const nextCity = single.city !== currentCity ? single.city : null;
        return {
          nextCity,
          message: {
            id: msgId,
            role: 'bot',
            rawQuery: raw,
            lang,
            kind: 'single_stop',
            cityKey: single.city,
            stopName: single.stop,
            matchingRoutes: matches,
            themeColor: matches[0].color,
            heading: UI_COPY[lang].connectingTitle,
            tips,
            switchedCityNotice: nextCity
              ? `${UI_COPY[lang].switchedCityPrefix} ${lang === 'hi' ? CITIES[nextCity].nameHi : CITIES[nextCity].nameEn}`
              : undefined,
          },
        };
      }
    }
  }

  return { message: null, nextCity: null };
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for iframe clipboard restrictions
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
