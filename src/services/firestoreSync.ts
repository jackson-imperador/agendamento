import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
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

const deterministicHash = (input: string): string => {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`.slice(0, 20);
};

export const normalizeBrazilPhoneDigits = (phone?: string | null): string => {
  const d = (phone || '').replace(/\D/g, '');
  if (d.length >= 12 && d.startsWith('55')) {
    return d.slice(2);
  }
  return d;
};

export const isDeterministicClientCloudId = (id?: string | null): boolean =>
  Boolean(id && /^cli_(p|e)_[a-zA-Z0-9_-]+$/.test(id) && id.length <= 128);

export const getClientPrimaryCloudId = (params: {
  id?: string | null;
  phone?: string | null;
  email?: string | null;
  name?: string | null;
}): string => {
  if (isDeterministicClientCloudId(params.id)) {
    return params.id!;
  }
  const digits = normalizeBrazilPhoneDigits(params.phone);
  if (digits.length >= 8) {
    return `cli_p_${digits.slice(0, 20)}`;
  }
  const cleanEmail = (params.email || '').trim().toLowerCase();
  if (cleanEmail.includes('@')) {
    return `cli_e_${deterministicHash(cleanEmail)}`;
  }
  const cleanName = (params.name || 'cliente').trim().toLowerCase() || 'cliente';
  return `cli_e_${deterministicHash(cleanName)}`;
};

export const getClientLookupIds = (params: {
  phone?: string | null;
  email?: string | null;
}): string[] => {
  const ids: string[] = [];
  const cleanEmail = (params.email || '').trim().toLowerCase();
  if (cleanEmail.includes('@')) {
    ids.push(`e_${deterministicHash(cleanEmail)}`);
  }
  const digits = normalizeBrazilPhoneDigits(params.phone);
  if (digits.length >= 8) {
    ids.push(`p8_${digits.slice(-8)}`);
    ids.push(`p_${digits.slice(0, 20)}`);
  }
  return Array.from(new Set(ids));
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

function isTransientNetworkError(error: unknown): boolean {
  const code = (error as { code?: string })?.code || '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('failed to get document')
  );
}

function parseCatalogDocData(data: Record<string, unknown>, hasDedicated: { services?: boolean; gallery?: boolean; courses?: boolean; pix?: boolean } = {}): PublicCatalogPayload {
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
  return parsed;
}

function parseScheduleDocData(data: Record<string, unknown>): PublicSchedulePayload {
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
  return parsed;
}

export async function refreshPublicStorefrontFromServer(): Promise<{
  catalog: PublicCatalogPayload;
  schedule: PublicSchedulePayload;
}> {
  const catalogMerged: PublicCatalogPayload = {};
  let scheduleMerged: PublicSchedulePayload = {};
  const [catalogSnap, servicesSnap, gallerySnap, coursesSnap, pixSnap, scheduleSnap] =
    await Promise.all([
      getDocFromServer(doc(db, 'public_storefront', 'catalog')).catch(() => null),
      getDocFromServer(doc(db, 'public_storefront', 'services')).catch(() => null),
      getDocFromServer(doc(db, 'public_storefront', 'gallery')).catch(() => null),
      getDocFromServer(doc(db, 'public_storefront', 'courses')).catch(() => null),
      getDocFromServer(doc(db, 'public_storefront', 'pix')).catch(() => null),
      getDocFromServer(doc(db, 'public_storefront', 'schedule')).catch(() => null),
    ]);

  if (catalogSnap?.exists()) {
    Object.assign(catalogMerged, parseCatalogDocData(catalogSnap.data()));
  }
  if (servicesSnap?.exists() && typeof servicesSnap.data().servicesJson === 'string') {
    try {
      const svcs = JSON.parse(servicesSnap.data().servicesJson);
      if (Array.isArray(svcs)) catalogMerged.services = svcs;
    } catch {
      // ignore
    }
  }
  if (gallerySnap?.exists() && typeof gallerySnap.data().galleryItemsJson === 'string') {
    try {
      const gallery = JSON.parse(gallerySnap.data().galleryItemsJson);
      if (Array.isArray(gallery)) catalogMerged.galleryItems = gallery;
    } catch {
      // ignore
    }
  }
  if (coursesSnap?.exists() && typeof coursesSnap.data().coursesJson === 'string') {
    try {
      const courses = JSON.parse(coursesSnap.data().coursesJson);
      if (Array.isArray(courses)) catalogMerged.courses = courses;
    } catch {
      // ignore
    }
  }
  if (pixSnap?.exists() && typeof pixSnap.data().pixConfigJson === 'string') {
    try {
      const pixConfig = JSON.parse(pixSnap.data().pixConfigJson);
      if (pixConfig && typeof pixConfig === 'object') catalogMerged.pixConfig = pixConfig;
    } catch {
      // ignore
    }
  }
  if (scheduleSnap?.exists()) {
    scheduleMerged = parseScheduleDocData(scheduleSnap.data());
  }

  return { catalog: catalogMerged, schedule: scheduleMerged };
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
      if (isTransientNetworkError(error)) {
        console.warn('Aviso temporário de rede em public_storefront/catalog:', error);
        return;
      }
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
      if (isTransientNetworkError(error)) {
        console.warn('Aviso temporário de rede em public_storefront/schedule:', error);
        return;
      }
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

export interface SlotReservationResult {
  ok: boolean;
  alreadyTaken?: boolean;
  currentBookedSlotKeys?: string[];
  error?: string;
}

export async function reserveBookingSlotInCloud(
  slotKey: string,
  localBlockedSlots?: BlockedSlot[]
): Promise<SlotReservationResult> {
  if (!slotKey) return { ok: false, error: 'Horário inválido.' };
  const parts = slotKey.split('|');
  const [targetBarberId, targetDate, targetTime] = parts;
  const scheduleRef = doc(db, 'public_storefront', 'schedule');

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(scheduleRef);
      if (!snap.exists()) {
        const localBlocked = (localBlockedSlots || []).some(
          (b) =>
            b.date === targetDate &&
            b.time === targetTime &&
            (b.barberId === 'all' || b.barberId === targetBarberId)
        );
        if (localBlocked) {
          return { ok: false, alreadyTaken: true, currentBookedSlotKeys: [] };
        }
        tx.set(scheduleRef, {
          docType: 'schedule',
          bookedSlotKeys: [slotKey],
          serverUpdatedAt: serverTimestamp(),
        });
        return { ok: true, currentBookedSlotKeys: [slotKey] };
      }

      const data = snap.data();
      const existingKeys: string[] = Array.isArray(data.bookedSlotKeys)
        ? data.bookedSlotKeys.filter((k: unknown): k is string => typeof k === 'string')
        : [];

      let cloudBlocked: BlockedSlot[] = [];
      if (typeof data.blockedSlotsJson === 'string' && data.blockedSlotsJson.trim()) {
        try {
          const parsed = JSON.parse(data.blockedSlotsJson);
          if (Array.isArray(parsed)) cloudBlocked = parsed;
        } catch {
          cloudBlocked = [];
        }
      }

      const isBlockedBySchedule = [...cloudBlocked, ...(localBlockedSlots || [])].some(
        (b) =>
          b.date === targetDate &&
          b.time === targetTime &&
          (b.barberId === 'all' ||
            b.barberId === targetBarberId ||
            targetBarberId === 'any-master')
      );

      const anyMasterKey = `any-master|${targetDate}|${targetTime}`;
      const isAlreadyBooked =
        existingKeys.includes(slotKey) ||
        (targetBarberId !== 'any-master' && existingKeys.includes(anyMasterKey));

      if (isAlreadyBooked || isBlockedBySchedule) {
        return {
          ok: false,
          alreadyTaken: true,
          currentBookedSlotKeys: existingKeys,
        };
      }

      const nextKeys = [...existingKeys, slotKey].slice(-1000);
      tx.update(scheduleRef, {
        bookedSlotKeys: nextKeys,
        serverUpdatedAt: serverTimestamp(),
      });
      return { ok: true, currentBookedSlotKeys: nextKeys };
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Aviso na transação de reserva de horário:', error);
    return { ok: false, error: message };
  }
}

export async function updateBookedSlotInCloud(
  slotKey: string,
  action: 'add' | 'remove'
): Promise<void> {
  if (!slotKey) return;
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

export async function findClientByCredentialsInCloud(params: {
  phone?: string;
  email?: string;
}): Promise<ClientUser | null> {
  const digits = normalizeBrazilPhoneDigits(params.phone);
  const cleanEmail = (params.email || '').trim().toLowerCase();
  const directCandidates: string[] = [];
  if (digits.length >= 8) {
    directCandidates.push(`cli_p_${digits.slice(0, 20)}`);
  }
  if (cleanEmail.includes('@')) {
    directCandidates.push(`cli_e_${deterministicHash(cleanEmail)}`);
  }

  try {
    for (const candidateId of directCandidates) {
      const snap = await getDoc(doc(db, 'clients', candidateId));
      if (snap.exists()) {
        return mapDocToClientUser(snap.data(), snap.id);
      }
    }

    const lookupIds = getClientLookupIds({ phone: params.phone, email: cleanEmail });
    for (const lookupId of lookupIds) {
      const lookupSnap = await getDoc(doc(db, 'client_lookups', lookupId));
      if (lookupSnap.exists()) {
        const targetClientId = String(lookupSnap.data().clientId || '');
        if (isDeterministicClientCloudId(targetClientId)) {
          const clientSnap = await getDoc(doc(db, 'clients', targetClientId));
          if (clientSnap.exists()) {
            return mapDocToClientUser(clientSnap.data(), clientSnap.id);
          }
        }
      }
    }
  } catch (err) {
    console.warn('Aviso ao consultar cadastro na nuvem:', err);
  }

  return null;
}

export async function fetchClientAppointmentsInCloud(
  clientId?: string | null,
  forceServer = false
): Promise<Appointment[]> {
  if (!isDeterministicClientCloudId(clientId)) return [];
  try {
    const ref = collection(db, 'clients', clientId!, 'my_appointments');
    const snap = forceServer ? await getDocsFromServer(ref) : await getDocs(ref);
    const list = snap.docs.map((d) => mapDocToAppointment(d.data(), d.id));
    list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return list;
  } catch (err) {
    console.warn('Aviso ao carregar agendamentos do cliente na nuvem:', err);
    return [];
  }
}

export function subscribeToClientMyAppointments(
  clientId: string,
  onAppointments: (appointments: Appointment[]) => void
): Unsubscribe {
  if (!isDeterministicClientCloudId(clientId)) {
    return () => {};
  }
  return onSnapshot(
    collection(db, 'clients', clientId, 'my_appointments'),
    (snap) => {
      const list = snap.docs.map((d) => mapDocToAppointment(d.data(), d.id));
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onAppointments(list);
    },
    (error) => {
      console.warn('Aviso ao sincronizar horários do cliente:', error);
    }
  );
}

async function syncClientLookupsInCloud(
  clientId: string,
  phone: string,
  email: string
): Promise<void> {
  if (!isDeterministicClientCloudId(clientId)) return;
  const lookupIds = getClientLookupIds({ phone, email });
  await Promise.all(
    lookupIds.map((lookupId) =>
      setDoc(doc(db, 'client_lookups', lookupId), {
        id: lookupId,
        clientId,
        serverUpdatedAt: serverTimestamp(),
      }).catch((err) => console.warn(`Aviso ao atualizar índice ${lookupId}:`, err))
    )
  );
}

export async function upsertClientProfileInCloud(
  user: ClientUser,
  barbers: Barber[],
  options?: { allowAdminPasswordOverwrite?: boolean }
): Promise<CloudSaveResult & { clientId?: string }> {
  const isVerifiedAdmin = Boolean(
    auth.currentUser?.emailVerified && isBootstrappedAdminEmail(auth.currentUser?.email)
  );
  const isVerifiedMatchingUid = Boolean(
    auth.currentUser?.uid &&
      auth.currentUser?.emailVerified &&
      user.id === auth.currentUser.uid
  );

  const targetId = isVerifiedMatchingUid
    ? auth.currentUser!.uid
    : getClientPrimaryCloudId(user);

  const clientRef = doc(db, 'clients', targetId);
  const staffEmails = getShopStaffEmails(barbers);
  const cleanName = (user.name || auth.currentUser?.displayName || 'Cliente').trim().slice(0, 120);
  const safeName = cleanName.length >= 2 ? cleanName : 'Cliente';
  const cleanPhone = (user.phone || '').trim().slice(0, 40);
  const cleanEmail = (user.email || (isVerifiedMatchingUid ? auth.currentUser?.email : '') || '')
    .trim()
    .toLowerCase()
    .slice(0, 180);
  const cleanPassword = (user.password || '').trim().slice(0, 100);

  try {
    const existingSnap = await getDoc(clientRef);
    if (!existingSnap.exists()) {
      await setDoc(
        clientRef,
        stripUndefined({
          id: targetId,
          ownerUid: targetId,
          name: safeName,
          email: cleanEmail,
          phone: cleanPhone,
          password: cleanPassword || undefined,
          memberCode: (user.memberCode || `IMP-${Math.floor(1000 + Math.random() * 9000)}`).slice(0, 32),
          tier: isVerifiedAdmin ? user.tier : 'Cliente Cadastrado',
          points: isVerifiedAdmin ? Math.max(0, Math.round(user.points || 0)) : 0,
          joinedDate: (
            user.joinedDate ||
            new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date())
          ).slice(0, 40),
          staffEmails,
          serverCreatedAt: serverTimestamp(),
          serverUpdatedAt: serverTimestamp(),
        })
      );
    } else {
      const existingData = existingSnap.data();
      const existingPass =
        typeof existingData.password === 'string' ? existingData.password.trim() : '';
      const canSetPassword =
        isVerifiedAdmin && options?.allowAdminPasswordOverwrite
          ? cleanPassword
          : existingPass
          ? existingPass
          : cleanPassword;

      const updateFields: Record<string, unknown> = {
        name: (safeName || existingData.name || 'Cliente').trim().slice(0, 120),
        phone: (cleanPhone || existingData.phone || '').trim().slice(0, 40),
        email: (cleanEmail || existingData.email || '').trim().slice(0, 180),
        serverUpdatedAt: serverTimestamp(),
      };
      if (canSetPassword) {
        updateFields.password = canSetPassword;
      }
      if (isDeterministicClientCloudId(targetId) || isVerifiedAdmin) {
        updateFields.staffEmails = staffEmails;
      }
      await updateDoc(clientRef, updateFields);
    }

    if (isDeterministicClientCloudId(targetId)) {
      await syncClientLookupsInCloud(targetId, cleanPhone, cleanEmail);
    }
    return { ok: true, clientId: targetId };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn('Erro ao salvar perfil do cliente na nuvem:', error);
    return { ok: false, error: message, clientId: targetId };
  }
}

export async function adminResetClientPasswordInCloud(
  client: ClientUser,
  newPassword: string,
  barbers: Barber[]
): Promise<CloudSaveResult & { clientId: string }> {
  const cleanPass = newPassword.trim().slice(0, 100);
  const deterministicId = getClientPrimaryCloudId(client);
  if (!auth.currentUser?.emailVerified || !isBootstrappedAdminEmail(auth.currentUser.email)) {
    return {
      ok: false,
      clientId: deterministicId,
      error: 'Conecte sua conta Google de proprietário para gravar a nova senha na nuvem.',
    };
  }

  const results: CloudSaveResult[] = [];
  // Always ensure the deterministic lookup profile (cli_p_* / cli_e_*) has the updated password so client login by phone/email works on any phone
  const deterministicRes = await upsertClientProfileInCloud(
    { ...client, id: deterministicId, password: cleanPass },
    barbers,
    { allowAdminPasswordOverwrite: true }
  );
  results.push(deterministicRes);

  // If the client also had a separate Firebase UID doc (e.g. legacy Google UID), update it if present
  if (
    client.id &&
    client.id !== deterministicId &&
    !client.id.startsWith('usr-') &&
    !client.id.startsWith('client-') &&
    !client.id.startsWith('cust-')
  ) {
    try {
      const legacyRef = doc(db, 'clients', sanitizeFirestoreId(client.id));
      const snap = await getDoc(legacyRef);
      if (snap.exists()) {
        await updateDoc(legacyRef, {
          password: cleanPass,
          serverUpdatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('Aviso ao atualizar senha em perfil legado:', err);
    }
  }

  const firstFailure = results.find((r) => !r.ok);
  return firstFailure
    ? { ok: false, clientId: deterministicId, error: firstFailure.error }
    : { ok: true, clientId: deterministicId };
}

export async function incrementClientPointsInCloud(
  clientId: string,
  addedPoints: number
): Promise<void> {
  if (addedPoints <= 0) return;
  const isVerified = Boolean(auth.currentUser?.emailVerified);
  if (!isVerified && !isDeterministicClientCloudId(clientId)) return;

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

export async function ensureClientProfileExistsInCloud(
  clientOwner: ClientUser,
  barbers: Barber[]
): Promise<string> {
  const deterministicFromOwner = isDeterministicClientCloudId(clientOwner?.id)
    ? clientOwner.id
    : getClientPrimaryCloudId(clientOwner);
  const uid =
    isDeterministicClientCloudId(deterministicFromOwner)
      ? deterministicFromOwner
      : auth.currentUser?.emailVerified && auth.currentUser?.uid
      ? auth.currentUser.uid
      : deterministicFromOwner;
  if (!uid) return '';

  const safeName =
    (clientOwner.name || '').trim().length >= 2
      ? clientOwner.name.trim()
      : `${(clientOwner.name || 'Cliente').trim()} VIP`;

  if (isDeterministicClientCloudId(uid)) {
    const snap = await getDoc(doc(db, 'clients', uid)).catch(() => null);
    if (!snap || !snap.exists()) {
      const res = await upsertClientProfileInCloud(
        { ...clientOwner, id: uid, name: safeName },
        barbers
      );
      if (!res.ok) {
        throw new Error(res.error || 'Falha ao criar cadastro do cliente na nuvem.');
      }
    }
  }
  return uid;
}

export async function createAppointmentInCloud(
  appt: Appointment,
  barbers: Barber[],
  clientOwner?: ClientUser | null
): Promise<void> {
  const deterministicFromOwner = clientOwner
    ? isDeterministicClientCloudId(clientOwner.id)
      ? clientOwner.id
      : getClientPrimaryCloudId(clientOwner)
    : '';
  const uid = isDeterministicClientCloudId(deterministicFromOwner)
    ? deterministicFromOwner
    : auth.currentUser?.emailVerified && auth.currentUser?.uid
    ? auth.currentUser.uid
    : deterministicFromOwner;
  if (!uid) {
    throw new Error('Identificação do cliente ausente para salvar agendamento na nuvem.');
  }

  if (clientOwner && isDeterministicClientCloudId(uid)) {
    await ensureClientProfileExistsInCloud({ ...clientOwner, id: uid }, barbers);
  }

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
    if (isDeterministicClientCloudId(uid)) {
      await setDoc(doc(db, 'clients', uid, 'my_appointments', docId), payload).catch((err) =>
        console.warn('Aviso ao espelhar agendamento no perfil do cliente:', err)
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `appointments/${docId}`);
  }
}

export async function updateAppointmentFieldsInCloud(
  appointmentId: string,
  fields: Record<string, unknown>,
  clientOwnerId?: string | null
): Promise<void> {
  const isVerified = Boolean(auth.currentUser?.emailVerified);
  const canClientWrite = isDeterministicClientCloudId(clientOwnerId);
  if (!isVerified && !canClientWrite) return;

  const docId = sanitizeFirestoreId(appointmentId);
  const updatePayload = {
    ...stripUndefined(fields),
    serverUpdatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'appointments', docId), updatePayload);
    let resolvedClientOwnerId = clientOwnerId;
    if (!isDeterministicClientCloudId(resolvedClientOwnerId) && isVerified) {
      const apptSnap = await getDoc(doc(db, 'appointments', docId)).catch(() => null);
      const docOwnerUid = apptSnap?.exists() ? String(apptSnap.data()?.ownerUid || '') : '';
      if (isDeterministicClientCloudId(docOwnerUid)) {
        resolvedClientOwnerId = docOwnerUid;
      }
    }
    if (isDeterministicClientCloudId(resolvedClientOwnerId)) {
      await updateDoc(
        doc(db, 'clients', resolvedClientOwnerId!, 'my_appointments', docId),
        updatePayload
      ).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${docId}`);
  }
}

