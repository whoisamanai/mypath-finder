export type Lang = 'en' | 'hi';

export type LoopType = 'strict' | 'optional' | null;

export interface TransitRoute {
  id: string;
  color: string;
  name: string;
  nameHi?: string;
  routeAliases: string[];
  timing: string;
  freq: string;
  fare: string;
  loopType: LoopType;
  stops: string[];
  mins: number[];
  noteEn: string;
  noteHi: string;
}

export interface CanvasHub {
  id: string;
  label: string;
  x: number;
  y: number;
  stops?: string[];
}

export type CanvasEdge = [string, string];

export interface CityData {
  key: string;
  nameEn: string;
  nameHi: string;
  regionEn: string;
  regionHi: string;
  searchKeys: string[];
  highlightsEn: string;
  highlightsHi: string;
  chipsEn: string[];
  chipsHi: string[];
  placeholderEn: string;
  placeholderHi: string;
  routes: TransitRoute[];
  hubs: CanvasHub[];
  edges: CanvasEdge[];
  aliases: Record<string, string[]>;
}

export interface IntercityEdge {
  from: string;
  to: string;
  mins: number;
  corridor: string;
  route: TransitRoute;
}

export interface RouteLeg {
  route: TransitRoute;
  stops: string[];
  mins: number;
  isReverse: boolean;
}

export interface FaqItem {
  qEn: string;
  aEn: string;
  qHi: string;
  aHi: string;
  cityKey?: string;
}

export type ChatResultKind =
  | 'single_route'
  | 'city_overview'
  | 'legs'
  | 'intercity_legs'
  | 'single_stop'
  | 'faqs'
  | 'advice'
  | 'error'
  | 'fallback';

export interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  rawQuery: string;
  lang: Lang;
  kind?: ChatResultKind;
  themeColor?: string;
  cityKey?: string;
  route?: TransitRoute;
  legs?: RouteLeg[];
  altLegs?: RouteLeg[];
  altLabelEn?: string;
  altLabelHi?: string;
  heading?: string;
  stopName?: string;
  matchingRoutes?: TransitRoute[];
  tips?: string[];
  aiSummary?: string;
  errorText?: string;
  loading?: boolean;
  switchedCityNotice?: string;
}

export interface ParcelPrefill {
  cityKey: string;
  routeId: string;
  fromStop: string;
  toStop: string;
  nonce: number;
}
