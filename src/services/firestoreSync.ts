import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  Appointment,
  AtelierConfig,
  Barber,
  BarberNotification,
  BlockedClient,
  BlockedSlot,
  ClientUser,
  Course,
  GalleryItem,
  PixConfig,
  Reward,
  Service,
  SpecialtyCategory,
  VipClubConfig,
  VipSubscriber,
} from '../types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'jackson.tcrx@gmail.com';

export const sanitizeFirestoreId = (raw: string): string => {
  const cleaned = (raw || 'doc').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `doc_${Date.now()}`;
};

export const isBootstrappedAdminEmail = (email?: string | null): boolean =>
  Boolean(email && email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL);

export const getShopStaffEmails = (barbers: Barber[]): string[] => {
  const set = new Set<string>([BOOTSTRAPPED_ADMIN_EMAIL]);
  for (const b of barbers) {
    const email = (b.email || '').trim().toLowerCase();
    if (email && email.includes('@') && email.length <= 180) {
      set.add(email);
    }
  }
  return Array.from(set).slice(0, 25);
};

export const makeBookedSlotKey = (barberId: string, date: string, time: string): string =>
  `${barberId}|${date}|${time}`;

export interface PublicCatalogPayload {
  atelierConfig?: AtelierConfig;
  services?: Service[];
  barbersPublic?: Partial<Barber>[];
  courses?: Course[];
  galleryItems?: GalleryItem[];
  vipConfig?: VipClubConfig;
  pixConfig?: PixConfig;
  rewards?: Reward[];
  specialties?: SpecialtyCategory[];
}

export interface PublicSchedulePayload {
  baseTimeSlots?: string[];
  blockedSlots?: BlockedSlot[];
  bookedSlotKeys?: string[];
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result as Partial<T>;
}

function safeTruncatedJson(data: unknown, maxLen: number, fallbackJson = '[]'): string {
  try {
    const str = JSON.stringify(data);
    if (str.length <= maxLen) return str;
    if (Array.isArray(data)) {
      const trimmed = [...data];
      while (trimmed.length > 0) {
        trimmed.pop();
        const candidate = JSON.stringify(trimmed);
        if (candidate.length <= maxLen) return candidate;
      }
    }
    return fallbackJson;
  } catch {
    return fallbackJson;
  }
}

export function subscribePublicStorefront(callbacks: {
  onCatalog: (payload: PublicCatalogPayload) => void;
  onSchedule: (payload: PublicSchedulePayload) => void;
}): Unsubscribe {
  const catalogRef = doc(db, 'public_storefront', 'catalog');
  const scheduleRef = doc(db, 'public_storefront', 'schedule');

  const unsubCatalog = onSnapshot(
    catalogRef,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const parsed: PublicCatalogPayload = {};
      try {
        if (typeof data.atelierConfigJson === 'string') parsed.atelierConfig = JSON.parse(data.atelierConfigJson);
        if (typeof data.servicesJson === 'string') parsed.services = JSON.parse(data.servicesJson);
        if (typeof data.barbersPublicJson === 'string') parsed.barbersPublic = JSON.parse(data.barbersPublicJson);
        if (typeof data.coursesJson === 'string') parsed.courses = JSON.parse(data.coursesJson);
        if (typeof data.galleryItemsJson === 'string') parsed.galleryItems = JSON.parse(data.galleryItemsJson);
        if (typeof data.vipConfigJson === 'string') parsed.vipConfig = JSON.parse(data.vipConfigJson);
        if (typeof data.pixConfigJson === 'string') parsed.pixConfig = JSON.parse(data.pixConfigJson);
        if (typeof data.rewardsJson === 'string') parsed.rewards = JSON.parse(data.rewardsJson);
        if (typeof data.specialtiesJson === 'string') parsed.specialties = JSON.parse(data.specialtiesJson);
      } catch (e) {
        console.warn('Error parsing public catalog JSON:', e);
      }
      callbacks.onCatalog(parsed);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'public_storefront/catalog');
    }
  );

  const unsubSchedule = onSnapshot(
    scheduleRef,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const parsed: PublicSchedulePayload = {};
      if (Array.isArray(data.baseTimeSlots)) {
        parsed.baseTimeSlots = data.baseTimeSlots.filter((s): s is string => typeof s === 'string');
      }
      if (typeof data.blockedSlotsJson === 'string') {
        try {
          parsed.blockedSlots = JSON.parse(data.blockedSlotsJson);
        } catch {
          // ignore
        }
      }
      if (Array.isArray(data.bookedSlotKeys)) {
        parsed.bookedSlotKeys = data.bookedSlotKeys.filter((s): s is string => typeof s === 'string');
      }
      callbacks.onSchedule(parsed);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'public_storefront/schedule');
    }
  );

  return () => {
    unsubCatalog();
    unsubSchedule();
  };
}

