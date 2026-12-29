import { useEffect, useMemo, useRef, useState } from 'react';
import { UI_COPY } from '../data/i18n';
import { getSearchSuggestions, type SearchSuggestion } from '../lib/suggestions';
import type { CityData, Lang } from '../types/transit';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstance;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
}

interface SearchComposerProps {
  city: CityData;
  lang: Lang;
  docked: boolean;
  onSubmitQuery: (query: string) => void;
  onVoiceError: (message: string) => void;
}

export function SearchComposer({
  city,
  lang,
  docked,
  onSubmitQuery,
  onVoiceError,
}: SearchComposerProps) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [listening, setListening] = useState(false);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const t = UI_COPY[lang];

  const suggestions = useMemo(
    () => getSearchSuggestions(value, city, lang),
    [value, city, lang]
  );

  const showSuggestions = focused && suggestions.length > 0;

  useEffect(() => {
    setActiveIdx(-1);
  }, [value]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore teardown errors
        }
      }
    };
  }, []);

  const submitValue = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setVoiceHint(null);
    setFocused(false);
    setActiveIdx(-1);
    onSubmitQuery(trimmed);
    setValue('');
  };

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    // If user typed "A to B..." prefix, fill & run directly; otherwise submit smoothly
    submitValue(item.query);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showSuggestions && activeIdx >= 0 && suggestions[activeIdx]) {
      handleSelectSuggestion(suggestions[activeIdx]);
      return;
    }
    submitValue(value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setFocused(false);
      setActiveIdx(-1);
    }
  };

  const handleToggleVoice = () => {
    const win = window as WindowWithSpeech;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      onVoiceError(t.voiceErr);
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const rec = new SpeechRec();
    rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => {
      setListening(true);
      setVoiceHint(t.listening);
    };
    rec.onend = () => {
      setListening(false);
    };
    rec.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript || '';
      if (text) {
        setValue(text);
        setVoiceHint(t.voiceReady);
        setFocused(true);
        inputRef.current?.focus();
      }
    };
    rec.onerror = () => {
      setListening(false);
      setVoiceHint(null);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
      setVoiceHint(null);
    }
  };

  const chips = lang === 'hi' ? city.chipsHi : city.chipsEn;
  const placeholder = lang === 'hi' ? city.placeholderHi : city.placeholderEn;

  const suggestionPanel = showSuggestions ? (
    <div
      role="listbox"
      aria-label={lang === 'hi' ? 'स्टॉप और रूट सुझाव' : 'Stop and route suggestions'}
      className="autocomplete-panel"
    >
      {suggestions.map((item, idx) => {
        const isActive = idx === activeIdx;
        return (
          <button
            key={item.key}
            type="button"
            role="option"
            aria-selected={isActive}
            onMouseDown={(e) => {
              // Keep focus from closing before click resolves
              e.preventDefault();
              handleSelectSuggestion(item);
            }}
            className={`w-full text-left border-0 px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors border-b border-[rgba(15,23,42,0.06)] last:border-b-0 ${
              isActive ? 'bg-[#eef2f6]' : 'bg-transparent hover:bg-[#f8fafc]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {item.color && (
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
              )}
              <span className="text-[13px] font-semibold text-[#0f172a] truncate">
                {item.label}
              </span>
            </span>
            <span className="text-[11px] font-medium text-[#64748b] shrink-0 whitespace-nowrap">
              {item.meta}
            </span>
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <div ref={wrapperRef} className={`composer-wrap${docked ? ' docked' : ''}`}>
      {/* When docked at bottom, open suggestions upwards so they stay visible */}
      {docked && suggestionPanel}

      <form className="search-box" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setFocused(true);
          }}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          aria-label={placeholder}
          aria-expanded={showSuggestions}
          aria-autocomplete="list"
          className="flex-1 min-w-0 border-0 outline-none bg-transparent text-[15px] max-sm:text-[14px] text-[#0f172a] placeholder:text-[#64748b] py-2"
        />

        <button
          type="button"
          onClick={handleToggleVoice}
          aria-label="Voice search"
          title="Voice search"
          className={`tap-spring w-[38px] h-[38px] max-sm:w-[34px] max-sm:h-[34px] rounded-full border border-[rgba(15,23,42,0.12)] bg-[#f1f5f9] text-[#0f172a] flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#e2e8f0] ${
            listening ? 'mic-listening' : ''
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" x2="12" y1="19" y2="22" />
          </svg>
        </button>

        <button
          type="submit"
          className="tap-spring border-0 rounded-full bg-[#0f172a] text-white px-4 py-2.5 max-sm:px-3 max-sm:py-2 max-sm:text-[12.5px] text-[13px] font-semibold cursor-pointer whitespace-nowrap shrink-0 hover:bg-[#1e293b]"
        >
          {t.ask}
        </button>
      </form>

      {/* When floating in center, show suggestions cleanly beneath the input */}
      {!docked && suggestionPanel}

      {!docked && !showSuggestions && (
        <div className="w-full max-w-[650px] flex flex-wrap justify-center gap-1.5 px-1">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => submitValue(chip)}
              className="tap-spring border border-[rgba(15,23,42,0.11)] bg-white/95 backdrop-blur-[8px] text-[#0f172a] rounded-full px-3 py-1.5 text-[12px] font-medium cursor-pointer shadow-[0_2px_8px_rgba(15,23,42,0.06)] hover:bg-[#0f172a] hover:text-white"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {voiceHint && (
        <div className="text-[11.5px] text-[#475569] text-center">{voiceHint}</div>
      )}
    </div>
  );
}
