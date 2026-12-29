import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Loader2, LogOut, Trash2, X } from 'lucide-react';
import { CITIES, CITY_KEYS } from '../data/cities';
import { isVerifiedAdmin, signInWithGoogle, signOutUser } from '../lib/firebase';
import {
  deletePendingReport,
  fetchAllReportsForAdmin,
  fetchApprovedReportsForCity,
  fetchMyReports,
  moderateReportStatus,
  REPORT_LIMITS,
  submitCommunityReport,
  type ReportType,
  type RouteReportDoc,
} from '../lib/reports';
import type { Lang } from '../types/transit';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  currentCity: string;
  user: User | null;
  lang: Lang;
  onNotify: (message: string) => void;
  onReportsChanged: () => void;
}

const TYPE_LABELS: Record<ReportType, { en: string; hi: string }> = {
  diversion: { en: 'Road diversion', hi: 'रोड डायवर्ज़न' },
  new_route: { en: 'New route', hi: 'नया रूट' },
  fare_update: { en: 'Fare update', hi: 'किराया बदलाव' },
  stop_error: { en: 'Stop correction', hi: 'स्टॉप सुधार' },
};

export function ReportModal({
  open,
  onClose,
  currentCity,
  user,
  lang,
  onNotify,
  onReportsChanged,
}: ReportModalProps) {
  const [tab, setTab] = useState<'submit' | 'updates'>('submit');
  const [cityKey, setCityKey] = useState(currentCity);
  const [type, setType] = useState<ReportType>('diversion');
  const [targetRef, setTargetRef] = useState('');
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [approvedList, setApprovedList] = useState<RouteReportDoc[]>([]);
  const [myList, setMyList] = useState<RouteReportDoc[]>([]);
  const [adminList, setAdminList] = useState<RouteReportDoc[]>([]);

  const isAdmin = isVerifiedAdmin(user);

  useEffect(() => {
    if (open) {
      setCityKey(currentCity);
      setErrorMsg(null);
    }
  }, [open, currentCity]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const loadUpdates = useCallback(async () => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const [approved, mine, allAdmin] = await Promise.all([
        fetchApprovedReportsForCity(currentCity),
        user && user.emailVerified ? fetchMyReports() : Promise.resolve([]),
        isAdmin ? fetchAllReportsForAdmin() : Promise.resolve([]),
      ]);
      setApprovedList(approved);
      setMyList(mine);
      setAdminList(allAdmin);
    } catch {
      setErrorMsg(
        lang === 'hi'
          ? 'रिपोर्ट लोड नहीं हो सकीं।'
          : 'Could not load community updates right now.'
      );
    } finally {
      setLoadingList(false);
    }
  }, [currentCity, isAdmin, lang, user]);

  useEffect(() => {
    if (open && tab === 'updates') {
      void loadUpdates();
    }
  }, [open, tab, loadUpdates]);

  if (!open) return null;

  const handleSignIn = async () => {
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch {
      setErrorMsg(
        lang === 'hi' ? 'साइन इन पूरा नहीं हो पाया।' : 'Sign-in was cancelled or failed.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await submitCommunityReport({ cityKey, type, targetRef, details, contact });
      setTargetRef('');
      setDetails('');
      setContact('');
      onNotify(
        lang === 'hi'
          ? 'धन्यवाद! आपकी रिपोर्ट रिव्यू के लिए भेज दी गई है।'
          : 'Thanks! Your report has been submitted for review.'
      );
      setTab('updates');
      onReportsChanged();
      void loadUpdates();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'hi'
            ? 'रिपोर्ट सेव नहीं हो पाई।'
            : 'Could not submit report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleModerate = async (reportId: string, status: 'approved' | 'rejected') => {
    try {
      await moderateReportStatus(reportId, status);
      onNotify(
        status === 'approved'
          ? lang === 'hi'
            ? 'रिपोर्ट अप्रूव की गई'
            : 'Report approved'
          : lang === 'hi'
            ? 'रिपोर्ट रिजेक्ट की गई'
            : 'Report rejected'
      );
      onReportsChanged();
      void loadUpdates();
    } catch {
      setErrorMsg(lang === 'hi' ? 'अपडेट असफल रहा।' : 'Moderation update failed.');
    }
  };

  const handleDelete = async (reportId: string) => {
    try {
      await deletePendingReport(reportId);
      onNotify(lang === 'hi' ? 'रिपोर्ट हटा दी गई' : 'Report removed');
      onReportsChanged();
      void loadUpdates();
    } catch {
      setErrorMsg(lang === 'hi' ? 'हटाने में त्रुटि।' : 'Could not delete report.');
    }
  };

  const displayList = isAdmin ? adminList : myList;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'hi' ? 'कम्युनिटी रूट रिपोर्ट' : 'Community route report'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-backdrop-anim fixed inset-0 z-50 flex items-center justify-center p-4 bg-[rgba(15,23,42,0.3)] backdrop-blur-[4px]"
    >
      <div className="modal-panel-anim w-full max-w-[460px] max-h-[calc(100dvh-40px)] flex flex-col overflow-hidden rounded-[18px] bg-white/98 backdrop-blur-[16px] border border-[rgba(15,23,42,0.14)] shadow-[0_20px_50px_rgba(15,23,42,0.22)]">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[rgba(15,23,42,0.08)]">
          <h3 className="text-[15px] font-bold text-[#0f172a]">
            {lang === 'hi' ? 'रूट या डायवर्ज़न रिपोर्ट करें' : 'Report Diversion or Route'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap-spring w-8 h-8 rounded-full flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inset segmented tab switch */}
        <div className="px-4 pt-3 flex items-center justify-between gap-2">
          <div className="inset-track inline-flex rounded-full p-[3px]">
            <button
              type="button"
              onClick={() => setTab('submit')}
              className={`border-0 bg-transparent rounded-full px-3 py-1 text-[12px] font-semibold cursor-pointer ${
                tab === 'submit' ? 'inset-active' : 'text-[#475569]'
              }`}
            >
              {lang === 'hi' ? 'नई रिपोर्ट' : 'Submit'}
            </button>
            <button
              type="button"
              onClick={() => setTab('updates')}
              className={`border-0 bg-transparent rounded-full px-3 py-1 text-[12px] font-semibold cursor-pointer ${
                tab === 'updates' ? 'inset-active' : 'text-[#475569]'
              }`}
            >
              {isAdmin
                ? lang === 'hi'
                  ? 'मॉडरेशन'
                  : 'Review'
                : lang === 'hi'
                  ? 'अपडेट्स'
                  : 'Updates'}
            </button>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748b] hover:text-[#0f172a] border-0 bg-transparent cursor-pointer"
            >
              <LogOut className="w-3 h-3" aria-hidden="true" />
              <span>{lang === 'hi' ? 'साइन आउट' : 'Sign out'}</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {errorMsg && <div className="warn-badge w-full">{errorMsg}</div>}

          {tab === 'submit' ? (
            !user ? (
              <div className="rounded-[14px] bg-[#f8fafc] border border-[rgba(15,23,42,0.08)] p-4 text-center space-y-3">
                <p className="text-[13px] text-[#334155] leading-relaxed">
                  {lang === 'hi'
                    ? 'गलत या स्पैम रिपोर्ट रोकने के लिए कृपया अपने Google अकाउंट से साइन इन करें।'
                    : 'Sign in with Google to help keep commuter route updates accurate and spam-free.'}
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleSignIn()}
                  className="tap-spring rounded-full bg-[#0f172a] text-white px-5 py-2 text-[13px] font-semibold hover:bg-[#1e293b] cursor-pointer disabled:opacity-60"
                >
                  {authBusy
                    ? lang === 'hi'
                      ? 'साइन इन हो रहा है...'
                      : 'Signing in...'
                    : lang === 'hi'
                      ? 'Google से साइन इन करें'
                      : 'Sign in with Google'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                      {lang === 'hi' ? 'शहर' : 'City'}
                    </span>
                    <select
                      value={cityKey}
                      onChange={(e) => setCityKey(e.target.value)}
                      className="inset-input w-full rounded-[11px] px-2.5 py-2 text-[13px] text-[#0f172a] outline-none"
                    >
                      {CITY_KEYS.map((k) => (
                        <option key={k} value={k}>
                          {lang === 'hi' ? CITIES[k].nameHi : CITIES[k].nameEn}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                      {lang === 'hi' ? 'प्रकार' : 'Report type'}
                    </span>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as ReportType)}
                      className="inset-input w-full rounded-[11px] px-2.5 py-2 text-[13px] text-[#0f172a] outline-none"
                    >
                      {(Object.keys(TYPE_LABELS) as ReportType[]).map((rt) => (
                        <option key={rt} value={rt}>
                          {lang === 'hi' ? TYPE_LABELS[rt].hi : TYPE_LABELS[rt].en}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                    {lang === 'hi' ? 'रूट नंबर या स्टॉप नाम' : 'Route ID or stop name'}
                  </span>
                  <input
                    type="text"
                    required
                    minLength={REPORT_LIMITS.targetRefMin}
                    maxLength={REPORT_LIMITS.targetRefMax}
                    value={targetRef}
                    onChange={(e) => setTargetRef(e.target.value)}
                    placeholder={lang === 'hi' ? 'जैसे R-8 या फूल बाग' : 'e.g. R-8 or Phoolbagh'}
                    className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                    {lang === 'hi' ? 'बदलाव की जानकारी' : 'What changed?'}
                  </span>
                  <textarea
                    required
                    rows={3}
                    minLength={REPORT_LIMITS.detailsMin}
                    maxLength={REPORT_LIMITS.detailsMax}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder={
                      lang === 'hi'
                        ? 'डायवर्ज़न, नया रास्ता, सही किराया या टाइमिंग लिखें...'
                        : 'Describe the diversion, new route, fare, or timing update...'
                    }
                    className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none resize-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                    {lang === 'hi'
                      ? 'संपर्क (वैकल्पिक — सिर्फ एडमिन को दिखेगा)'
                      : 'Contact (optional — private, admin only)'}
                  </span>
                  <input
                    type="text"
                    maxLength={REPORT_LIMITS.contactMax}
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder={lang === 'hi' ? 'फ़ोन या ईमेल (छोड़ भी सकते हैं)' : 'Email or phone (optional)'}
                    className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="tap-spring w-full rounded-full bg-[#0f172a] text-white py-2.5 text-[13px] font-semibold hover:bg-[#1e293b] cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {submitting
                      ? lang === 'hi'
                        ? 'भेज रहे हैं...'
                        : 'Submitting...'
                      : lang === 'hi'
                        ? 'रिपोर्ट भेजें'
                        : 'Submit report'}
                  </span>
                </button>
              </form>
            )
          ) : loadingList ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#475569]" aria-hidden="true" />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Public approved notices for current city */}
              <div>
                <h4 className="text-[12px] font-bold text-[#475569] mb-2">
                  {lang === 'hi' ? 'सत्यापित शहर अपडेट्स' : 'Verified city updates'}
                </h4>
                {approvedList.length === 0 ? (
                  <p className="text-[12.5px] text-[#64748b]">
                    {lang === 'hi'
                      ? 'अभी इस शहर में कोई नया डायवर्ज़न अपडेट नहीं है।'
                      : 'No verified community updates for this city yet.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {approvedList.map((rep) => (
                      <div
                        key={rep.id}
                        className="rounded-[12px] bg-[#eff6ff] border border-[#bfdbfe] px-3 py-2 text-[12.5px]"
                      >
                        <div className="font-bold text-[#1e3a8a]">
                          {TYPE_LABELS[rep.type]?.[lang]} · {rep.targetRef}
                        </div>
                        <p className="text-[#1e293b] mt-0.5 leading-snug">{rep.details}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Own pending reports or Admin queue */}
              {user && (
                <div>
                  <h4 className="text-[12px] font-bold text-[#475569] mb-2">
                    {isAdmin
                      ? lang === 'hi'
                        ? 'सभी रिपोर्ट्स (एडमिन रिव्यू)'
                        : 'All reports (Admin review)'
                      : lang === 'hi'
                        ? 'आपकी भेजी गई रिपोर्ट्स'
                        : 'Your submitted reports'}
                  </h4>
                  {displayList.length === 0 ? (
                    <p className="text-[12.5px] text-[#64748b]">
                      {lang === 'hi' ? 'कोई रिपोर्ट नहीं।' : 'No submissions yet.'}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {displayList.map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-[12px] bg-[#f8fafc] border border-[rgba(15,23,42,0.1)] px-3 py-2.5 text-[12.5px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#0f172a]">
                              {CITIES[rep.cityKey]?.[lang === 'hi' ? 'nameHi' : 'nameEn']} ·{' '}
                              {rep.targetRef}
                            </span>
                            <span
                              className={`text-[10.5px] font-bold rounded-full px-2 py-0.5 ${
                                rep.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : rep.status === 'rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {rep.status}
                            </span>
                          </div>
                          <p className="text-[#334155] mt-1 leading-snug">{rep.details}</p>

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {isAdmin && rep.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => void handleModerate(rep.id, 'approved')}
                                className="tap-spring inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                              >
                                <Check className="w-3 h-3" aria-hidden="true" />
                                <span>{lang === 'hi' ? 'अप्रूव' : 'Approve'}</span>
                              </button>
                            )}
                            {isAdmin && rep.status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={() => void handleModerate(rep.id, 'rejected')}
                                className="tap-spring inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                              >
                                <X className="w-3 h-3" aria-hidden="true" />
                                <span>{lang === 'hi' ? 'रिजेक्ट' : 'Reject'}</span>
                              </button>
                            )}
                            {(isAdmin || rep.status === 'pending') && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(rep.id)}
                                className="tap-spring inline-flex items-center gap-1 rounded-full border border-[rgba(15,23,42,0.14)] bg-white text-[#475569] px-2.5 py-1 text-[11px] font-semibold cursor-pointer hover:text-rose-700"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                <span>{lang === 'hi' ? 'हटाएँ' : 'Delete'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
