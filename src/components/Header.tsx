import type { Lang } from '../types/transit';
import { UI_COPY } from '../data/i18n';
import { PWAInstallButton } from './PWAInstallButton';

export type AppTab = 'chat' | 'routes' | 'parcel';

interface HeaderProps {
  cityName: string;
  onOpenCityPicker: () => void;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
}

export function Header({
  cityName,
  onOpenCityPicker,
  activeTab,
  onTabChange,
  lang,
  onLangChange,
}: HeaderProps) {
  const t = UI_COPY[lang];

  return (
    <header className="fixed top-2.5 max-sm:top-2 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-12px)] sm:w-[calc(100%-28px)] md:w-[88%] lg:w-[70%] lg:max-w-[980px] flex items-center justify-between gap-1.5 px-3.5 py-2 max-sm:px-2 max-sm:py-1.5 rounded-full bg-white/92 backdrop-blur-[14px] border border-[var(--border)] shadow-[0_6px_24px_rgba(15,23,42,0.08)] transition-[width,padding] duration-200">
      <div className="flex items-center gap-1.5 min-w-0 shrink">
        <span className="text-[14.5px] max-sm:text-[12.5px] font-bold tracking-[-0.02em] text-[#0f172a] whitespace-nowrap truncate max-sm:hidden pl-1">
          {t.brandTitle}
        </span>

        <button
          type="button"
          onClick={onOpenCityPicker}
          aria-label={lang === 'hi' ? 'शहर बदलें' : 'Select city'}
          className="inset-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 max-sm:px-2.5 max-sm:py-1 text-[12px] max-sm:text-[11px] font-bold text-[#0f172a] cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{cityName}</span>
          <svg
            viewBox="0 0 24 24"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>

      <div className="flex items-center gap-1.5 max-sm:gap-1 shrink-0">
        <PWAInstallButton lang={lang} />

        <nav
          className="inset-track flex rounded-full p-[3px] shrink-0"
          aria-label="Primary navigation"
        >
          <button
            type="button"
            onClick={() => onTabChange('chat')}
            className={`border-0 bg-transparent rounded-full px-3 py-1 max-sm:px-2 max-sm:text-[10.5px] text-[12px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              activeTab === 'chat' ? 'inset-active' : 'text-[#475569]'
            }`}
          >
            {t.tabChat}
          </button>
          <button
            type="button"
            onClick={() => onTabChange('routes')}
            className={`max-sm:hidden border-0 bg-transparent rounded-full px-3 py-1 text-[12px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              activeTab === 'routes' ? 'inset-active' : 'text-[#475569]'
            }`}
          >
            {t.tabRoutes}
          </button>
          <button
            type="button"
            onClick={() => onTabChange('parcel')}
            className={`border-0 bg-transparent rounded-full px-3 py-1 max-sm:px-2 max-sm:text-[10.5px] text-[12px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              activeTab === 'parcel' ? 'inset-active' : 'text-[#475569]'
            }`}
          >
            {t.tabParcel}
          </button>
        </nav>

        <div
          className="inset-track flex rounded-full p-[3px] shrink-0"
          role="group"
          aria-label="Language"
        >
          <button
            type="button"
            onClick={() => onLangChange('en')}
            className={`border-0 bg-transparent rounded-full px-2.5 py-1 max-sm:px-1.5 max-sm:text-[10.5px] text-[12px] font-bold cursor-pointer whitespace-nowrap transition-colors ${
              lang === 'en' ? 'inset-active' : 'text-[#475569]'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onLangChange('hi')}
            className={`border-0 bg-transparent rounded-full px-2.5 py-1 max-sm:px-1.5 max-sm:text-[10.5px] text-[12px] font-bold cursor-pointer whitespace-nowrap transition-colors ${
              lang === 'hi' ? 'inset-active' : 'text-[#475569]'
            }`}
          >
            हिं
          </button>
        </div>
      </div>
    </header>
  );
}
