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
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export type VehicleType = 'auto' | 'tempo' | 'erickshaw';
export type PartnerStatus = 'pending' | 'approved' | 'rejected';

export interface DriverPartnerDoc {
  partnerId: string;
  cityKey: string;
  routeId: string;
  vehicleId: string;
  vehicleType: VehicleType;
  displayName: string;
  status: PartnerStatus;
  applicantUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const PARTNER_LIMITS = {
  displayNameMin: 2,
  displayNameMax: 60,
  vehicleIdMin: 2,
  vehicleIdMax: 24,
  phoneMin: 8,
  phoneMax: 20,
} as const;

const PARTNERS_COLLECTION = 'driver_partners';

function generatePartnerId(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `DP-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export async function submitDriverPartnerApplication(input: {
  cityKey: string;
  routeId: string;
  vehicleId: string;
  vehicleType: VehicleType;
  displayName: string;
  phone: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with a verified Google account to apply.');
  }
  if (!CITY_KEYS.includes(input.cityKey)) {
    throw new Error('Please select a valid city.');
  }

  const displayName = input.displayName.trim().slice(0, PARTNER_LIMITS.displayNameMax);
  const vehicleId = input.vehicleId.trim().toUpperCase().slice(0, PARTNER_LIMITS.vehicleIdMax);
  const phone = input.phone.trim().slice(0, PARTNER_LIMITS.phoneMax);
  const routeId = input.routeId.trim().slice(0, 24);

  if (displayName.length < PARTNER_LIMITS.displayNameMin) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (vehicleId.length < PARTNER_LIMITS.vehicleIdMin) {
    throw new Error('Please enter your auto/tempo vehicle number.');
  }
  if (phone.length < PARTNER_LIMITS.phoneMin) {
    throw new Error('Please enter a valid phone number (8–20 digits).');
  }

  const partnerId = generatePartnerId();
  const parentRef = doc(db, PARTNERS_COLLECTION, partnerId);
  const privateRef = doc(db, PARTNERS_COLLECTION, partnerId, 'private', 'contact');

  try {
    const batch = writeBatch(db);
    batch.set(parentRef, {
      partnerId,
      cityKey: input.cityKey,
      routeId,
      vehicleId,
      vehicleType: input.vehicleType,
      displayName,
      status: 'pending',
      applicantUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(privateRef, {
      phone,
      applicantUid: user.uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return partnerId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${PARTNERS_COLLECTION}/${partnerId}`);
  }
}

export async function fetchApprovedPartnersForCity(cityKey: string): Promise<DriverPartnerDoc[]> {
  try {
    const q = query(
      collection(db, PARTNERS_COLLECTION),
      where('cityKey', '==', cityKey),
      where('status', '==', 'approved'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as DriverPartnerDoc)
      .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PARTNERS_COLLECTION);
  }
}

export async function fetchMyPartnerApplications(): Promise<DriverPartnerDoc[]> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return [];
  try {
    const q = query(
      collection(db, PARTNERS_COLLECTION),
      where('applicantUid', '==', user.uid),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as DriverPartnerDoc)
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PARTNERS_COLLECTION);
  }
}

export async function fetchPendingPartnerApplications(): Promise<DriverPartnerDoc[]> {
  try {
    const q = query(
      collection(db, PARTNERS_COLLECTION),
      where('status', '==', 'pending'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as DriverPartnerDoc)
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PARTNERS_COLLECTION);
  }
}

export async function getPartnerPhonePrivate(partnerId: string): Promise<string | null> {
  const path = `${PARTNERS_COLLECTION}/${partnerId}/private/contact`;
  try {
    const snap = await getDoc(doc(db, PARTNERS_COLLECTION, partnerId, 'private', 'contact'));
    if (!snap.exists()) return null;
    const data = snap.data() as { phone?: string };
    return typeof data.phone === 'string' ? data.phone : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function moderatePartnerApplication(
  partnerId: string,
  status: 'approved' | 'rejected'
): Promise<void> {
  const path = `${PARTNERS_COLLECTION}/${partnerId}`;
  try {
    await updateDoc(doc(db, PARTNERS_COLLECTION, partnerId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
