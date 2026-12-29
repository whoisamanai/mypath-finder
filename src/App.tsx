import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ChevronDown, ChevronUp, Package, WifiOff } from 'lucide-react';
import { CITIES, CITY_KEYS } from './data/cities';
import { ALL_FAQS, FALLBACK_LINES, UI_COPY } from './data/i18n';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { auth, testFirestoreConnection } from './lib/firebase';
import { fetchApprovedReportsForCity, type RouteReportDoc } from './lib/reports';
import {
  detectReplyLang,
  resolveLocalQuery,
} from './lib/router';
import type { ChatMessage, Lang, ParcelPrefill } from './types/transit';
import { Header, type AppTab } from './components/Header';
import { TransitCanvas } from './components/TransitCanvas';
import { CityModal } from './components/CityModal';
import { SearchComposer } from './components/SearchComposer';
import { ChatThread } from './components/ChatThread';
import { RoutesDirectory } from './components/RoutesDirectory';
import { ReportModal } from './components/ReportModal';
import { ParcelView } from './components/ParcelView';

const STORAGE_CITY = 'tg_city';
const STORAGE_LANG = 'tg_lang';

/* =====================================================================
   LOADER TIMING — Yahan se skeleton loader ki duration badlein (ms me)
   1200 = 1.2 seconds smooth shimmer loader har route result se pehle!
   ===================================================================== */
const LOADER_MIN_MS = 1200;

/* Pull-down threshold (Chat se neeche kheench kar Parcel kholne ke liye) */
const PULL_THRESHOLD_PX = 68;
const PULL_MAX_PX = 108;

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('input, textarea, select, button, a, summary, [role="button"], [role="option"]'));
}

