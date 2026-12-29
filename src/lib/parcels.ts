import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { CITY_KEYS } from '../data/cities';
import type { Lang, TransitRoute } from '../types/transit';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export type ParcelPayAt = 'pickup' | 'drop';
export type ParcelStatus = 'in_transit' | 'delivered' | 'cancelled';

export type ParcelUnitPrice = 20 | 30 | 40 | 50;

export interface ParcelOrderDoc {
  orderId: string;
  cityKey: string;
  routeId: string;
  fromStop: string;
  toStop: string;
  isReverse: boolean;
  estimatedMins: number;
  bufferMins: number;
  itemName: string;
  underTenKg: boolean;
  boxCount?: number;
  unitPriceInr?: ParcelUnitPrice;
  totalPriceInr?: number;
  isFragile?: boolean;
  payAt: ParcelPayAt;
  vehicleId: string;
  photoAttached: boolean;
  status: ParcelStatus;
  pickupCode?: string;
  senderUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

/* =====================================================================
   PARCEL TIMING, PRICING & LIMITS (Mirrors firebase-blueprint.json)
   BUFFER_MINS: Har parcel ETA ke upar extra 5 min stop handover buffer
   Slabs: <= 1/3 route = ₹20, <= 1/2 = ₹30, <= 3/4 = ₹40, > 3/4 = ₹50
   ===================================================================== */
export const PARCEL_BUFFER_MINS = 5;
export const PARCEL_MAX_BOXES = 10;
export const PARCEL_PRICE_SLABS: readonly ParcelUnitPrice[] = [20, 30, 40, 50];

export const PARCEL_LIMITS = {
  orderIdMin: 5,
  orderIdMax: 24,
  itemNameMin: 2,
  itemNameMax: 80,
  vehicleIdMin: 2,
  vehicleIdMax: 24,
} as const;

const PARCELS_COLLECTION = 'parcels';

export function computeParcelSlice(
  route: TransitRoute,
  fromStop: string,
  toStop: string
): {
  isReverse: boolean;
  estimatedMins: number;
  sliceStops: string[];
} {
  const i1 = route.stops.indexOf(fromStop);
  const i2 = route.stops.indexOf(toStop);
  if (i1 === -1 || i2 === -1 || i1 === i2) {
    return {
      isReverse: false,
      estimatedMins: Math.max(5, route.mins[route.mins.length - 1] || 20),
      sliceStops: route.stops,
    };
  }
  const isReverse = i1 > i2;
  const start = Math.min(i1, i2);
  const end = Math.max(i1, i2);
  const rawMins = Math.abs((route.mins[end] ?? 0) - (route.mins[start] ?? 0));
  const sliceStops = isReverse
    ? route.stops.slice(start, end + 1).reverse()
    : route.stops.slice(start, end + 1);
  return {
    isReverse,
    estimatedMins: Math.max(1, rawMins || 10),
    sliceStops,
  };
}

export function computeParcelPricing(
  route: TransitRoute,
  fromStop: string,
  toStop: string,
  boxCount: number
): {
  unitPriceInr: ParcelUnitPrice;
  totalPriceInr: number;
  routeSharePct: number;
  slabLabelEn: string;
  slabLabelHi: string;
} {
  const safeBoxes = Math.min(PARCEL_MAX_BOXES, Math.max(1, Math.round(boxCount)));
  const fullMins = route.mins[route.mins.length - 1] || 0;
  const slice = computeParcelSlice(route, fromStop, toStop);

  let ratio = 1;
  if (fullMins > 0) {
    ratio = slice.estimatedMins / fullMins;
  } else if (route.stops.length > 1) {
    ratio = (slice.sliceStops.length - 1) / (route.stops.length - 1);
  }
  ratio = Math.min(1, Math.max(0.05, ratio));
  const routeSharePct = Math.round(ratio * 100);

  let unitPriceInr: ParcelUnitPrice = 50;
  let slabLabelEn = 'Full corridor (>75% of route)';
  let slabLabelHi = 'पूरा रूट (>75%)';
  if (ratio <= 1 / 3) {
    unitPriceInr = 20;
    slabLabelEn = 'Short hop (≤33% of route)';
    slabLabelHi = 'छोटा रास्ता (≤33%)';
  } else if (ratio <= 0.5) {
    unitPriceInr = 30;
    slabLabelEn = 'Mid hop (≤50% of route)';
    slabLabelHi = 'आधा रूट (≤50%)';
  } else if (ratio <= 0.75) {
    unitPriceInr = 40;
    slabLabelEn = 'Long hop (≤75% of route)';
    slabLabelHi = 'लंबा रूट (≤75%)';
  }

  return {
    unitPriceInr,
    totalPriceInr: unitPriceInr * safeBoxes,
    routeSharePct,
    slabLabelEn,
    slabLabelHi,
  };
}

export async function compressParcelPhoto(
  file: File
): Promise<{ dataUrl: string; sizeKb: number }> {
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file'));
      el.src = imgUrl;
    });

    const maxEdge = 640;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    const approxBytes = Math.round(((dataUrl.length - 23) * 3) / 4);
    return { dataUrl, sizeKb: Math.max(1, Math.round(approxBytes / 1024)) };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