export async function savePublicCatalogToCloud(params: {
  atelierConfig: AtelierConfig;
  services: Service[];
  barbers: Barber[];
  courses: Course[];
  galleryItems: GalleryItem[];
  vipConfig: VipClubConfig;
  pixConfig: PixConfig;
  rewards: Reward[];
  specialties: SpecialtyCategory[];
}): Promise<void> {
  if (!auth.currentUser || !isBootstrappedAdminEmail(auth.currentUser.email)) return;

  const publicBarbers = params.barbers.map(
    ({ pin: _pin, email: _email, ...rest }) => rest
  );

  const payload = {
    docType: 'catalog',
    atelierConfigJson: safeTruncatedJson(params.atelierConfig, 14500, '{}'),
    servicesJson: safeTruncatedJson(params.services, 79000, '[]'),
    barbersPublicJson: safeTruncatedJson(publicBarbers, 49000, '[]'),
    coursesJson: safeTruncatedJson(params.courses, 39000, '[]'),
    galleryItemsJson: safeTruncatedJson(params.galleryItems, 340000, '[]'),
    vipConfigJson: safeTruncatedJson(params.vipConfig, 24000, '{}'),
    pixConfigJson: safeTruncatedJson(params.pixConfig, 145000, '{}'),
    rewardsJson: safeTruncatedJson(params.rewards, 19000, '[]'),
    specialtiesJson: safeTruncatedJson(params.specialties, 4800, '[]'),
    serverUpdatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'public_storefront', 'catalog'), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'public_storefront/catalog');
  }
}

export async function savePublicScheduleToCloud(params: {
  baseTimeSlots: string[];
  blockedSlots: BlockedSlot[];
  bookedSlotKeys: string[];
}): Promise<void> {
  if (!auth.currentUser || !isBootstrappedAdminEmail(auth.currentUser.email)) return;

  const payload = {
    docType: 'schedule',
    baseTimeSlots: params.baseTimeSlots.slice(0, 60),
    blockedSlotsJson: safeTruncatedJson(params.blockedSlots, 49000, '[]'),
    bookedSlotKeys: params.bookedSlotKeys.slice(0, 1000),
    serverUpdatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'public_storefront', 'schedule'), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'public_storefront/schedule');
  }
}

