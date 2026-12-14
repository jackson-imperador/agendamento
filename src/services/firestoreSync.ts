import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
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

export interface CloudSaveResult {
  ok: boolean;
  error?: string;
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
  const hasDedicated = {
    services: false,
    gallery: false,
    courses: false,
    pix: false,
  };

  const unsubCatalog = onSnapshot(
    doc(db, 'public_storefront', 'catalog'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const parsed: PublicCatalogPayload = {};
      try {
        if (typeof data.atelierConfigJson === 'string') {
          const cfg = JSON.parse(data.atelierConfigJson);
          if (cfg && typeof cfg === 'object' && Object.keys(cfg).length > 0) {
            parsed.atelierConfig = cfg;
          }
        }
        if (!hasDedicated.services && typeof data.servicesJson === 'string') {
          const svcs = JSON.parse(data.servicesJson);
          if (Array.isArray(svcs) && svcs.length > 0) parsed.services = svcs;
        }
        if (typeof data.barbersPublicJson === 'string') {
          const barbersList = JSON.parse(data.barbersPublicJson);
          if (Array.isArray(barbersList) && barbersList.length > 0) parsed.barbersPublic = barbersList;
        }
        if (!hasDedicated.courses && typeof data.coursesJson === 'string') {
          parsed.courses = JSON.parse(data.coursesJson);
        }
        if (!hasDedicated.gallery && typeof data.galleryItemsJson === 'string') {
          parsed.galleryItems = JSON.parse(data.galleryItemsJson);
        }
        if (typeof data.vipConfigJson === 'string') parsed.vipConfig = JSON.parse(data.vipConfigJson);
        if (!hasDedicated.pix && typeof data.pixConfigJson === 'string') {
          const pix = JSON.parse(data.pixConfigJson);
          if (pix && typeof pix === 'object' && Object.keys(pix).length > 0) {
            parsed.pixConfig = pix;
          }
        }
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

  const unsubServices = onSnapshot(
    doc(db, 'public_storefront', 'services'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (typeof data.servicesJson === 'string') {
        try {
          const svcs = JSON.parse(data.servicesJson);
          if (Array.isArray(svcs)) {
            hasDedicated.services = true;
            callbacks.onCatalog({ services: svcs });
          }
        } catch (e) {
          console.warn('Error parsing public services JSON:', e);
        }
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'public_storefront/services');
    }
  );

  const unsubGallery = onSnapshot(
    doc(db, 'public_storefront', 'gallery'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (typeof data.galleryItemsJson === 'string') {
        try {
          const gallery = JSON.parse(data.galleryItemsJson);
          if (Array.isArray(gallery)) {
            hasDedicated.gallery = true;
            callbacks.onCatalog({ galleryItems: gallery });
          }
        } catch (e) {
          console.warn('Error parsing public gallery JSON:', e);
        }
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'public_storefront/gallery');
    }
  );

  const unsubCourses = onSnapshot(
    doc(db, 'public_storefront', 'courses'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (typeof data.coursesJson === 'string') {
        try {
          const courses = JSON.parse(data.coursesJson);
          if (Array.isArray(courses)) {
            hasDedicated.courses = true;
            callbacks.onCatalog({ courses });
          }
        } catch (e) {
          console.warn('Error parsing public courses JSON:', e);
        }
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'public_storefront/courses');
    }
  );

  const unsubPix = onSnapshot(
    doc(db, 'public_storefront', 'pix'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (typeof data.pixConfigJson === 'string') {
        try {
          const pixConfig = JSON.parse(data.pixConfigJson);
          if (pixConfig && typeof pixConfig === 'object') {
            hasDedicated.pix = true;
            callbacks.onCatalog({ pixConfig });
          }
        } catch (e) {
          console.warn('Error parsing public pix JSON:', e);
        }
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'public_storefront/pix');
    }
  );

  const unsubSchedule = onSnapshot(
    doc(db, 'public_storefront', 'schedule'),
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
    unsubServices();
    unsubGallery();
    unsubCourses();
    unsubPix();
    unsubSchedule();
  };
}

export async function savePublicServicesToCloud(services: Service[]): Promise<CloudSaveResult> {
  if (!auth.currentUser || !isBootstrappedAdminEmail(auth.currentUser.email)) {
    return { ok: false, error: 'Conecte sua conta Google de proprietário para salvar serviços na nuvem.' };
  }

  const serialized = JSON.stringify(services);
  if (serialized.length > 910000) {
    return {
      ok: false,
      error: 'As fotos dos serviços ultrapassaram o limite máximo na nuvem. Reduza ou substitua as imagens maiores.',
    };
  }

  try {
    await setDoc(
      doc(db, 'public_storefront', 'services'),
      {
        docType: 'services',
        servicesJson: serialized,
        serverUpdatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Erro ao salvar serviços na nuvem:', error);
    return { ok: false, error: message };
  }
}

export async function savePublicGalleryToCloud(galleryItems: GalleryItem[]): Promise<CloudSaveResult> {
  if (!auth.currentUser || !isBootstrappedAdminEmail(auth.currentUser.email)) {
    return { ok: false, error: 'Conecte sua conta Google de proprietário para salvar a galeria na nuvem.' };
  }

  const serialized = JSON.stringify(galleryItems);
  if (serialized.length > 910000) {
    return {
      ok: false,
      error: 'A galeria atingiu o limite máximo de tamanho. Remova fotos antigas para adicionar novas.',
    };
  }

  try {
    await setDoc(
      doc(db, 'public_storefront', 'gallery'),
      {
        docType: 'gallery',
        galleryItemsJson: serialized,
        serverUpdatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Erro ao salvar galeria na nuvem:', error);
    return { ok: false, error: message };
  }
}

export async function savePublicCoursesToCloud(courses: Course[]): Promise<CloudSaveResult> {
  if (!auth.currentUser || !isBootstrappedAdminEmail(auth.currentUser.email)) {
    return { ok: false, error: 'Conecte sua conta Google de proprietário para salvar cursos na nuvem.' };
  }

  const serialized = JSON.stringify(courses);
  if (serialized.length > 910000) {
    return {
      ok: false,
      error: 'Os cursos com fotos ultrapassaram o limite máximo na nuvem.',
    };
  }

  try {
    await setDoc(
      doc(db, 'public_storefront', 'courses'),
      {
        docType: 'courses',
        coursesJson: serialized,
        serverUpdatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Erro ao salvar cursos na nuvem:', error);
    return { ok: false, error: message };
  }
}

export async function savePublicPixToCloud(pixConfig: PixConfig): Promise<CloudSaveResult> {
  if (!auth.currentUser || !isBootstrappedAdminEmail(auth.currentUser.email)) {
    return { ok: false, error: 'Conecte sua conta Google de proprietário para salvar o Pix na nuvem.' };
  }

  const serialized = JSON.stringify(pixConfig);
  if (serialized.length > 490000) {
    return {
      ok: false,
      error: 'A imagem do QR Code Pix está muito pesada. Escolha uma imagem menor.',
    };
  }

  try {
    await setDoc(
      doc(db, 'public_storefront', 'pix'),
      {
        docType: 'pix',
        pixConfigJson: serialized,
        serverUpdatedAt: serverTimestamp(),
      },
      { merge: false }
    );
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Erro ao salvar Pix na nuvem:', error);
    return { ok: false, error: message };
  }
}

export async function savePublicCatalogToCloud(params: {
  atelierConfig: AtelierConfig;
  services?: Service[];
  barbers: Barber[];
  courses?: Course[];
  galleryItems?: GalleryItem[];
  vipConfig: VipClubConfig;
  pixConfig?: PixConfig;
  rewards: Reward[];
  specialties: SpecialtyCategory[];
}): Promise<CloudSaveResult> {
  if (!auth.currentUser || !isBootstrappedAdminEmail(auth.currentUser.email)) {
    return { ok: false, error: 'Conecte sua conta Google de proprietário para salvar alterações na nuvem.' };
  }

  const publicBarbers = params.barbers.map(
    ({ pin: _pin, email: _email, ...rest }) => rest
  );

  const payload = {
    docType: 'catalog',
    atelierConfigJson: safeTruncatedJson(params.atelierConfig, 245000, '{}'),
    barbersPublicJson: safeTruncatedJson(publicBarbers, 395000, '[]'),
    vipConfigJson: safeTruncatedJson(params.vipConfig, 48000, '{}'),
    rewardsJson: safeTruncatedJson(params.rewards, 48000, '[]'),
    specialtiesJson: safeTruncatedJson(params.specialties, 19000, '[]'),
    serverUpdatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'public_storefront', 'catalog'), payload, { merge: false });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Erro ao salvar catálogo na nuvem:', error);
    return { ok: false, error: message };
  }
}

export async function savePublicScheduleToCloud(params: {
  baseTimeSlots: string[];
  blockedSlots: BlockedSlot[];
  bookedSlotKeys: string[];
}): Promise<CloudSaveResult> {
  if (!auth.currentUser || !isBootstrappedAdminEmail(auth.currentUser.email)) {
    return { ok: false, error: 'Conecte sua conta Google de proprietário para salvar a agenda na nuvem.' };
  }

  const payload = {
    docType: 'schedule',
    baseTimeSlots: params.baseTimeSlots.slice(0, 60),
    blockedSlotsJson: safeTruncatedJson(params.blockedSlots, 195000, '[]'),
    bookedSlotKeys: params.bookedSlotKeys.slice(0, 1000),
    serverUpdatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'public_storefront', 'schedule'), payload, { merge: false });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Erro ao salvar agenda na nuvem:', error);
    return { ok: false, error: message };
  }
}

export async function updateBookedSlotInCloud(
  slotKey: string,
  action: 'add' | 'remove'
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified || !slotKey) return;
  const scheduleRef = doc(db, 'public_storefront', 'schedule');
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(scheduleRef);
      if (!snap.exists()) {
        if (action === 'add') {
          tx.set(scheduleRef, {
            docType: 'schedule',
            bookedSlotKeys: [slotKey],
            serverUpdatedAt: serverTimestamp(),
          });
        }
        return;
      }

      const existingKeys: string[] = Array.isArray(snap.data().bookedSlotKeys)
        ? snap.data().bookedSlotKeys.filter((k: unknown): k is string => typeof k === 'string')
        : [];

      let nextKeys: string[];
      if (action === 'add') {
        if (existingKeys.includes(slotKey)) return;
        nextKeys = [...existingKeys, slotKey].slice(-1000);
      } else {
        if (!existingKeys.includes(slotKey)) return;
        nextKeys = existingKeys.filter((k) => k !== slotKey);
      }

      tx.update(scheduleRef, {
        bookedSlotKeys: nextKeys,
        serverUpdatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'public_storefront/schedule');
  }
}

/**
 * Looks up a Google-authenticated user's cloud profile across:
 * 1) clients/{uid}
 * 2) clients where ownerUid == uid
 * 3) appointments where ownerUid == uid (recovers saved phone & name from earlier bookings)
 */
export async function findClientCloudProfile(
  uid: string,
  email?: string | null,
  fallbackName?: string | null
): Promise<ClientUser | null> {
  if (!uid) return null;
  const normalizedEmail = (email || '').trim().toLowerCase();

  try {
    // 1. Direct UID document
    const directSnap = await getDoc(doc(db, 'clients', uid));
    if (directSnap.exists()) {
      const mapped = mapDocToClientUser(directSnap.data(), directSnap.id);
      if (mapped.phone.replace(/\D/g, '').length >= 8) {
        return mapped;
      }
    }

    // 2. Any client profile belonging to this ownerUid
    const byOwnerSnap = await getDocs(
      query(collection(db, 'clients'), where('ownerUid', '==', uid))
    );
    for (const d of byOwnerSnap.docs) {
      const mapped = mapDocToClientUser(d.data(), uid);
      if (mapped.phone.replace(/\D/g, '').length >= 8) {
        return mapped;
      }
    }

    // 3. If admin/bootstrapped owner, also check by email in clients collection
    if (normalizedEmail && isBootstrappedAdminEmail(normalizedEmail)) {
      const allClientsSnap = await getDocs(query(collection(db, 'clients'), where('email', '==', normalizedEmail)));
      for (const d of allClientsSnap.docs) {
        const mapped = mapDocToClientUser(d.data(), uid);
        if (mapped.phone.replace(/\D/g, '').length >= 8) {
          return mapped;
        }
      }
    }

    // 4. Fallback: recover phone & name from any previous appointment owned by uid
    const apptSnap = await getDocs(
      query(collection(db, 'appointments'), where('ownerUid', '==', uid))
    );
    for (const d of apptSnap.docs) {
      const data = d.data();
      const phone = String(data.clientPhone || '');
      const name = String(data.clientName || fallbackName || '');
      if (phone.replace(/\D/g, '').length >= 8 && name.trim().length >= 2) {
        return {
          id: uid,
          name: name.trim(),
          email: normalizedEmail,
          phone,
          memberCode: `IMP-${Math.floor(1000 + Math.random() * 9000)}`,
          tier: 'Cliente Cadastrado',
          points: 0,
          joinedDate: new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date()),
        };
      }
    }
  } catch (err) {
    console.warn('Aviso ao buscar perfil na nuvem:', err);
  }

  return null;
}

export async function upsertClientProfileInCloud(
  user: ClientUser,
  barbers: Barber[]
): Promise<CloudSaveResult> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) {
    return { ok: false, error: 'Sessão Google não verificada para salvar perfil na nuvem.' };
  }

  // Always anchor the authenticated user's profile at clients/{uid} so any device finds it cleanly
  const targetId = uid;
  const clientRef = doc(db, 'clients', targetId);
  const staffEmails = getShopStaffEmails(barbers);
  const cleanName = (user.name || auth.currentUser.displayName || 'Cliente').trim().slice(0, 120);
  const safeName = cleanName.length >= 2 ? cleanName : 'Cliente';
  const cleanPhone = (user.phone || '').trim().slice(0, 40);
  const cleanEmail = (user.email || auth.currentUser.email || '').trim().toLowerCase().slice(0, 180);

  try {
    const existingSnap = await getDoc(clientRef);
    if (!existingSnap.exists()) {
      await setDoc(clientRef, {
        id: targetId,
        ownerUid: targetId,
        name: safeName,
        email: cleanEmail,
        phone: cleanPhone,
        memberCode: (user.memberCode || `IMP-${Math.floor(1000 + Math.random() * 9000)}`).slice(0, 32),
        tier: isBootstrappedAdminEmail(auth.currentUser.email) ? user.tier : 'Cliente Cadastrado',
        points: isBootstrappedAdminEmail(auth.currentUser.email) ? Math.max(0, Math.round(user.points || 0)) : 0,
        joinedDate: (user.joinedDate || new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date())).slice(0, 40),
        staffEmails,
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(clientRef, {
        name: (safeName || existingSnap.data().name || 'Cliente').trim().slice(0, 120),
        phone: (cleanPhone || existingSnap.data().phone || '').trim().slice(0, 40),
        email: (cleanEmail || existingSnap.data().email || '').trim().slice(0, 180),
        serverUpdatedAt: serverTimestamp(),
      });
    }
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Erro ao salvar perfil do cliente na nuvem:', error);
    return { ok: false, error: message };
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
    clientPaymentChoice: appt.clientPaymentChoice,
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
    baseServicePrice:
      typeof appt.baseServicePrice === 'number' ? Number(appt.baseServicePrice) : undefined,
    specialDateFee:
      typeof appt.specialDateFee === 'number' ? Number(appt.specialDateFee) : undefined,
    specialDateFeeLabel: appt.specialDateFeeLabel?.slice(0, 120),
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

export async function resolveClientCloudIdentity(params: {
  phone?: string;
  name?: string;
  email?: string;
  registeredClients?: ClientUser[];
}): Promise<{ ownerUid?: string; email?: string }> {
  const cleanPhone = (params.phone || '').replace(/\D/g, '');
  const phoneSuffix = cleanPhone.length >= 8 ? cleanPhone.slice(-8) : '';
  const cleanName = (params.name || '').trim().toLowerCase();
  const cleanEmail = (params.email || '').trim().toLowerCase();

  const matchesPhone = (candidatePhone?: string) => {
    const d = (candidatePhone || '').replace(/\D/g, '');
    if (!cleanPhone || !d) return false;
    if (d === cleanPhone) return true;
    return phoneSuffix.length >= 8 && d.length >= 8 && d.slice(-8) === phoneSuffix;
  };

  const isRealFirebaseUid = (id?: string) =>
    Boolean(id && !id.startsWith('usr-') && !id.startsWith('client-') && !id.startsWith('cust-'));

  // 1. Check already loaded registeredClients prioritizing real Firebase UIDs
  const list = params.registeredClients || [];
  const realMatch = list.find(
    (c) =>
      isRealFirebaseUid(c.id) &&
      ((cleanEmail && c.email && c.email.trim().toLowerCase() === cleanEmail) ||
        matchesPhone(c.phone) ||
        (!phoneSuffix && cleanName && c.name.trim().toLowerCase() === cleanName))
  );
  if (realMatch) {
    return {
      ownerUid: realMatch.id,
      email: (realMatch.email || cleanEmail || '').trim().toLowerCase() || undefined,
    };
  }

  // 2. If bootstrapped admin, check Firestore clients & appointments
  if (auth.currentUser?.emailVerified && isBootstrappedAdminEmail(auth.currentUser.email)) {
    try {
      const clientsSnap = await getDocs(collection(db, 'clients'));
      for (const d of clientsSnap.docs) {
        const data = d.data();
        const docEmail = String(data.email || '').trim().toLowerCase();
        const docPhone = String(data.phone || '');
        const docName = String(data.name || '').trim().toLowerCase();
        const docOwnerUid = String(data.ownerUid || d.id);
        if (
          (cleanEmail && docEmail === cleanEmail) ||
          matchesPhone(docPhone) ||
          (!phoneSuffix && cleanName && docName === cleanName)
        ) {
          return {
            ownerUid: isRealFirebaseUid(docOwnerUid) ? docOwnerUid : d.id,
            email: docEmail || cleanEmail || undefined,
          };
        }
      }

      const apptsSnap = await getDocs(collection(db, 'appointments'));
      for (const d of apptsSnap.docs) {
        const data = d.data();
        const docPhone = String(data.clientPhone || '');
        const docName = String(data.clientName || '').trim().toLowerCase();
        const docOwnerUid = String(data.ownerUid || '');
        if (
          isRealFirebaseUid(docOwnerUid) &&
          (matchesPhone(docPhone) || (!phoneSuffix && cleanName && docName === cleanName))
        ) {
          return {
            ownerUid: docOwnerUid,
            email: cleanEmail || undefined,
          };
        }
      }
    } catch (err) {
      console.warn('Aviso ao localizar UID do cliente na nuvem:', err);
    }
  }

  return { email: cleanEmail || undefined };
}

export async function updateClientTierInCloud(
  clientId: string,
  tier: ClientUser['tier']
): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  if (!clientId || clientId.startsWith('usr-') || clientId.startsWith('client-')) return;
  const targetId = sanitizeFirestoreId(clientId);
  try {
    const ref = doc(db, 'clients', targetId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      tier,
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Aviso ao atualizar tier do cliente na nuvem:', error);
  }
}

export async function createVipSubscriberInCloud(
  sub: VipSubscriber,
  barbers: Barber[],
  ownerUidOverride?: string
): Promise<CloudSaveResult> {
  const uid = ownerUidOverride || auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) {
    return { ok: false, error: 'Sessão não verificada.' };
  }
  const docId = sanitizeFirestoreId(sub.id);
  const cleanEmail = (sub.clientEmail || '').trim().toLowerCase().slice(0, 180);
  try {
    await setDoc(
      doc(db, 'vip_subscribers', docId),
      stripUndefined({
        id: docId,
        ownerUid: sanitizeFirestoreId(uid),
        staffEmails: getShopStaffEmails(barbers),
        clientName: sub.clientName.slice(0, 120),
        clientPhone: sub.clientPhone.slice(0, 40),
        clientEmail: cleanEmail || undefined,
        planId: sub.planId.slice(0, 40),
        status: sub.status,
        startedAt: sub.startedAt.slice(0, 40),
        validUntil: sub.validUntil?.slice(0, 40),
        paymentMethod: sub.paymentMethod?.slice(0, 40),
        notes: sub.notes?.slice(0, 400),
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      })
    );
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`Erro ao salvar VIP (${docId}) na nuvem:`, error);
    return { ok: false, error: message };
  }
}

export async function updateVipSubscriberInCloud(
  subscriberId: string,
  fields: Record<string, unknown>
): Promise<CloudSaveResult> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return { ok: false, error: 'Sessão não verificada.' };
  }
  const docId = sanitizeFirestoreId(subscriberId);
  try {
    await updateDoc(doc(db, 'vip_subscribers', docId), {
      ...stripUndefined(fields),
      serverUpdatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`Erro ao atualizar VIP (${docId}) na nuvem:`, error);
    return { ok: false, error: message };
  }
}

export async function deleteVipSubscriberInCloud(
  subscriberId: string
): Promise<CloudSaveResult> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return { ok: false, error: 'Sessão não verificada.' };
  }
  const docId = sanitizeFirestoreId(subscriberId);
  try {
    await deleteDoc(doc(db, 'vip_subscribers', docId));
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`Erro ao remover VIP (${docId}) na nuvem:`, error);
    return { ok: false, error: message };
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
    clientPaymentChoice:
      data.clientPaymentChoice === 'paid_with_receipt' || data.clientPaymentChoice === 'not_paid'
        ? data.clientPaymentChoice
        : undefined,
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
    baseServicePrice:
      typeof data.baseServicePrice === 'number' ? data.baseServicePrice : undefined,
    specialDateFee: typeof data.specialDateFee === 'number' ? data.specialDateFee : undefined,
    specialDateFeeLabel:
      typeof data.specialDateFeeLabel === 'string' ? data.specialDateFeeLabel : undefined,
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

  // Always hydrate own client profile so returning Google users (including owner/barbers) never lose phone/name on a new device
  unsubs.push(
    onSnapshot(
      doc(db, 'clients', params.uid),
      (snap) => {
        if (snap.exists()) {
          const mapped = mapDocToClientUser(snap.data(), snap.id);
          if (mapped.phone.replace(/\D/g, '').length >= 8) {
            params.onOwnClientProfile(mapped);
            return;
          }
        }
        params.onOwnClientProfile(null);
      },
      (error) => handleFirestoreError(error, OperationType.GET, `clients/${params.uid}`)
    )
  );

  if (isAdmin || params.isStaffOrAdmin) {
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
                clientEmail: typeof data.clientEmail === 'string' ? data.clientEmail : undefined,
                planId: String(data.planId || 'bronze'),
                status: (data.status as VipSubscriber['status']) || 'active',
                startedAt: String(data.startedAt || ''),
                validUntil: typeof data.validUntil === 'string' ? data.validUntil : undefined,
                paymentMethod: typeof data.paymentMethod === 'string' ? data.paymentMethod : undefined,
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

    let vipByOwner: VipSubscriber[] = [];
    let vipByEmail: VipSubscriber[] = [];
    const emitMergedClientVips = () => {
      const mergedMap = new Map<string, VipSubscriber>();
      for (const s of [...vipByOwner, ...vipByEmail]) {
        mergedMap.set(s.id, s);
      }
      params.onVipSubscribers(Array.from(mergedMap.values()));
    };
    const mapVipDoc = (d: { id: string; data: () => Record<string, unknown> }): VipSubscriber => {
      const data = d.data();
      return {
        id: d.id,
        clientName: String(data.clientName || ''),
        clientPhone: String(data.clientPhone || ''),
        clientEmail: typeof data.clientEmail === 'string' ? data.clientEmail : undefined,
        planId: String(data.planId || 'bronze'),
        status: (data.status as VipSubscriber['status']) || 'active',
        startedAt: String(data.startedAt || ''),
        validUntil: typeof data.validUntil === 'string' ? data.validUntil : undefined,
        paymentMethod: typeof data.paymentMethod === 'string' ? data.paymentMethod : undefined,
        notes: typeof data.notes === 'string' ? data.notes : undefined,
      };
    };

    const vipQ = query(collection(db, 'vip_subscribers'), where('ownerUid', '==', params.uid));
    unsubs.push(
      onSnapshot(
        vipQ,
        (snap) => {
          vipByOwner = snap.docs.map((d) => mapVipDoc(d));
          emitMergedClientVips();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'vip_subscribers')
      )
    );

    if (normalizedEmail) {
      const vipEmailQ = query(
        collection(db, 'vip_subscribers'),
        where('clientEmail', '==', normalizedEmail)
      );
      unsubs.push(
        onSnapshot(
          vipEmailQ,
          (snap) => {
            vipByEmail = snap.docs.map((d) => mapVipDoc(d));
            emitMergedClientVips();
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'vip_subscribers')
        )
      );
    }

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
