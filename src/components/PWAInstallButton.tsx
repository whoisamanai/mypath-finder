import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Lang } from '../types/transit';
import { UI_COPY } from '../data/i18n';

interface PWAInstallButtonProps {
  lang: Lang;
}

export function PWAInstallButton({ lang }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inset-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-[#0f172a] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
      >
        <Download className="w-3 h-3" aria-hidden="true" />
        <span className="max-sm:hidden">{UI_COPY[lang].installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inset-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-[#0f172a] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <Download className="w-3 h-3" aria-hidden="true" />
          <span className="max-sm:hidden">{UI_COPY[lang].installIOS}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,23,42,0.28)] backdrop-blur-[4px] p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={UI_COPY[lang].installIOS}
              className="w-full max-w-[340px] rounded-[18px] bg-white border border-[rgba(15,23,42,0.12)] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.22)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 mb-2.5">
                <h3 className="text-[15px] font-bold text-[#0f172a]">
                  {lang === 'hi' ? 'iPhone / iPad पर इंस्टॉल करें' : 'Install on iPhone or iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[13px] text-[#334155] leading-relaxed">
                {lang === 'hi'
                  ? '1. Safari टूलबार में Share बटन दबाएँ। 2. नीचे स्क्रॉल करें और "Add to Home Screen" चुनें।'
                  : '1. Tap the Share button in Safari. 2. Scroll down and select "Add to Home Screen".'}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-full bg-[#0f172a] text-white py-2 text-[13px] font-semibold hover:bg-[#1e293b] transition-colors cursor-pointer"
              >
                {lang === 'hi' ? 'ठीक है' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