function readInitialCity(): string {
  try {
    const saved = localStorage.getItem(STORAGE_CITY);
    if (saved && CITY_KEYS.includes(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'gwalior';
}

function readInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_LANG);
    if (saved === 'en' || saved === 'hi') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export default function App() {
  const [currentCity, setCurrentCity] = useState<string>(readInitialCity);
  const [lang, setLang] = useState<Lang>(readInitialLang);
  const [activeTab, setActiveTab] = useState<AppTab>('chat');
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [approvedReports, setApprovedReports] = useState<RouteReportDoc[]>([]);
  const [parcelPrefill, setParcelPrefill] = useState<ParcelPrefill | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pendingTimersRef = useRef<Set<number>>(new Set());
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const pullStartYRef = useRef<number | null>(null);
  const pullActiveRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const isOnline = useOnlineStatus();

  const clearPendingTimers = useCallback(() => {
    pendingTimersRef.current.forEach((id) => window.clearTimeout(id));
    pendingTimersRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  const city = CITIES[currentCity] || CITIES.gwalior;
  const t = UI_COPY[lang];

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Validate Firestore connection once & track Firebase Auth state
  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
    return unsub;
  }, []);

  const refreshApprovedReports = useCallback(async () => {
    if (!navigator.onLine) return;
    try {
      const list = await fetchApprovedReportsForCity(currentCity);
      setApprovedReports(list);
    } catch {
      // Quietly keep cached state if offline/unavailable
    }
  }, [currentCity]);

  useEffect(() => {
    void refreshApprovedReports();
  }, [refreshApprovedReports]);

  // Inject FAQPage JSON-LD once on mount
  useEffect(() => {
    const el = document.getElementById('faqSchema');
    if (!el) return;
    el.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: ALL_FAQS.map((item) => ({
        '@type': 'Question',
        name: item.qEn,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.aEn,
        },
      })),
    });
  }, []);

  // Persist lightweight preferences
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CITY, currentCity);
    } catch {
      // Ignore storage errors
    }
  }, [currentCity]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANG, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  // Announce connectivity changes gracefully
  const prevOnlineRef = useRef<boolean>(isOnline);
  useEffect(() => {
    if (prevOnlineRef.current !== isOnline) {
      prevOnlineRef.current = isOnline;
      showToast(
        isOnline
          ? lang === 'hi'
            ? 'वापस ऑनलाइन'
            : 'Back online'
          : t.offlineBadge
      );
    }
  }, [isOnline, lang, showToast, t.offlineBadge]);

  const scrollToBottom = useCallback(() => {
    window.requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }
    });
  }, []);

  const handleSelectCity = useCallback(
    (nextKey: string) => {
      if (!CITIES[nextKey] || nextKey === currentCity) return;
      clearPendingTimers();
      setCurrentCity(nextKey);
      setMessages([]);
      const label = lang === 'hi' ? CITIES[nextKey].nameHi : CITIES[nextKey].nameEn;
      showToast(lang === 'hi' ? `${label} चुना गया` : `Switched to ${label}`);
    },
    [clearPendingTimers, currentCity, lang, showToast]
  );

  const handleRunQuery = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      setActiveTab('chat');

      const startedAt = Date.now();
      const replyLang = detectReplyLang(trimmed, lang);
      const userId = `usr-${startedAt}-${Math.random().toString(36).slice(2, 6)}`;
      const loadingId = `load-${startedAt}-${Math.random().toString(36).slice(2, 5)}`;

      const userMsg: ChatMessage = {
        id: userId,
        role: 'user',
        rawQuery: trimmed,
        lang: replyLang,
      };
      const loadingMsg: ChatMessage = {
        id: loadingId,
        role: 'bot',
        rawQuery: trimmed,
        lang: replyLang,
        loading: true,
      };

      // Always show the smooth 1.2s shimmer skeleton loader first
      setMessages((prev) => [...prev, userMsg, loadingMsg]);
      scrollToBottom();

      const { message: localMsg, nextCity } = resolveLocalQuery(trimmed, currentCity, lang);

      const timerId = window.setTimeout(() => {
        pendingTimersRef.current.delete(timerId);
        if (localMsg) {
          if (nextCity && CITIES[nextCity]) {
            setCurrentCity(nextCity);
          }
          setMessages((prev) =>
            prev.map((m) => (m.id === loadingId ? { ...localMsg, id: loadingId } : m))
          );
        } else {
          const list = FALLBACK_LINES[replyLang];
          setMessages((prev) =>
            prev.map((m) =>
              m.id === loadingId
                ? {
                    id: loadingId,
                    role: 'bot',
                    rawQuery: trimmed,
                    lang: replyLang,
                    kind: 'fallback',
                    cityKey: currentCity,
                    aiSummary: list[Math.floor(Math.random() * list.length)],
                  }
                : m
            )
          );
        }
        scrollToBottom();
      }, LOADER_MIN_MS);
      pendingTimersRef.current.add(timerId);
    },
    [currentCity, lang, scrollToBottom]
  );

  const handleClearChat = useCallback(() => {
    clearPendingTimers();
    setMessages([]);
  }, [clearPendingTimers]);

  const handleInspectRoute = useCallback(
    (routeId: string) => {
      setActiveTab('chat');
      handleRunQuery(routeId);
    },
    [handleRunQuery]
  );

  const handleSendParcel = useCallback(
    (prefill: Omit<ParcelPrefill, 'nonce'>) => {
      if (CITIES[prefill.cityKey] && prefill.cityKey !== currentCity) {
        setCurrentCity(prefill.cityKey);
      }
      setParcelPrefill({ ...prefill, nonce: Date.now() });
      setActiveTab('parcel');
      scrollRef.current?.scrollTo({ top: 0 });
      showToast(
        lang === 'hi'
          ? `${prefill.routeId} भरा गया: ${prefill.fromStop} → ${prefill.toStop}`
          : `${prefill.routeId} pre-filled: ${prefill.fromStop} → ${prefill.toStop}`
      );
    },
    [currentCity, lang, showToast]
  );

  // If viewport shrinks below mobile breakpoint while Routes tab is open, switch cleanly to Chat
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const handleMq = () => {
      if (mq.matches && activeTab === 'routes') {
        setActiveTab('chat');
      }
    };
    handleMq();
    mq.addEventListener('change', handleMq);
    return () => mq.removeEventListener('change', handleMq);
  }, [activeTab]);

  const hasMessages = messages.length > 0;
  const cityName = lang === 'hi' ? city.nameHi : city.nameEn;
  const pullReady = pullDistance >= PULL_THRESHOLD_PX;

  const beginPull = useCallback(
    (clientY: number, target: EventTarget | null) => {
      if (activeTab !== 'chat') return;
      if ((scrollRef.current?.scrollTop ?? 0) > 2) return;
      if (isInteractiveTarget(target)) return;
      pullStartYRef.current = clientY;
      pullActiveRef.current = true;
    },
    [activeTab]
  );

  const movePull = useCallback((clientY: number) => {
    if (!pullActiveRef.current || pullStartYRef.current === null) return;
    if ((scrollRef.current?.scrollTop ?? 0) > 2) {
      pullActiveRef.current = false;
      pullStartYRef.current = null;
      pullDistanceRef.current = 0;
      setPullDistance(0);
      return;
    }
    const dy = clientY - pullStartYRef.current;
    if (dy <= 0) {
      pullDistanceRef.current = 0;
      setPullDistance(0);
      return;
    }
    const damped = Math.min(PULL_MAX_PX, dy * 0.55);
    pullDistanceRef.current = damped;
    setPullDistance(damped);
  }, []);

  const endPull = useCallback(() => {
    if (!pullActiveRef.current) return;
    const triggered = pullDistanceRef.current >= PULL_THRESHOLD_PX;
    pullActiveRef.current = false;
    pullStartYRef.current = null;
    pullDistanceRef.current = 0;
    setPullDistance(0);
    if (triggered) {
      try {
        navigator.vibrate?.(12);
      } catch {
        // Ignore unsupported vibration API
      }
      setActiveTab('parcel');
      scrollRef.current?.scrollTo({ top: 0 });
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'chat') {
      pullActiveRef.current = false;
      pullStartYRef.current = null;
      pullDistanceRef.current = 0;
      setPullDistance(0);
    }
  }, [activeTab]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-white text-[#0f172a]">
      <TransitCanvas city={city} />

      <Header
        cityName={cityName}
        onOpenCityPicker={() => setCityModalOpen(true)}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        lang={lang}
        onLangChange={setLang}
      />

      <main
        ref={scrollRef}
        onTouchStart={(e) => {
          if (e.touches.length === 1) beginPull(e.touches[0].clientY, e.target);
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 1) movePull(e.touches[0].clientY);
        }}
        onTouchEnd={endPull}
        onTouchCancel={endPull}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button === 0) beginPull(e.clientY, e.target);
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse') movePull(e.clientY);
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'mouse') endPull();
        }}
        onPointerCancel={(e) => {
          if (e.pointerType === 'mouse') endPull();
        }}
        className="relative z-10 h-full overflow-y-auto overscroll-contain pt-[74px]"
      >
        {activeTab === 'chat' ? (
          <div className="max-w-[780px] mx-auto px-[14px] pt-[8px] pb-[145px]">
            {/* Pull-down cue / gesture bar to open Parcel */}
            <div className="flex justify-center mb-3 select-none">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('parcel');
                  scrollRef.current?.scrollTo({ top: 0 });
                }}
                style={{
                  transform: `translateY(${Math.round(pullDistance * 0.45)}px) scale(${pullReady ? 1.04 : 1})`,
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-semibold cursor-pointer border transition-[background-color,color,border-color,box-shadow] duration-200 ${
                  pullReady
                    ? 'bg-[#0f172a] text-white border-[#0f172a] shadow-md'
                    : 'bg-white/88 backdrop-blur-[10px] text-[#475569] border-[var(--border)] shadow-[0_2px_10px_rgba(15,23,42,0.05)] hover:text-[#0f172a]'
                }`}
              >
                <Package className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {pullReady
                    ? lang === 'hi'
                      ? 'पार्सल खोलने के लिए छोड़ें'
                      : 'Release to open Parcel'
                    : lang === 'hi'
                      ? 'पार्सल के लिए नीचे स्वाइप करें'
                      : 'Swipe down for Parcel'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                    pullReady ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {hasMessages && (
              <div
                style={{
                  transform: pullDistance > 0 ? `translateY(${Math.round(pullDistance * 0.35)}px)` : undefined,
                }}
                className="transition-transform duration-150"
              >
                <ChatThread
                  messages={messages}
                  currentCityKey={currentCity}
                  onRetry={handleRunQuery}
                  onClear={handleClearChat}
                  onRunQuery={handleRunQuery}
                  onSendParcel={handleSendParcel}
                  onNotify={showToast}
                  lang={lang}
                />
              </div>
            )}
          </div>
        ) : activeTab === 'routes' ? (
          <div className="max-w-[780px] mx-auto px-[14px] pt-[12px] pb-[48px]">
            <RoutesDirectory
              city={city}
              lang={lang}
              approvedReports={approvedReports}
              onInspectRoute={handleInspectRoute}
              onOpenReportModal={() => setReportModalOpen(true)}
              onSendParcel={handleSendParcel}
            />
          </div>
        ) : (
          <div className="parcel-drawer-enter w-[calc(100%-24px)] sm:w-[calc(100%-28px)] md:w-[88%] lg:w-[70%] lg:max-w-[980px] mx-auto pt-[10px] pb-[48px]">
            <div className="flex justify-center mb-2.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('chat');
                  scrollRef.current?.scrollTo({ top: 0 });
                }}
                className="tap-spring inline-flex items-center gap-1 rounded-full bg-white/88 backdrop-blur-[10px] border border-[var(--border)] px-3 py-1 text-[11.5px] font-semibold text-[#475569] hover:text-[#0f172a] cursor-pointer shadow-[0_2px_8px_rgba(15,23,42,0.04)]"
              >
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'hi' ? 'वापस चैट पर जाएँ' : 'Back to Chat'}</span>
              </button>
            </div>
            <ParcelView
              city={city}
              user={user}
              lang={lang}
              prefill={parcelPrefill}
              onNotify={showToast}
              onOpenChat={() => setActiveTab('chat')}
            />
          </div>
        )}
      </main>

      {activeTab === 'chat' && (
        <SearchComposer
          city={city}
          lang={lang}
          docked={hasMessages}
          onSubmitQuery={handleRunQuery}
          onVoiceError={showToast}
        />
      )}

      <CityModal
        open={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
        currentCity={currentCity}
        onSelectCity={handleSelectCity}
        lang={lang}
      />

      <ReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        currentCity={currentCity}
        user={user}
        lang={lang}
        onNotify={showToast}
        onReportsChanged={() => void refreshApprovedReports()}
      />

      {!isOnline && (
        <div className="fixed left-3.5 bottom-[74px] z-40 inline-flex items-center gap-1.5 rounded-full bg-amber-600 text-white px-3 py-1.5 text-[11.5px] font-semibold shadow-md">
          <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.offlineBadge}</span>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="modal-panel-anim fixed left-1/2 -translate-x-1/2 bottom-[84px] z-50 rounded-full bg-[#0f172a] text-white px-4 py-2 text-[12px] font-semibold shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
