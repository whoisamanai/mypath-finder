import { CITIES, CITY_KEYS } from './cities';
import { INTERCITY_EDGES } from './intercity';

export function buildCompactTransitContext(): string {
  const citiesSummary = CITY_KEYS.map((key) => {
    const c = CITIES[key];
    const routesList = c.routes
      .map((r) => `  - ${r.id}: ${r.name} (${r.fare}, ${r.timing}) | Stops: ${r.stops.join(' <-> ')}`)
      .join('\n');
    return `City key="${key}" (${c.nameEn} / ${c.nameHi}):\n${routesList}`;
  }).join('\n\n');

  const intercitySummary = INTERCITY_EDGES.map(
    (e) => `- ${e.from} -> ${e.to}: ${e.route.id} (${e.corridor}, ~${e.mins} min, ${e.route.fare})`
  ).join('\n');

  return `${citiesSummary}\n\nIntercity links:\n${intercitySummary}`;
}
