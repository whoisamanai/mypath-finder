import {
  collection,
  deleteDoc,
  doc,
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
import { auth, db, handleFirestoreError, isVerifiedAdmin, OperationType } from './firebase';

export type ReportType = 'diversion' | 'new_route' | 'fare_update' | 'stop_error';
export type ReportStatus = 'pending' | 'approved' | 'rejected';

export interface RouteReportDoc {
  id: string;
  cityKey: string;
  type: ReportType;
  targetRef: string;
  details: string;
  reporterId: string;
  status: ReportStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

// Validation constants mirrored strictly from firebase-blueprint.json
export const REPORT_LIMITS = {
  targetRefMin: 2,
  targetRefMax: 120,
  detailsMin: 10,
  detailsMax: 600,
  contactMin: 3,
  contactMax: 120,
} as const;

const COLLECTION_NAME = 'route_reports';

export async function fetchApprovedReportsForCity(cityKey: string): Promise<RouteReportDoc[]> {
  if (!CITY_KEYS.includes(cityKey)) return [];
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('cityKey', '==', cityKey),
      where('status', '==', 'approved'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RouteReportDoc, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

export async function fetchMyReports(): Promise<RouteReportDoc[]> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return [];
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('reporterId', '==', user.uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RouteReportDoc, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

export async function fetchAllReportsForAdmin(): Promise<RouteReportDoc[]> {
  if (!isVerifiedAdmin(auth.currentUser)) return [];
  try {
    const q = query(collection(db, COLLECTION_NAME), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RouteReportDoc, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

export async function submitCommunityReport(input: {
  cityKey: string;
  type: ReportType;
  targetRef: string;
  details: string;
  contact?: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with a verified Google account to submit a report.');
  }
  if (!CITY_KEYS.includes(input.cityKey)) {
    throw new Error('Please select a valid city.');
  }

  const targetRef = input.targetRef.trim().slice(0, REPORT_LIMITS.targetRefMax);
  const details = input.details.trim().slice(0, REPORT_LIMITS.detailsMax);
  const contact = (input.contact || '').trim().slice(0, REPORT_LIMITS.contactMax);

  if (targetRef.length < REPORT_LIMITS.targetRefMin) {
    throw new Error('Route ID or stop name must be at least 2 characters.');
  }
  if (details.length < REPORT_LIMITS.detailsMin) {
    throw new Error('Please write at least 10 characters explaining the update.');
  }
  if (contact.length > 0 && contact.length < REPORT_LIMITS.contactMin) {
    throw new Error('Optional contact must be at least 3 characters.');
  }

  const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const reportRef = doc(db, COLLECTION_NAME, reportId);

  try {
    const batch = writeBatch(db);
    batch.set(reportRef, {
      cityKey: input.cityKey,
      type: input.type,
      targetRef,
      details,
      reporterId: user.uid,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (contact.length >= REPORT_LIMITS.contactMin) {
      const contactRef = doc(db, COLLECTION_NAME, reportId, 'private', 'contact');
      batch.set(contactRef, {
        contact,
        reporterId: user.uid,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${COLLECTION_NAME}/${reportId}`);
  }
}

export async function moderateReportStatus(
  reportId: string,
  status: ReportStatus
): Promise<void> {
  if (!isVerifiedAdmin(auth.currentUser)) {
    throw new Error('Only the verified admin can moderate reports.');
  }
  const path = `${COLLECTION_NAME}/${reportId}`;
  try {
    await updateDoc(doc(db, COLLECTION_NAME, reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePendingReport(reportId: string): Promise<void> {
  const path = `${COLLECTION_NAME}/${reportId}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
