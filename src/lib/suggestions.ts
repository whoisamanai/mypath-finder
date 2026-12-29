import { CITIES, CITY_KEYS } from '../data/cities';
import type { CityData, Lang } from '../types/transit';

export interface SearchSuggestion {
  key: string;
  label: string;
  meta: string;
  query: string;
  kind: 'route' | 'stop' | 'city';
  color?: string;
}

/* =====================================================================
   AUTOCOMPLETE CONFIG — Yahan se maximum suggestions count badlein!
   MAX_SUGGESTIONS: Dropdown me ek saath kitne options dikhenge (5-8 best)
   ===================================================================== */
const MAX_SUGGESTIONS = 6;

export function getSearchSuggestions(
  rawQuery: string,
  city: CityData,
  lang: Lang
): SearchSuggestion[] {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 2) return [];

  // Agar user "A to B" ya "A se B" likh chuka hai to trailing part autocomplete karein
  const splitMatch = rawQuery.match(/^(.*\b(?:to|se|से)\s+)(.+)$/i);
  const prefix = splitMatch ? splitMatch[1] : '';
  const term = (splitMatch ? splitMatch[2] : rawQuery).trim().toLowerCase();
  if (term.length < 1) return [];

  const results: SearchSuggestion[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: SearchSuggestion) => {
    if (results.length >= MAX_SUGGESTIONS) return;
    const dedup = `${item.kind}:${item.label.toLowerCase()}`;
    if (seen.has(dedup)) return;
    seen.add(dedup);
    results.push(item);
  };

  // 1) Active city route IDs & names (only when not typing destination after "to")
  if (!prefix) {
    for (const r of city.routes) {
      const hit =
        r.id.toLowerCase().includes(term) ||
        r.name.toLowerCase().includes(term) ||
        (r.nameHi && r.nameHi.toLowerCase().includes(term)) ||
        r.routeAliases.some((a) => a.toLowerCase().includes(term));
      if (hit) {
        pushUnique({
          key: `route-${r.id}`,
          label: `${r.id} · ${r.name}`,
          meta: `${r.fare} · ${r.stops.length} ${lang === 'hi' ? 'स्टॉप' : 'stops'}`,
          query: r.id,
          kind: 'route',
          color: r.color,
        });
      }
    }
  }

  // 2) Active city stops + aliases
  const stopsSet = new Set<string>();
  for (const r of city.routes) {
    for (const stop of r.stops) {
      if (stopsSet.has(stop)) continue;
      stopsSet.add(stop);
      const aliases = city.aliases[stop] || [];
      const hit =
        stop.toLowerCase().includes(term) ||
        aliases.some((a) => a.toLowerCase().includes(term));
      if (hit) {
        pushUnique({
          key: `stop-${stop}`,
          label: stop,
          meta: prefix
            ? `${lang === 'hi' ? 'गंतव्य जोड़ें' : 'Complete trip'}`
            : lang === 'hi'
              ? city.nameHi
              : city.nameEn,
          query: prefix ? `${prefix}${stop}` : stop,
          kind: 'stop',
        });
      }
    }
  }

  // 3) Intercity hubs across all 11 cities
  for (const k of CITY_KEYS) {
    const c = CITIES[k];
    const hit =
      c.nameEn.toLowerCase().includes(term) ||
      c.nameHi.toLowerCase().includes(term) ||
      c.searchKeys.some((s) => s.toLowerCase().includes(term));
    if (hit) {
      pushUnique({
        key: `city-${k}`,
        label: lang === 'hi' ? c.nameHi : c.nameEn,
        meta: lang === 'hi' ? 'इंटरसिटी हब' : 'Intercity hub',
        query: prefix ? `${prefix}${c.nameEn}` : `${city.nameEn} to ${c.nameEn}`,
        kind: 'city',
      });
    }
  }

  return results;
}