function generateOrderId(): string {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `TG-${num}`;
}

function generateFourDigitOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function normalizeOrderId(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, PARCEL_LIMITS.orderIdMax);
}

export async function createParcelOrder(input: {
  cityKey: string;
  routeId: string;
  fromStop: string;
  toStop: string;
  isReverse: boolean;
  estimatedMins: number;
  itemName: string;
  underTenKg: boolean;
  boxCount: number;
  unitPriceInr: ParcelUnitPrice;
  isFragile: boolean;
  payAt: ParcelPayAt;
  vehicleId: string;
  photoAttached: boolean;
}): Promise<{ orderId: string; otpCode: string; totalPriceInr: number }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with a verified Google account to create a parcel order.');
  }
  if (!CITY_KEYS.includes(input.cityKey)) {
    throw new Error('Please select a valid city.');
  }
  if (!input.underTenKg) {
    throw new Error('Please confirm each box weighs under 10 kg and is safe.');
  }

  const safeBoxCount = Math.round(input.boxCount);
  if (safeBoxCount < 1 || safeBoxCount > PARCEL_MAX_BOXES) {
    throw new Error(`Box count must be between 1 and ${PARCEL_MAX_BOXES}.`);
  }
  if (!PARCEL_PRICE_SLABS.includes(input.unitPriceInr)) {
    throw new Error('Invalid parcel price slab.');
  }
  const totalPriceInr = input.unitPriceInr * safeBoxCount;

  const itemName = input.itemName.trim().slice(0, PARCEL_LIMITS.itemNameMax);
  const vehicleId = input.vehicleId.trim().toUpperCase().slice(0, PARCEL_LIMITS.vehicleIdMax);
  if (itemName.length < PARCEL_LIMITS.itemNameMin) {
    throw new Error('Item name must be at least 2 characters.');
  }
  if (vehicleId.length < PARCEL_LIMITS.vehicleIdMin) {
    throw new Error('Enter the partner taxi/auto number (at least 2 characters).');
  }
  if (input.fromStop === input.toStop) {
    throw new Error('Pickup and drop stops must be different.');
  }

  const orderId = generateOrderId();
  const otpCode = generateFourDigitOtp();
  const orderRef = doc(db, PARCELS_COLLECTION, orderId);
  const secretRef = doc(db, PARCELS_COLLECTION, orderId, 'secrets', 'handover');

  try {
    const batch = writeBatch(db);
    batch.set(orderRef, {
      orderId,
      cityKey: input.cityKey,
      routeId: input.routeId.slice(0, 24),
      fromStop: input.fromStop.slice(0, 120),
      toStop: input.toStop.slice(0, 120),
      isReverse: Boolean(input.isReverse),
      estimatedMins: Math.min(1440, Math.max(1, Math.round(input.estimatedMins))),
      bufferMins: PARCEL_BUFFER_MINS,
      itemName,
      underTenKg: true,
      boxCount: safeBoxCount,
      unitPriceInr: input.unitPriceInr,
      totalPriceInr,
      isFragile: Boolean(input.isFragile),
      payAt: input.payAt,
      vehicleId,
      photoAttached: Boolean(input.photoAttached),
      status: 'in_transit',
      senderUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(secretRef, {
      otpCode,
      senderUid: user.uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { orderId, otpCode, totalPriceInr };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${PARCELS_COLLECTION}/${orderId}`);
  }
}

export async function getParcelOrderById(rawOrderId: string): Promise<ParcelOrderDoc | null> {
  const orderId = normalizeOrderId(rawOrderId);
  if (orderId.length < PARCEL_LIMITS.orderIdMin) return null;
  const path = `${PARCELS_COLLECTION}/${orderId}`;
  try {
    const snap = await getDoc(doc(db, PARCELS_COLLECTION, orderId));
    if (!snap.exists()) return null;
    return snap.data() as ParcelOrderDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getParcelOtpForSender(orderId: string): Promise<string | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  const path = `${PARCELS_COLLECTION}/${orderId}/secrets/handover`;
  try {
    const snap = await getDoc(doc(db, PARCELS_COLLECTION, orderId, 'secrets', 'handover'));
    if (!snap.exists()) return null;
    const data = snap.data() as { otpCode?: string };
    return typeof data.otpCode === 'string' ? data.otpCode : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchMySentParcels(): Promise<ParcelOrderDoc[]> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return [];
  try {
    const q = query(
      collection(db, PARCELS_COLLECTION),
      where('senderUid', '==', user.uid),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as ParcelOrderDoc)
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PARCELS_COLLECTION);
  }
}

export async function confirmParcelDeliveryWithOtp(
  rawOrderId: string,
  rawOtp: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with Google to confirm parcel pickup.');
  }
  const orderId = normalizeOrderId(rawOrderId);
  const otp = rawOtp.trim();
  if (!/^[0-9]{4}$/.test(otp)) {
    throw new Error('Please enter the 4-digit code from the taxi/auto driver.');
  }
  try {
    await updateDoc(doc(db, PARCELS_COLLECTION, orderId), {
      status: 'delivered',
      pickupCode: otp,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied')) {
      throw new Error('Incorrect 4-digit driver code or order is no longer active.');
    }
    handleFirestoreError(error, OperationType.UPDATE, `${PARCELS_COLLECTION}/${orderId}`);
  }
}

export async function cancelParcelOrder(orderId: string): Promise<void> {
  const path = `${PARCELS_COLLECTION}/${orderId}`;
  try {
    await updateDoc(doc(db, PARCELS_COLLECTION, orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Note: Intentionally excludes the secret 4-digit driver OTP!
export function buildParcelWhatsAppHref(
  order: {
    orderId: string;
    routeId: string;
    fromStop: string;
    toStop: string;
    estimatedMins: number;
    bufferMins: number;
    itemName: string;
    boxCount?: number;
    unitPriceInr?: number;
    totalPriceInr?: number;
    isFragile?: boolean;
    vehicleId: string;
    payAt: ParcelPayAt;
  },
  cityName: string,
  lang: Lang
): string {
  const totalMins = order.estimatedMins + order.bufferMins;
  const boxes = order.boxCount ?? 1;
  const fareLineEn = order.totalPriceInr
    ? `₹${order.totalPriceInr} (${boxes} ${boxes === 1 ? 'box' : 'boxes'} × ₹${order.unitPriceInr ?? order.totalPriceInr})`
    : `${boxes} ${boxes === 1 ? 'box' : 'boxes'}`;
  const fareLineHi = order.totalPriceInr
    ? `₹${order.totalPriceInr} (${boxes} बॉक्स × ₹${order.unitPriceInr ?? order.totalPriceInr})`
    : `${boxes} बॉक्स`;
  const fragileTagEn = order.isFragile ? ' · Fragile' : '';
  const fragileTagHi = order.isFragile ? ' · नाज़ुक सामान' : '';
  const payLabel =
    lang === 'hi'
      ? order.payAt === 'drop'
        ? `ड्रॉप पर नकद — ${fareLineHi}`
        : `पिकअप पर नकद — ${fareLineHi}`
      : order.payAt === 'drop'
        ? `Cash to driver at drop — ${fareLineEn}`
        : `Cash to driver at pickup — ${fareLineEn}`;

  const lines =
    lang === 'hi'
      ? [
          `📦 *ट्रैवल गाइड पार्सल* — *${order.orderId}*`,
          `शहर: ${cityName} · रूट: ${order.routeId}`,
          `सामान: ${order.itemName} (≤10 kg प्रति बॉक्स${fragileTagHi})`,
          `रास्ता: ${order.fromStop} → ${order.toStop}`,
          `गाड़ी नंबर: ${order.vehicleId}`,
          `अनुमानित समय: ~${order.estimatedMins} मिनट (+${order.bufferMins} मिनट बफ़र = ${totalMins} मिनट)`,
          `भुगतान: ${payLabel}`,
          '',
          `ऐप के Parcel → Receiver टैब में ऑर्डर ID डालकर ट्रैक करें और स्टॉप पर ड्राइवर से 4-डिजिट कोड पूछकर ${boxes} बॉक्स चेक कर लें।`,
        ]
      : [
          `📦 *Travel Guide Parcel* — *${order.orderId}*`,
          `City: ${cityName} · Route: ${order.routeId}`,
          `Item: ${order.itemName} (≤10 kg per box${fragileTagEn})`,
          `Trip: ${order.fromStop} → ${order.toStop}`,
          `Vehicle ID: ${order.vehicleId}`,
          `ETA: ~${order.estimatedMins} min (+${order.bufferMins} min buffer = ${totalMins} min)`,
          `Payment: ${payLabel}`,
          '',
          `Track in Travel Guide (Parcel → Receiver tab) using Order ID ${order.orderId}, verify all ${boxes} ${boxes === 1 ? 'box' : 'boxes'}, and ask the driver for the 4-digit handover code.`,
        ];

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