export async function createNotificationInCloud(
  notif: BarberNotification,
  barbers: Barber[],
  clientOwnerId?: string | null
): Promise<void> {
  const uid = isDeterministicClientCloudId(clientOwnerId)
    ? clientOwnerId!
    : auth.currentUser?.emailVerified && auth.currentUser?.uid
    ? auth.currentUser.uid
    : '';
  if (!uid) return;
  const docId = sanitizeFirestoreId(notif.id);
  try {
    await setDoc(
      doc(db, 'notifications', docId),
      stripUndefined({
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
        clientPaymentChoice: notif.clientPaymentChoice,
        paymentSummary: notif.paymentSummary?.slice(0, 160),
        read: Boolean(notif.read),
        createdAt: (notif.createdAt || new Date().toISOString()).slice(0, 60),
        serverCreatedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${docId}`);
  }
}

export async function updateNotificationPaymentInCloud(
  notificationId: string,
  fields: { clientPaymentChoice?: 'paid_with_receipt' | 'not_paid'; paymentSummary?: string },
  clientOwnerId?: string | null
): Promise<void> {
  const isVerified = Boolean(auth.currentUser?.emailVerified);
  if (!isVerified && !isDeterministicClientCloudId(clientOwnerId)) return;
  const docId = sanitizeFirestoreId(notificationId);
  try {
    await updateDoc(doc(db, 'notifications', docId), {
      ...stripUndefined({
        clientPaymentChoice: fields.clientPaymentChoice,
        paymentSummary: fields.paymentSummary?.slice(0, 160),
      }),
      serverUpdatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn(`Aviso ao atualizar pagamento da chamada (${docId}):`, error);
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
  const isVerified = Boolean(auth.currentUser?.emailVerified);
  if (!uid || (!isVerified && !isDeterministicClientCloudId(uid))) {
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
    password: typeof data.password === 'string' && data.password.length > 0 ? data.password : undefined,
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

function mapDocToBarberNotification(data: Record<string, unknown>, id: string): BarberNotification {
  return {
    id,
    barberId: String(data.barberId || ''),
    appointmentId: String(data.appointmentId || ''),
    clientName: String(data.clientName || ''),
    clientPhone: String(data.clientPhone || ''),
    serviceName: String(data.serviceName || ''),
    date: String(data.date || ''),
    dateFormatted: String(data.dateFormatted || ''),
    time: String(data.time || ''),
    price: Number(data.price || 0),
    clientPaymentChoice:
      data.clientPaymentChoice === 'paid_with_receipt' || data.clientPaymentChoice === 'not_paid'
        ? data.clientPaymentChoice
        : undefined,
    paymentSummary: typeof data.paymentSummary === 'string' ? data.paymentSummary : undefined,
    read: Boolean(data.read),
    createdAt: String(data.createdAt || new Date().toISOString()),
  };
}

function mapDocToVipSubscriber(data: Record<string, unknown>, id: string): VipSubscriber {
  return {
    id,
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
}

function mapDocToBlockedClient(data: Record<string, unknown>, id: string): BlockedClient {
  return {
    id,
    name: String(data.name || ''),
    phone: String(data.phone || ''),
    email: typeof data.email === 'string' ? data.email : undefined,
    reason: (data.reason as BlockedClient['reason']) || 'outro',
    reasonDetails: typeof data.reasonDetails === 'string' ? data.reasonDetails : undefined,
    blockedBy: String(data.blockedBy || ''),
    blockedAt: String(data.blockedAt || ''),
  };
}

function mapDocToClientPhoto(data: Record<string, unknown>, id: string): GalleryItem {
  return {
    id,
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
}

export interface ServerRefreshResult {
  ownClientProfile?: ClientUser | null;
  clients?: ClientUser[];
  appointments?: Appointment[];
  vipSubscribers?: VipSubscriber[];
  blockedClients?: BlockedClient[];
  notifications?: BarberNotification[];
  clientPhotos?: GalleryItem[];
}

export async function refreshAuthenticatedUserDataFromServer(params: {
  uid: string;
  email: string;
  isStaffOrAdmin: boolean;
}): Promise<ServerRefreshResult> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const isAdmin = isBootstrappedAdminEmail(normalizedEmail);
  const result: ServerRefreshResult = {};

  const ownSnap = await getDocFromServer(doc(db, 'clients', params.uid)).catch(() => null);
  if (ownSnap?.exists()) {
    const mapped = mapDocToClientUser(ownSnap.data(), ownSnap.id);
    if (mapped.phone.replace(/\D/g, '').length >= 8 || (mapped.email && mapped.email.includes('@'))) {
      result.ownClientProfile = mapped;
    }
  }

  if (isAdmin || params.isStaffOrAdmin) {
    const clientsQ = isAdmin
      ? query(collection(db, 'clients'))
      : query(collection(db, 'clients'), where('staffEmails', 'array-contains', normalizedEmail));
    const apptsQ = isAdmin
      ? query(collection(db, 'appointments'))
      : query(collection(db, 'appointments'), where('staffEmails', 'array-contains', normalizedEmail));
    const vipQ = isAdmin
      ? query(collection(db, 'vip_subscribers'))
      : query(collection(db, 'vip_subscribers'), where('staffEmails', 'array-contains', normalizedEmail));
    const blockedQ = isAdmin
      ? query(collection(db, 'blocked_clients'))
      : query(collection(db, 'blocked_clients'), where('staffEmails', 'array-contains', normalizedEmail));
    const notifQ = isAdmin
      ? query(collection(db, 'notifications'))
      : query(collection(db, 'notifications'), where('staffEmails', 'array-contains', normalizedEmail));
    const photosQ = isAdmin
      ? query(collection(db, 'client_photos'))
      : query(collection(db, 'client_photos'), where('staffEmails', 'array-contains', normalizedEmail));

    const [clientsSnap, apptsSnap, vipSnap, blockedSnap, notifSnap, photosSnap] = await Promise.all([
      getDocsFromServer(clientsQ),
      getDocsFromServer(apptsQ),
      getDocsFromServer(vipQ),
      getDocsFromServer(blockedQ),
      getDocsFromServer(notifQ),
      getDocsFromServer(photosQ),
    ]);

    result.clients = clientsSnap.docs.map((d) => mapDocToClientUser(d.data(), d.id));
    result.appointments = apptsSnap.docs
      .map((d) => mapDocToAppointment(d.data(), d.id))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    result.vipSubscribers = vipSnap.docs.map((d) => mapDocToVipSubscriber(d.data(), d.id));
    result.blockedClients = blockedSnap.docs.map((d) => mapDocToBlockedClient(d.data(), d.id));
    result.notifications = notifSnap.docs
      .map((d) => mapDocToBarberNotification(d.data(), d.id))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    result.clientPhotos = photosSnap.docs.map((d) => mapDocToClientPhoto(d.data(), d.id));
  } else {
    const apptsQ = query(collection(db, 'appointments'), where('ownerUid', '==', params.uid));
    const vipQ = query(collection(db, 'vip_subscribers'), where('ownerUid', '==', params.uid));
    const photosQ = query(collection(db, 'client_photos'), where('ownerUid', '==', params.uid));

    const [apptsSnap, vipSnap, vipEmailSnap, photosSnap] = await Promise.all([
      getDocsFromServer(apptsQ),
      getDocsFromServer(vipQ),
      normalizedEmail
        ? getDocsFromServer(
            query(collection(db, 'vip_subscribers'), where('clientEmail', '==', normalizedEmail))
          ).catch(() => null)
        : Promise.resolve(null),
      getDocsFromServer(photosQ),
    ]);

    result.appointments = apptsSnap.docs
      .map((d) => mapDocToAppointment(d.data(), d.id))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const vipMap = new Map<string, VipSubscriber>();
    for (const d of vipSnap.docs) vipMap.set(d.id, mapDocToVipSubscriber(d.data(), d.id));
    if (vipEmailSnap) {
      for (const d of vipEmailSnap.docs) vipMap.set(d.id, mapDocToVipSubscriber(d.data(), d.id));
    }
    result.vipSubscribers = Array.from(vipMap.values());
    result.clientPhotos = photosSnap.docs.map((d) => mapDocToClientPhoto(d.data(), d.id));
  }

  return result;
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

  const handleListenerError = (err: unknown, op: OperationType, path: string) => {
    if (isTransientNetworkError(err)) {
      console.warn(`Aviso temporário de conexão (${path}):`, err);
      return;
    }
    handleFirestoreError(err, op, path);
  };

  // Always hydrate own client profile so returning Google users (including owner/barbers) never lose phone/name on a new device
  unsubs.push(
    onSnapshot(
      doc(db, 'clients', params.uid),
      (snap) => {
        if (snap.exists()) {
          const mapped = mapDocToClientUser(snap.data(), snap.id);
          if (mapped.phone.replace(/\D/g, '').length >= 8 || (mapped.email && mapped.email.includes('@'))) {
            params.onOwnClientProfile(mapped);
            return;
          }
        }
        params.onOwnClientProfile(null);
      },
      (error) => handleListenerError(error, OperationType.GET, `clients/${params.uid}`)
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
        (error) => handleListenerError(error, OperationType.LIST, 'clients')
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
        (error) => handleListenerError(error, OperationType.LIST, 'appointments')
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
        (error) => handleListenerError(error, OperationType.LIST, 'vip_subscribers')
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
            snap.docs.map((d) => mapDocToBlockedClient(d.data(), d.id))
          );
        },
        (error) => handleListenerError(error, OperationType.LIST, 'blocked_clients')
      )
    );

    const notifQ = isAdmin
      ? query(collection(db, 'notifications'))
      : query(collection(db, 'notifications'), where('staffEmails', 'array-contains', normalizedEmail));
    unsubs.push(
      onSnapshot(
        notifQ,
        (snap) => {
          const list: BarberNotification[] = snap.docs
            .map((d) => mapDocToBarberNotification(d.data(), d.id))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          params.onNotifications(list);
        },
        (error) => handleListenerError(error, OperationType.LIST, 'notifications')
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
        (error) => handleListenerError(error, OperationType.LIST, 'client_photos')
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
        (error) => handleListenerError(error, OperationType.LIST, 'appointments')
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

    const vipQ = query(collection(db, 'vip_subscribers'), where('ownerUid', '==', params.uid));
    unsubs.push(
      onSnapshot(
        vipQ,
        (snap) => {
          vipByOwner = snap.docs.map((d) => mapDocToVipSubscriber(d.data(), d.id));
          emitMergedClientVips();
        },
        (error) => handleListenerError(error, OperationType.LIST, 'vip_subscribers')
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
            vipByEmail = snap.docs.map((d) => mapDocToVipSubscriber(d.data(), d.id));
            emitMergedClientVips();
          },
          (error) => handleListenerError(error, OperationType.LIST, 'vip_subscribers')
        )
      );
    }

    const photosQ = query(collection(db, 'client_photos'), where('ownerUid', '==', params.uid));
    unsubs.push(
      onSnapshot(
        photosQ,
        (snap) => {
          params.onClientPhotos(
            snap.docs.map((d) => mapDocToClientPhoto(d.data(), d.id))
          );
        },
        (error) => handleListenerError(error, OperationType.LIST, 'client_photos')
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}