export async function updateBookedSlotInCloud(
  slotKey: string,
  action: 'add' | 'remove'
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const scheduleRef = doc(db, 'public_storefront', 'schedule');
  try {
    const snap = await getDoc(scheduleRef);
    if (!snap.exists()) return;
    const existingKeys: string[] = Array.isArray(snap.data().bookedSlotKeys)
      ? snap.data().bookedSlotKeys.filter((k: unknown): k is string => typeof k === 'string')
      : [];

    let nextKeys: string[];
    if (action === 'add') {
      if (existingKeys.includes(slotKey)) return;
      nextKeys = [...existingKeys, slotKey].slice(-1000);
    } else {
      nextKeys = existingKeys.filter((k) => k !== slotKey);
    }

    await updateDoc(scheduleRef, {
      bookedSlotKeys: nextKeys,
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'public_storefront/schedule');
  }
}

export async function upsertClientProfileInCloud(
  user: ClientUser,
  barbers: Barber[]
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) return;

  const isAdmin = isBootstrappedAdminEmail(auth.currentUser.email);
  const targetId = isAdmin ? sanitizeFirestoreId(user.id || uid) : uid;
  const clientRef = doc(db, 'clients', targetId);
  const staffEmails = getShopStaffEmails(barbers);

  try {
    const existingSnap = await getDoc(clientRef);
    if (!existingSnap.exists()) {
      await setDoc(clientRef, {
        id: targetId,
        ownerUid: targetId,
        name: (user.name || 'Cliente').trim().slice(0, 120),
        email: (user.email || auth.currentUser.email || '').trim().slice(0, 180),
        phone: (user.phone || '').trim().slice(0, 40),
        memberCode: (user.memberCode || `IMP-${Math.floor(1000 + Math.random() * 9000)}`).slice(0, 32),
        tier: isAdmin ? user.tier : 'Cliente Cadastrado',
        points: isAdmin ? Math.max(0, Math.round(user.points || 0)) : 0,
        joinedDate: (user.joinedDate || new Date().toLocaleDateString('pt-BR')).slice(0, 40),
        staffEmails,
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(clientRef, {
        name: (user.name || existingSnap.data().name || 'Cliente').trim().slice(0, 120),
        phone: (user.phone || existingSnap.data().phone || '').trim().slice(0, 40),
        email: (user.email || existingSnap.data().email || '').trim().slice(0, 180),
        serverUpdatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `clients/${targetId}`);
  }
}

export async function incrementClientPointsInCloud(
  clientId: string,
  addedPoints: number
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified || addedPoints <= 0) return;

  const targetId = sanitizeFirestoreId(clientId);
  const clientRef = doc(db, 'clients', targetId);
  try {
    const snap = await getDoc(clientRef);
    if (!snap.exists()) return;
    const currentPoints = Number(snap.data().points || 0);
    const boundedDelta = Math.min(1000, Math.max(0, Math.round(addedPoints)));
    await updateDoc(clientRef, {
      points: currentPoints + boundedDelta,
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `clients/${targetId}`);
  }
}

export async function createAppointmentInCloud(
  appt: Appointment,
  barbers: Barber[]
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) return;

  const docId = sanitizeFirestoreId(appt.id);
  const payload = stripUndefined({
    id: docId,
    ownerUid: uid,
    staffEmails: getShopStaffEmails(barbers),
    serviceId: appt.serviceId.slice(0, 128),
    serviceName: appt.serviceName.slice(0, 140),
    barberId: appt.barberId.slice(0, 128),
    barberName: appt.barberName.slice(0, 120),
    date: appt.date.slice(0, 20),
    dateFormatted: appt.dateFormatted.slice(0, 40),
    time: appt.time.slice(0, 20),
    price: Number(appt.price || 0),
    durationMinutes: Math.max(1, Number(appt.durationMinutes || 30)),
    status: appt.status,
    paymentMethod: appt.paymentMethod,
    paymentType: appt.paymentType,
    pixAmount: appt.pixAmount,
    pixStatus: appt.pixStatus,
    paymentStatus: appt.paymentStatus,
    clientName: appt.clientName.slice(0, 120),
    clientPhone: appt.clientPhone.slice(0, 40),
    clientNotes: appt.clientNotes?.slice(0, 500),
    vipPlanId: appt.vipPlanId?.slice(0, 40),
    vipPlanName: appt.vipPlanName?.slice(0, 80),
    coveredByVipPlan: appt.coveredByVipPlan,
    clientRating: appt.clientRating,
    clientReview: appt.clientReview?.slice(0, 500),
    reviewedAt: appt.reviewedAt?.slice(0, 60),
    resultPhotos: appt.resultPhotos?.slice(0, 6),
    createdAt: (appt.createdAt || new Date().toISOString()).slice(0, 60),
    serverCreatedAt: serverTimestamp(),
    serverUpdatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'appointments', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `appointments/${docId}`);
  }
}

export async function updateAppointmentFieldsInCloud(
  appointmentId: string,
  fields: Record<string, unknown>
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const docId = sanitizeFirestoreId(appointmentId);
  try {
    await updateDoc(doc(db, 'appointments', docId), {
      ...stripUndefined(fields),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${docId}`);
  }
}

export async function createNotificationInCloud(
  notif: BarberNotification,
  barbers: Barber[]
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) return;
  const docId = sanitizeFirestoreId(notif.id);
  try {
    await setDoc(doc(db, 'notifications', docId), {
      id: docId,
      ownerUid: uid,
      staffEmails: getShopStaffEmails(barbers),
      barberId: notif.barberId.slice(0, 128),
      appointmentId: sanitizeFirestoreId(notif.appointmentId),
      clientName: notif.clientName.slice(0, 120),
      clientPhone: notif.clientPhone.slice(0, 40),
      serviceName: notif.serviceName.slice(0, 140),
      date: notif.date.slice(0, 20),
      dateFormatted: notif.dateFormatted.slice(0, 40),
      time: notif.time.slice(0, 20),
      price: Number(notif.price || 0),
      read: Boolean(notif.read),
      createdAt: (notif.createdAt || new Date().toISOString()).slice(0, 60),
      serverCreatedAt: serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${docId}`);
  }
}

export async function markNotificationReadInCloud(notificationId: string): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const docId = sanitizeFirestoreId(notificationId);
  try {
    await updateDoc(doc(db, 'notifications', docId), {
      read: true,
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${docId}`);
  }
}

export async function createVipSubscriberInCloud(
  sub: VipSubscriber,
  barbers: Barber[],
  ownerUidOverride?: string
): Promise<void> {
  const uid = ownerUidOverride || auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) return;
  const docId = sanitizeFirestoreId(sub.id);
  try {
    await setDoc(
      doc(db, 'vip_subscribers', docId),
      stripUndefined({
        id: docId,
        ownerUid: sanitizeFirestoreId(uid),
        staffEmails: getShopStaffEmails(barbers),
        clientName: sub.clientName.slice(0, 120),
        clientPhone: sub.clientPhone.slice(0, 40),
        planId: sub.planId.slice(0, 40),
        status: sub.status,
        startedAt: sub.startedAt.slice(0, 40),
        validUntil: sub.validUntil?.slice(0, 40),
        notes: sub.notes?.slice(0, 400),
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `vip_subscribers/${docId}`);
  }
}

export async function updateVipSubscriberInCloud(
  subscriberId: string,
  fields: Record<string, unknown>
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const docId = sanitizeFirestoreId(subscriberId);
  try {
    await updateDoc(doc(db, 'vip_subscribers', docId), {
      ...stripUndefined(fields),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vip_subscribers/${docId}`);
  }
}

export async function upsertBlockedClientInCloud(
  blocked: BlockedClient,
  barbers: Barber[]
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const docId = sanitizeFirestoreId(blocked.id);
  try {
    await setDoc(
      doc(db, 'blocked_clients', docId),
      stripUndefined({
        id: docId,
        staffEmails: getShopStaffEmails(barbers),
        name: blocked.name.slice(0, 120),
        phone: blocked.phone.slice(0, 40),
        email: blocked.email?.slice(0, 180),
        reason: blocked.reason,
        reasonDetails: blocked.reasonDetails?.slice(0, 400),
        blockedBy: blocked.blockedBy.slice(0, 120),
        blockedAt: blocked.blockedAt.slice(0, 40),
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `blocked_clients/${docId}`);
  }
}

export async function removeBlockedClientInCloud(blockId: string): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const docId = sanitizeFirestoreId(blockId);
  try {
    await deleteDoc(doc(db, 'blocked_clients', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blocked_clients/${docId}`);
  }
}

export async function createClientPhotoInCloud(params: {
  id: string;
  ownerUid: string;
  clientName: string;
  clientPhone: string;
  barberName: string;
  title: string;
  imageUrl: string;
  barbers: Barber[];
}): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const docId = sanitizeFirestoreId(params.id);
  try {
    await setDoc(doc(db, 'client_photos', docId), {
      id: docId,
      ownerUid: sanitizeFirestoreId(params.ownerUid || auth.currentUser.uid),
      staffEmails: getShopStaffEmails(params.barbers),
      clientName: params.clientName.slice(0, 120),
      clientPhone: params.clientPhone.slice(0, 40),
      barberName: params.barberName.slice(0, 120),
      title: params.title.slice(0, 160),
      imageUrl: params.imageUrl.slice(0, 300000),
      createdAt: new Date().toISOString().slice(0, 60),
      serverCreatedAt: serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `client_photos/${docId}`);
  }
}

function mapDocToClientUser(data: Record<string, unknown>, id: string): ClientUser {
  return {
    id,
    name: String(data.name || 'Cliente'),
    email: String(data.email || ''),
    phone: String(data.phone || ''),
    memberCode: String(data.memberCode || 'IMP-0000'),
    tier: (data.tier as ClientUser['tier']) || 'Cliente Cadastrado',
    points: Number(data.points || 0),
    joinedDate: String(data.joinedDate || ''),
  };
}

function mapDocToAppointment(data: Record<string, unknown>, id: string): Appointment {
  return {
    id,
    serviceId: String(data.serviceId || ''),
    serviceName: String(data.serviceName || ''),
    barberId: String(data.barberId || ''),
    barberName: String(data.barberName || ''),
    date: String(data.date || ''),
    dateFormatted: String(data.dateFormatted || ''),
    time: String(data.time || ''),
    price: Number(data.price || 0),
    durationMinutes: Number(data.durationMinutes || 30),
    status: (data.status as Appointment['status']) || 'confirmed',
    paymentMethod: data.paymentMethod as Appointment['paymentMethod'],
    paymentType: data.paymentType as Appointment['paymentType'],
    pixAmount: typeof data.pixAmount === 'number' ? data.pixAmount : undefined,
    pixStatus: data.pixStatus as Appointment['pixStatus'],
    paymentStatus: data.paymentStatus as Appointment['paymentStatus'],
    clientName: String(data.clientName || ''),
    clientPhone: String(data.clientPhone || ''),
    clientNotes: typeof data.clientNotes === 'string' ? data.clientNotes : undefined,
    vipPlanId: typeof data.vipPlanId === 'string' ? data.vipPlanId : undefined,
    vipPlanName: typeof data.vipPlanName === 'string' ? data.vipPlanName : undefined,
    coveredByVipPlan: typeof data.coveredByVipPlan === 'boolean' ? data.coveredByVipPlan : undefined,
    clientRating: typeof data.clientRating === 'number' ? data.clientRating : undefined,
    clientReview: typeof data.clientReview === 'string' ? data.clientReview : undefined,
    reviewedAt: typeof data.reviewedAt === 'string' ? data.reviewedAt : undefined,
    resultPhotos: Array.isArray(data.resultPhotos) ? (data.resultPhotos as string[]) : undefined,
    createdAt:
      typeof data.createdAt === 'string'
        ? data.createdAt
        : data.serverCreatedAt instanceof Timestamp
        ? data.serverCreatedAt.toDate().toISOString()
        : new Date().toISOString(),
  };
}

export function subscribeAuthenticatedUserData(params: {
  uid: string;
  email: string;
  isStaffOrAdmin: boolean;
  onClients: (clients: ClientUser[]) => void;
  onOwnClientProfile: (client: ClientUser | null) => void;
  onAppointments: (appts: Appointment[]) => void;
  onVipSubscribers: (subs: VipSubscriber[]) => void;
  onBlockedClients: (blocked: BlockedClient[]) => void;
  onNotifications: (notifs: BarberNotification[]) => void;
  onClientPhotos: (items: GalleryItem[]) => void;
}): Unsubscribe {
  const normalizedEmail = params.email.trim().toLowerCase();
  const isAdmin = isBootstrappedAdminEmail(normalizedEmail);
  const unsubs: Unsubscribe[] = [];

  if (isAdmin || params.isStaffOrAdmin) {
    // Staff / Admin sees authorized shop records
    const clientsQ = isAdmin
      ? query(collection(db, 'clients'))
      : query(collection(db, 'clients'), where('staffEmails', 'array-contains', normalizedEmail));
    unsubs.push(
      onSnapshot(
        clientsQ,
        (snap) => {
          params.onClients(snap.docs.map((d) => mapDocToClientUser(d.data(), d.id)));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'clients')
      )
    );

    const apptsQ = isAdmin
      ? query(collection(db, 'appointments'))
      : query(collection(db, 'appointments'), where('staffEmails', 'array-contains', normalizedEmail));
    unsubs.push(
      onSnapshot(
        apptsQ,
        (snap) => {
          const list = snap.docs.map((d) => mapDocToAppointment(d.data(), d.id));
          list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          params.onAppointments(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'appointments')
      )
    );

    const vipQ = isAdmin
      ? query(collection(db, 'vip_subscribers'))
      : query(collection(db, 'vip_subscribers'), where('staffEmails', 'array-contains', normalizedEmail));
    unsubs.push(
      onSnapshot(
        vipQ,
        (snap) => {
          params.onVipSubscribers(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                clientName: String(data.clientName || ''),
                clientPhone: String(data.clientPhone || ''),
                planId: String(data.planId || 'bronze'),
                status: (data.status as VipSubscriber['status']) || 'active',
                startedAt: String(data.startedAt || ''),
                validUntil: typeof data.validUntil === 'string' ? data.validUntil : undefined,
                notes: typeof data.notes === 'string' ? data.notes : undefined,
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'vip_subscribers')
      )
    );

    const blockedQ = isAdmin
      ? query(collection(db, 'blocked_clients'))
      : query(collection(db, 'blocked_clients'), where('staffEmails', 'array-contains', normalizedEmail));
    unsubs.push(
      onSnapshot(
        blockedQ,
        (snap) => {
          params.onBlockedClients(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                name: String(data.name || ''),
                phone: String(data.phone || ''),
                email: typeof data.email === 'string' ? data.email : undefined,
                reason: (data.reason as BlockedClient['reason']) || 'outro',
                reasonDetails: typeof data.reasonDetails === 'string' ? data.reasonDetails : undefined,
                blockedBy: String(data.blockedBy || ''),
                blockedAt: String(data.blockedAt || ''),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'blocked_clients')
      )
    );

    const notifQ = isAdmin
      ? query(collection(db, 'notifications'))
      : query(collection(db, 'notifications'), where('staffEmails', 'array-contains', normalizedEmail));
    unsubs.push(
      onSnapshot(
        notifQ,
        (snap) => {
          const list: BarberNotification[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              barberId: String(data.barberId || ''),
              appointmentId: String(data.appointmentId || ''),
              clientName: String(data.clientName || ''),
              clientPhone: String(data.clientPhone || ''),
              serviceName: String(data.serviceName || ''),
              date: String(data.date || ''),
              dateFormatted: String(data.dateFormatted || ''),
              time: String(data.time || ''),
              price: Number(data.price || 0),
              read: Boolean(data.read),
              createdAt: String(data.createdAt || new Date().toISOString()),
            };
          });
          list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          params.onNotifications(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
      )
    );

    const photosQ = isAdmin
      ? query(collection(db, 'client_photos'))
      : query(collection(db, 'client_photos'), where('staffEmails', 'array-contains', normalizedEmail));
    unsubs.push(
      onSnapshot(
        photosQ,
        (snap) => {
          params.onClientPhotos(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                title: String(data.title || 'Corte no Perfil'),
                category: 'fade',
                barberName: String(data.barberName || 'Barbeiro'),
                technique: 'Atendimento em Salão',
                description: `Foto enviada para ${String(data.clientName || 'Cliente')}`,
                imageUrl: String(data.imageUrl || ''),
                likesCount: 0,
                tags: ['Perfil do Cliente'],
                clientName: String(data.clientName || ''),
                clientPhone: String(data.clientPhone || ''),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'client_photos')
      )
    );
  } else {
    // Client mode: strict ownerUid scoped queries matching security rules
    unsubs.push(
      onSnapshot(
        doc(db, 'clients', params.uid),
        (snap) => {
          params.onOwnClientProfile(snap.exists() ? mapDocToClientUser(snap.data(), snap.id) : null);
        },
        (error) => handleFirestoreError(error, OperationType.GET, `clients/${params.uid}`)
      )
    );

    const apptsQ = query(collection(db, 'appointments'), where('ownerUid', '==', params.uid));
    unsubs.push(
      onSnapshot(
        apptsQ,
        (snap) => {
          const list = snap.docs.map((d) => mapDocToAppointment(d.data(), d.id));
          list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          params.onAppointments(list);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'appointments')
      )
    );

    const vipQ = query(collection(db, 'vip_subscribers'), where('ownerUid', '==', params.uid));
    unsubs.push(
      onSnapshot(
        vipQ,
        (snap) => {
          params.onVipSubscribers(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                clientName: String(data.clientName || ''),
                clientPhone: String(data.clientPhone || ''),
                planId: String(data.planId || 'bronze'),
                status: (data.status as VipSubscriber['status']) || 'active',
                startedAt: String(data.startedAt || ''),
                validUntil: typeof data.validUntil === 'string' ? data.validUntil : undefined,
                notes: typeof data.notes === 'string' ? data.notes : undefined,
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'vip_subscribers')
      )
    );

    const photosQ = query(collection(db, 'client_photos'), where('ownerUid', '==', params.uid));
    unsubs.push(
      onSnapshot(
        photosQ,
        (snap) => {
          params.onClientPhotos(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                title: String(data.title || 'Corte no Perfil'),
                category: 'fade',
                barberName: String(data.barberName || 'Barbeiro'),
                technique: 'Atendimento em Salão',
                description: `Foto enviada para ${String(data.clientName || 'Cliente')}`,
                imageUrl: String(data.imageUrl || ''),
                likesCount: 0,
                tags: ['Perfil do Cliente'],
                clientName: String(data.clientName || ''),
                clientPhone: String(data.clientPhone || ''),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'client_photos')
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}
