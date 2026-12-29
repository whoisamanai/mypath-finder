import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import type { User } from 'firebase/auth';
import { Check, Loader2, Lock, Phone, ShieldCheck, Truck, X } from 'lucide-react';
import { CITIES, CITY_KEYS } from '../data/cities';
import { isVerifiedAdmin, signInWithGoogle } from '../lib/firebase';
import {
  fetchApprovedPartnersForCity,
  fetchMyPartnerApplications,
  fetchPendingPartnerApplications,
  getPartnerPhonePrivate,
  moderatePartnerApplication,
  PARTNER_LIMITS,
  submitDriverPartnerApplication,
  type DriverPartnerDoc,
  type VehicleType,
} from '../lib/partners';
import type { CityData, Lang } from '../types/transit';

interface PartnersPanelProps {
  city: CityData;
  user: User | null;
  lang: Lang;
  onNotify: (msg: string) => void;
}

const VEHICLE_LABELS: Record<VehicleType, { en: string; hi: string }> = {
  auto: { en: 'Auto', hi: 'ऑटो' },
  tempo: { en: 'Mini-Tempo', hi: 'मिनी-टेम्पो' },
  erickshaw: { en: 'E-Rickshaw', hi: 'ई-रिक्शा' },
};

export function PartnersPanel({ city, user, lang, onNotify }: PartnersPanelProps) {
  const [cityKey, setCityKey] = useState(city.key);
  const selectedCity = CITIES[cityKey] || city;
  const [routeId, setRouteId] = useState(selectedCity.routes[0]?.id || '');
  const [vehicleType, setVehicleType] = useState<VehicleType>('tempo');
  const [vehicleId, setVehicleId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [approvedPartners, setApprovedPartners] = useState<DriverPartnerDoc[]>([]);
  const [myApps, setMyApps] = useState<DriverPartnerDoc[]>([]);
  const [pendingApps, setPendingApps] = useState<DriverPartnerDoc[]>([]);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, string>>({});
  const [loadingLists, setLoadingLists] = useState(false);

  const isAdmin = isVerifiedAdmin(user);

  useEffect(() => {
    setCityKey(city.key);
  }, [city.key]);

  useEffect(() => {
    const firstRoute = selectedCity.routes[0];
    if (firstRoute && !selectedCity.routes.some((r) => r.id === routeId)) {
      setRouteId(firstRoute.id);
    }
  }, [selectedCity, routeId]);

  const refreshLists = useCallback(async () => {
    if (!navigator.onLine) return;
    setLoadingLists(true);
    try {
      const approved = await fetchApprovedPartnersForCity(city.key);
      setApprovedPartners(approved);
      if (user && user.emailVerified) {
        const mine = await fetchMyPartnerApplications();
        setMyApps(mine);
        if (isAdmin) {
          const pending = await fetchPendingPartnerApplications();
          setPendingApps(pending);
        } else {
          setPendingApps([]);
        }
      } else {
        setMyApps([]);
        setPendingApps([]);
      }
    } catch {
      // Quietly retain previous UI state on transient offline errors
    } finally {
      setLoadingLists(false);
    }
  }, [city.key, user, isAdmin]);

  useEffect(() => {
    void refreshLists();
  }, [refreshLists]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch {
      onNotify(lang === 'hi' ? 'साइन इन पूरा नहीं हुआ' : 'Sign-in cancelled or failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await submitDriverPartnerApplication({
        cityKey,
        routeId,
        vehicleId,
        vehicleType,
        displayName,
        phone,
      });
      setVehicleId('');
      setDisplayName('');
      setPhone('');
      onNotify(
        lang === 'hi'
          ? 'आवेदन जमा हो गया! वेरिफ़िकेशन के बाद आपका वाहन लिस्ट में दिखेगा।'
          : 'Application submitted! Your vehicle appears publicly once verified.'
      );
      void refreshLists();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
            ? 'आवेदन जमा नहीं हो सका।'
            : 'Could not submit application.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleModerate = async (partnerId: string, status: 'approved' | 'rejected') => {
    try {
      await moderatePartnerApplication(partnerId, status);
      onNotify(
        status === 'approved'
          ? lang === 'hi'
            ? 'पार्टनर अप्रूव किया गया'
            : 'Partner approved'
          : lang === 'hi'
            ? 'आवेदन रिजेक्ट किया गया'
            : 'Application rejected'
      );
      void refreshLists();
    } catch {
      onNotify(lang === 'hi' ? 'अपडेट नहीं हो पाया' : 'Could not update application');
    }
  };

  const handleRevealPhone = async (partnerId: string) => {
    if (revealedPhones[partnerId]) {
      setRevealedPhones((prev) => {
        const next = { ...prev };
        delete next[partnerId];
        return next;
      });
      return;
    }
    try {
      const num = await getPartnerPhonePrivate(partnerId);
      if (num) setRevealedPhones((prev) => ({ ...prev, [partnerId]: num }));
    } catch {
      onNotify(lang === 'hi' ? 'नंबर लोड नहीं हुआ' : 'Could not load phone number');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Driver value summary */}
      <div className="route-card space-y-2" style={{ '--rc': '#0f172a' } as CSSProperties}>
        <div className="flex items-center gap-2 text-[15px] font-bold text-[#0f172a]">
          <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'hi' ? 'ड्राइवर / पार्टनर ऑनबोर्डिंग' : 'Driver & Partner Onboarding'}
          </span>
        </div>
        <p className="text-[12.5px] text-[#475569] leading-[1.5]">
          {lang === 'hi'
            ? 'अपने रोज़ के रूट पर अतिरिक्त ₹20–₹50 प्रति बॉक्स कमाएँ। 0% कमीशन — पूरा नकद सीधे आपको मिलता है।'
            : 'Earn an extra ₹20–₹50 per box on your daily route. Zero commission — drivers keep 100% of the cash.'}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-semibold text-[#334155]">
          <span>{lang === 'hi' ? '100% नकद आपका' : '100% cash kept'}</span>
          <span aria-hidden="true">·</span>
          <span>{lang === 'hi' ? 'कोई कमीशन नहीं' : '0% platform fee'}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3 h-3" aria-hidden="true" />
            {lang === 'hi' ? 'फ़ोन नंबर प्राइवेट रहता है' : 'Phone stays private'}
          </span>
        </div>
      </div>

      {/* Registration form */}
      {!user ? (
        <div className="route-card text-center py-6 space-y-3" style={{ '--rc': '#0f172a' } as CSSProperties}>
          <p className="text-[13px] text-[#334155] max-w-md mx-auto leading-relaxed">
            {lang === 'hi'
              ? 'वेरिफ़ाइड पार्टनर के रूप में जुड़ने के लिए अपने Google अकाउंट से साइन इन करें।'
              : 'Sign in with Google to register your auto, mini-tempo, or e-rickshaw.'}
          </p>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleSignIn()}
            className="tap-spring rounded-full bg-[#0f172a] text-white px-5 py-2.5 text-[13px] font-semibold hover:bg-[#1e293b] cursor-pointer disabled:opacity-60"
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
        <form
          onSubmit={handleSubmit}
          className="route-card space-y-3"
          style={{ '--rc': '#10b981' } as CSSProperties}
        >
          {error && <div className="warn-badge w-full">{error}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block">
              <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                {lang === 'hi' ? 'आपका नाम' : 'Driver display name'}
              </span>
              <input
                type="text"
                required
                minLength={PARTNER_LIMITS.displayNameMin}
                maxLength={PARTNER_LIMITS.displayNameMax}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={lang === 'hi' ? 'जैसे राजेश शर्मा' : 'e.g. Rajesh Sharma'}
                className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                {lang === 'hi' ? 'गाड़ी नंबर' : 'Vehicle number'}
              </span>
              <input
                type="text"
                required
                minLength={PARTNER_LIMITS.vehicleIdMin}
                maxLength={PARTNER_LIMITS.vehicleIdMax}
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                placeholder="MP07 T 1234"
                className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] uppercase outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block">
              <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
                {lang === 'hi' ? 'शहर' : 'City'}
              </span>
              <select
                value={cityKey}
                onChange={(e) => setCityKey(e.target.value)}
                className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none"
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
                {lang === 'hi' ? 'मुख्य रूट' : 'Primary route'}
              </span>
              <select
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
                className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] outline-none"
              >
                {selectedCity.routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} — {r.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#475569]">
              {lang === 'hi' ? 'वाहन का प्रकार:' : 'Vehicle type:'}
            </span>
            <div className="inset-track inline-flex rounded-full p-[3px]">
              {(['auto', 'tempo', 'erickshaw'] as VehicleType[]).map((vt) => (
                <button
                  key={vt}
                  type="button"
                  onClick={() => setVehicleType(vt)}
                  className={`border-0 bg-transparent rounded-full px-3 py-1 text-[11.5px] font-semibold cursor-pointer whitespace-nowrap ${
                    vehicleType === vt ? 'inset-active' : 'text-[#475569]'
                  }`}
                >
                  {lang === 'hi' ? VEHICLE_LABELS[vt].hi : VEHICLE_LABELS[vt].en}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="block text-[11.5px] font-semibold text-[#475569] mb-1">
              {lang === 'hi'
                ? 'फ़ोन नंबर (प्राइवेट — पब्लिक लिस्ट में नहीं दिखेगा)'
                : 'Phone number (private — only for admin verification)'}
            </span>
            <input
              type="tel"
              required
              minLength={PARTNER_LIMITS.phoneMin}
              maxLength={PARTNER_LIMITS.phoneMax}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="inset-input w-full rounded-[11px] px-3 py-2 text-[13px] text-[#0f172a] tabular-nums outline-none"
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
                  ? 'जमा हो रहा है...'
                  : 'Submitting...'
                : lang === 'hi'
                  ? 'पार्टनर के रूप में जुड़ें'
                  : 'Apply as Route Partner'}
            </span>
          </button>
        </form>
      )}

      {/* Admin moderation queue */}
      {isAdmin && pendingApps.length > 0 && (
        <div className="rounded-[14px] bg-white/92 backdrop-blur-[10px] border border-[var(--border)] px-4 py-3.5 space-y-2.5">
          <h3 className="text-[14px] font-bold text-[#0f172a] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-amber-700" aria-hidden="true" />
            <span>
              {lang === 'hi' ? 'पेंडिंग ड्राइवर आवेदन (एडमिन)' : 'Pending applications (Admin)'}
            </span>
          </h3>
          <div className="space-y-2">
            {pendingApps.map((p) => (
              <div
                key={p.partnerId}
                className="rounded-[12px] bg-[#f8fafc] border border-[rgba(15,23,42,0.09)] px-3 py-2.5 text-[12.5px] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0f172a]">
                    {p.displayName} · {p.vehicleId}
                  </span>
                  <span className="text-[11px] font-semibold text-[#64748b] tabular-nums">
                    {CITIES[p.cityKey]?.nameEn || p.cityKey} · {p.routeId} ·{' '}
                    {VEHICLE_LABELS[p.vehicleType]?.en || p.vehicleType}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleRevealPhone(p.partnerId)}
                    className="tap-spring inline-flex items-center gap-1 rounded-full border border-[rgba(15,23,42,0.14)] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f172a] cursor-pointer"
                  >
                    <Phone className="w-3 h-3" aria-hidden="true" />
                    <span>{revealedPhones[p.partnerId] || 'View phone'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleModerate(p.partnerId, 'approved')}
                    className="tap-spring inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleModerate(p.partnerId, 'rejected')}
                    className="tap-spring inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* My submitted partner applications */}
      {myApps.length > 0 && (
        <div className="rounded-[14px] bg-white/92 backdrop-blur-[10px] border border-[var(--border)] px-4 py-3.5 space-y-2">
          <h3 className="text-[14px] font-bold text-[#0f172a]">
            {lang === 'hi' ? 'मेरे आवेदन' : 'My applications'}
          </h3>
          {myApps.map((app) => (
            <div
              key={app.partnerId}
              className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] py-1.5 border-b border-[rgba(15,23,42,0.06)] last:border-b-0"
            >
              <span className="font-semibold text-[#0f172a]">
                {app.vehicleId} · {app.routeId} ({VEHICLE_LABELS[app.vehicleType]?.[lang]})
              </span>
              <span className="text-[11.5px] font-bold text-[#475569] capitalize">
                {app.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Public verified partners directory (NO phone numbers!) */}
      <div className="rounded-[14px] bg-white/92 backdrop-blur-[10px] border border-[var(--border)] px-4 py-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-bold text-[#0f172a]">
            {lang === 'hi'
              ? `${city.nameHi} के वेरिफ़ाइड पार्टनर`
              : `Verified partners in ${city.nameEn}`}
          </h3>
          {loadingLists && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#64748b]" aria-hidden="true" />
          )}
        </div>

        {approvedPartners.length === 0 ? (
          <p className="text-[12.5px] text-[#64748b]">
            {lang === 'hi'
              ? 'इस शहर में अभी कोई वेरिफ़ाइड पार्टनर सूचीबद्ध नहीं है — पहले पार्टनर बनें!'
              : 'No verified partners listed for this city yet — be the first to apply.'}
          </p>
        ) : (
          <div className="space-y-2">
            {approvedPartners.map((p) => (
              <div
                key={p.partnerId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[11px] bg-[#f8fafc] border border-[rgba(15,23,42,0.08)] px-3 py-2 text-[12.5px]"
              >
                <div>
                  <div className="font-bold text-[#0f172a]">{p.displayName}</div>
                  <div className="text-[11.5px] text-[#64748b] tabular-nums">
                    {p.vehicleId} · {VEHICLE_LABELS[p.vehicleType]?.[lang]} · {p.routeId}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'hi' ? 'वेरिफ़ाइड' : 'Verified'}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
