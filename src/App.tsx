import React, { Suspense, lazy, useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, signOutFirebase } from './firebase';
import {
  isBootstrappedAdminEmail,
  makeBookedSlotKey,
  subscribePublicStorefront,
  subscribeAuthenticatedUserData,
  savePublicCatalogToCloud,
  savePublicServicesToCloud,
  savePublicGalleryToCloud,
  savePublicCoursesToCloud,
  savePublicPixToCloud,
  savePublicScheduleToCloud,
  CloudSaveResult,
  updateBookedSlotInCloud,
  upsertClientProfileInCloud,
  incrementClientPointsInCloud,
  createAppointmentInCloud,
  updateAppointmentFieldsInCloud,
  createNotificationInCloud,
  updateNotificationPaymentInCloud,
  markNotificationReadInCloud,
  createVipSubscriberInCloud,
  updateVipSubscriberInCloud,
  deleteVipSubscriberInCloud,
  resolveClientCloudIdentity,
  updateClientTierInCloud,
  upsertBlockedClientInCloud,
  removeBlockedClientInCloud,
  createClientPhotoInCloud,
  adminResetClientPasswordInCloud,
  fetchClientAppointmentsInCloud,
  getClientPrimaryCloudId,
} from './services/firestoreSync';
import { Header } from './components/Header';
import { BookingWizard } from './components/BookingWizard';
import { BarbersScreen } from './components/BarbersScreen';
import { ServicesScreen, ServiceDetailModal } from './components/ServicesScreen';
import { AuthModal } from './components/AuthModal';
import { ConfirmationModal } from './components/ConfirmationModal';
import { MobileDeviceFrame } from './components/MobileDeviceFrame';
import { AtelierFooter } from './components/AtelierFooter';
import { MobileBottomNav } from './components/MobileBottomNav';

const SharePhonesModal = lazy(() =>
  import('./components/SharePhonesModal').then((m) => ({ default: m.SharePhonesModal }))
);
const CoursesScreen = lazy(() =>
  import('./components/CoursesScreen').then((m) => ({ default: m.CoursesScreen }))
);
const VipClubScreen = lazy(() =>
  import('./components/VipClubScreen').then((m) => ({ default: m.VipClubScreen }))
);
const AppointmentsScreen = lazy(() =>
  import('./components/AppointmentsScreen').then((m) => ({ default: m.AppointmentsScreen }))
);
const GalleryScreen = lazy(() =>
  import('./components/GalleryScreen').then((m) => ({ default: m.GalleryScreen }))
);
const MetricsScreen = lazy(() =>
  import('./components/MetricsScreen').then((m) => ({ default: m.MetricsScreen }))
);
const AdminPortalScreen = lazy(() =>
  import('./components/AdminPortalScreen').then((m) => ({ default: m.AdminPortalScreen }))
);
const BarberPortalScreen = lazy(() =>
  import('./components/BarberPortalScreen').then((m) => ({ default: m.BarberPortalScreen }))
);
const ClientProfileScreen = lazy(() =>
  import('./components/ClientProfileScreen').then((m) => ({ default: m.ClientProfileScreen }))
);

const PortalLoadingFallback = () => (
  <div className="min-h-[40vh] w-full bg-[#0C0D0E] text-[#E3E2E3] flex flex-col items-center justify-center p-8 gap-3">
    <div className="w-8 h-8 rounded-full border-2 border-[#F59E0B]/30 border-t-[#F59E0B] animate-spin" />
    <span className="text-xs font-bold uppercase tracking-wider text-[#9CA3AF]">Carregando...</span>
  </div>
);
import {
  Appointment,
  Service,
  Barber,
  GalleryItem,
  AtelierConfig,
  BlockedSlot,
  Course,
  Reward,
  VipClubConfig,
  VipSubscriber,
  BarberNotification,
  ClientUser,
  UserRole,
  AuthModalMode,
  SpecialtyCategory,
  PixConfig,
  BlockedClient
} from './types';
import {
  INITIAL_APPOINTMENTS,
  SERVICES_CATALOG,
  MASTER_BARBERS,
  INITIAL_GALLERY,
  INITIAL_ATELIER_CONFIG,
  INITIAL_BLOCKED_SLOTS,
  INITIAL_COURSES,
  REWARDS_CATALOG,
  INITIAL_VIP_CONFIG,
  INITIAL_VIP_SUBSCRIBERS,
  INITIAL_CLIENT_USER,
  INITIAL_NOTIFICATIONS,
  DEFAULT_SPECIALTY_CATEGORIES,
  INITIAL_BLOCKED_CLIENTS
} from './data/barberData';
import {
  DEFAULT_BASE_TIME_SLOTS,
  playNotificationChime,
  formatBarberWhatsAppUrl,
  getWhatsAppPaymentSummaryLines
} from './utils/formatters';
import { DEFAULT_PIX_CONFIG, normalizePixConfig } from './utils/pix';
import { findClientVipSubscription, isRegisteredClientMatch, phonesMatch, planIdToClientTier } from './utils/vipValidation';
import {
  Crown,
  Sparkles,
  Clock,
  MapPin,
  Award,
  ChevronRight,
  Smartphone,
  Monitor,
  ShieldCheck,
  BarChart3,
  Image,
  Camera,
  GraduationCap,
  Scissors,
  Bell,
  MessageCircle,
  PhoneCall,
  Check,
  X,
  User
} from 'lucide-react';

// One-time migration to switch browsers with cached demo data to Barbearia IMPERADOR production profile
const PROD_MIGRATION_KEY = 'imperador_prod_v1';
try {
  if (typeof window !== 'undefined' && !localStorage.getItem(PROD_MIGRATION_KEY)) {
    [
      'imperial_config',
      'imperial_barbers',
      'imperial_base_slots',
      'imperial_pix_config',
      'imperial_appointments',
      'imperial_notifications',
      'imperial_blocked_slots',
      'imperial_blocked_clients',
      'imperial_vip_subscribers',
      'imperial_gallery',
      'imperial_courses',
      'imperial_client_user',
      'imperial_logged_barber'
    ].forEach((key) => localStorage.removeItem(key));
    localStorage.setItem(PROD_MIGRATION_KEY, '1');
  }
} catch {
  // Ignore storage restrictions
}

export default function App() {
  // Clear role separation: 'client' (Public Storefront) vs 'barber' (Master Collaborator Portal) vs 'admin' (Owner Management Portal)
  const [userRole, setUserRole] = useState<UserRole>('client');
  const [currentTab, setCurrentTab] = useState<string>('booking');
  const [bookingStep, setBookingStep] = useState<number>(1);
  const [isMobileFrame, setIsMobileFrame] = useState<boolean>(false);
  const [adminInitialTab, setAdminInitialTab] = useState<string>('agendamentos');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [cloudBookedSlotKeys, setCloudBookedSlotKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_booked_slots');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cloudClientPhotos, setCloudClientPhotos] = useState<GalleryItem[]>([]);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const hasLoadedCloudNotifsRef = useRef<boolean>(false);
  const knownNotifIdsRef = useRef<Set<string>>(new Set());

  // Affiliated Client User state (starts logged out for public visitors; clients or owner can log in anytime)
  const [currentUser, setCurrentUser] = useState<ClientUser | null>(() => {
    try {
      const saved = localStorage.getItem('imperial_client_user');
      if (!saved) return null;
      const parsed: ClientUser = JSON.parse(saved);
      const savedSubsRaw = localStorage.getItem('imperial_vip_subscribers');
      const savedSubs: VipSubscriber[] = savedSubsRaw ? JSON.parse(savedSubsRaw) : [];
      const hasPaidVip = savedSubs.some(
        (s) =>
          s.status === 'active' &&
          (phonesMatch(s.clientPhone, parsed.phone) ||
            Boolean(s.clientEmail && parsed.email && s.clientEmail.trim().toLowerCase() === parsed.email.trim().toLowerCase()) ||
            s.clientName.trim().toLowerCase() === parsed.name.trim().toLowerCase())
      );
      return hasPaidVip ? parsed : { ...parsed, tier: 'Cliente Cadastrado' };
    } catch {
      return null;
    }
  });

  // Persisted directory of registered clients (only registered clients may hold VIP plans)
  const [registeredClients, setRegisteredClients] = useState<ClientUser[]>(() => {
    try {
      const savedListRaw = localStorage.getItem('imperial_registered_clients');
      const rawList: ClientUser[] = savedListRaw ? JSON.parse(savedListRaw) : [];
      const savedSubsRaw = localStorage.getItem('imperial_vip_subscribers');
      const savedSubs: VipSubscriber[] = savedSubsRaw ? JSON.parse(savedSubsRaw) : [];
      const normalize = (u: ClientUser): ClientUser => {
        const hasPaidVip = savedSubs.some(
          (s) =>
            s.status === 'active' &&
            (phonesMatch(s.clientPhone, u.phone) ||
              Boolean(s.clientEmail && u.email && s.clientEmail.trim().toLowerCase() === u.email.trim().toLowerCase()) ||
              s.clientName.trim().toLowerCase() === u.name.trim().toLowerCase())
        );
        return hasPaidVip ? u : { ...u, tier: 'Cliente Cadastrado' };
      };
      const list = rawList.map(normalize);
      const savedUserRaw = localStorage.getItem('imperial_client_user');
      const savedUser: ClientUser | null = savedUserRaw ? normalize(JSON.parse(savedUserRaw)) : null;
      if (
        savedUser &&
        !list.some(
          (c) =>
            phonesMatch(c.phone, savedUser.phone) ||
            c.name.trim().toLowerCase() === savedUser.name.trim().toLowerCase()
        )
      ) {
        return [savedUser, ...list];
      }
      return list;
    } catch {
      return [];
    }
  });

  // Master Barber collaborator state (starts null until authenticated with PIN)
  const [loggedBarber, setLoggedBarber] = useState<Barber | null>(() => {
    try {
      const saved = localStorage.getItem('imperial_logged_barber');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Real-time call notifications for master barbers
  const [notifications, setNotifications] = useState<BarberNotification[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_notifications');
      return saved ? JSON.parse(saved) : INITIAL_NOTIFICATIONS;
    } catch {
      return INITIAL_NOTIFICATIONS;
    }
  });

  // Auth modal state
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('client-login');
  const [authContextHint, setAuthContextHint] = useState<'vip' | 'booking' | null>(null);
  const pendingBookingIntentRef = useRef<{
    serviceId?: string;
    barberId?: string;
    date?: string;
    time?: string;
  } | null>(null);

  // Floating live call toast whenever a booking is created
  const [liveCallToast, setLiveCallToast] = useState<BarberNotification | null>(null);

  const handleOpenAuthModal = (
    mode: AuthModalMode = 'client-login',
    contextHint: 'vip' | 'booking' | null = null
  ) => {
    setAuthModalMode(mode);
    setAuthContextHint(contextHint);
    setIsAuthModalOpen(true);
  };

  const scrollToBookingInstant = () => {
    requestAnimationFrame(() => {
      const el = document.getElementById('booking-section');
      if (el) {
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    });
  };

  const handleOpenAdminWithTab = (tab: string = 'agendamentos') => {
    const activeFbUser = auth.currentUser;
    if (!activeFbUser || !activeFbUser.emailVerified || !isBootstrappedAdminEmail(activeFbUser.email)) {
      handleOpenAuthModal('admin-login');
      return;
    }
    setAdminInitialTab(tab);
    setUserRole('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Core Dynamic State with LocalStorage persistence for Owner
  const [services, setServices] = useState<Service[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_services');
      return saved ? JSON.parse(saved) : SERVICES_CATALOG;
    } catch {
      return SERVICES_CATALOG;
    }
  });

  const [barbers, setBarbers] = useState<Barber[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_barbers');
      return saved ? JSON.parse(saved) : MASTER_BARBERS;
    } catch {
      return MASTER_BARBERS;
    }
  });

  const [courses, setCourses] = useState<Course[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_courses');
      return saved ? JSON.parse(saved) : INITIAL_COURSES;
    } catch {
      return INITIAL_COURSES;
    }
  });

  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_gallery');
      return saved ? JSON.parse(saved) : INITIAL_GALLERY;
    } catch {
      return INITIAL_GALLERY;
    }
  });

  const [atelierConfig, setAtelierConfig] = useState<AtelierConfig>(() => {
    try {
      const saved = localStorage.getItem('imperial_config');
      return saved ? JSON.parse(saved) : INITIAL_ATELIER_CONFIG;
    } catch {
      return INITIAL_ATELIER_CONFIG;
    }
  });

  const [appointments, setAppointments] = useState<Appointment[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_appointments');
      return saved ? JSON.parse(saved) : INITIAL_APPOINTMENTS;
    } catch {
      return INITIAL_APPOINTMENTS;
    }
  });

  // Schedule availability: Blocked slots and Base time slots
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlot[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_blocked_slots');
      return saved ? JSON.parse(saved) : INITIAL_BLOCKED_SLOTS;
    } catch {
      return INITIAL_BLOCKED_SLOTS;
    }
  });

  const [baseTimeSlots, setBaseTimeSlots] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_base_slots');
      return saved ? JSON.parse(saved) : DEFAULT_BASE_TIME_SLOTS;
    } catch {
      return DEFAULT_BASE_TIME_SLOTS;
    }
  });

  const [rewards, setRewards] = useState<Reward[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_rewards');
      return saved ? JSON.parse(saved) : REWARDS_CATALOG;
    } catch {
      return REWARDS_CATALOG;
    }
  });

  const [vipConfig, setVipConfig] = useState<VipClubConfig>(() => {
    try {
      const saved = localStorage.getItem('imperial_vip_config');
      if (!saved) return INITIAL_VIP_CONFIG;
      const parsed = JSON.parse(saved);
      return {
        ...INITIAL_VIP_CONFIG,
        ...parsed,
        plans: parsed.plans && parsed.plans.length > 0 ? parsed.plans : INITIAL_VIP_CONFIG.plans
      };
    } catch {
      return INITIAL_VIP_CONFIG;
    }
  });

  const [pixConfig, setPixConfig] = useState<PixConfig>(() => {
    try {
      const saved = localStorage.getItem('imperial_pix_config');
      return saved ? normalizePixConfig(JSON.parse(saved)) : normalizePixConfig(DEFAULT_PIX_CONFIG);
    } catch {
      return normalizePixConfig(DEFAULT_PIX_CONFIG);
    }
  });

  const [specialties, setSpecialties] = useState<SpecialtyCategory[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_specialties');
      return saved ? JSON.parse(saved) : DEFAULT_SPECIALTY_CATEGORIES;
    } catch {
      return DEFAULT_SPECIALTY_CATEGORIES;
    }
  });

  const [blockedClients, setBlockedClients] = useState<BlockedClient[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_blocked_clients');
      return saved ? JSON.parse(saved) : INITIAL_BLOCKED_CLIENTS;
    } catch {
      return INITIAL_BLOCKED_CLIENTS;
    }
  });

  const [vipSubscribers, setVipSubscribers] = useState<VipSubscriber[]>(() => {
    try {
      const saved = localStorage.getItem('imperial_vip_subscribers');
      const parsed: VipSubscriber[] = saved ? JSON.parse(saved) : INITIAL_VIP_SUBSCRIBERS;
      const savedClientsRaw = localStorage.getItem('imperial_registered_clients');
      const savedClients: ClientUser[] = savedClientsRaw ? JSON.parse(savedClientsRaw) : [];
      const savedApptsRaw = localStorage.getItem('imperial_appointments');
      const savedAppts: Appointment[] = savedApptsRaw ? JSON.parse(savedApptsRaw) : INITIAL_APPOINTMENTS;
      const savedUserRaw = localStorage.getItem('imperial_client_user');
      const savedUser: ClientUser | null = savedUserRaw ? JSON.parse(savedUserRaw) : null;
      const knownClients = savedUser ? [savedUser, ...savedClients] : savedClients;

      // Remove any orphan VIP entries created before client registration existed
      return parsed.filter((sub) =>
        isRegisteredClientMatch(sub.clientName, sub.clientPhone, knownClients, savedAppts)
      );
    } catch {
      return INITIAL_VIP_SUBSCRIBERS;
    }
  });

  const [confirmedAppointment, setConfirmedAppointment] = useState<Appointment | null>(null);

  // Pre-selection triggers from barbers, gallery, or services screens
  const [preselectedBarberId, setPreselectedBarberId] = useState<string | undefined>(undefined);
  const [preselectedServiceId, setPreselectedServiceId] = useState<string | undefined>(undefined);
  const [preselectedDate, setPreselectedDate] = useState<string | undefined>(undefined);
  const [preselectedTime, setPreselectedTime] = useState<string | undefined>(undefined);
  const [preselectNonce, setPreselectNonce] = useState<number>(0);
  const [activeRitualModal, setActiveRitualModal] = useState<Service | null>(null);

  // Persist edits to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('imperial_pix_config', JSON.stringify(pixConfig));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [pixConfig]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_specialties', JSON.stringify(specialties));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [specialties]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_blocked_clients', JSON.stringify(blockedClients));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [blockedClients]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_vip_subscribers', JSON.stringify(vipSubscribers));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [vipSubscribers]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_registered_clients', JSON.stringify(registeredClients));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [registeredClients]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_services', JSON.stringify(services));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [services]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_barbers', JSON.stringify(barbers));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [barbers]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_courses', JSON.stringify(courses));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [courses]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_gallery', JSON.stringify(galleryItems));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [galleryItems]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_config', JSON.stringify(atelierConfig));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [atelierConfig]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_appointments', JSON.stringify(appointments));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [appointments]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_blocked_slots', JSON.stringify(blockedSlots));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [blockedSlots]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_booked_slots', JSON.stringify(cloudBookedSlotKeys));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [cloudBookedSlotKeys]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_base_slots', JSON.stringify(baseTimeSlots));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [baseTimeSlots]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_rewards', JSON.stringify(rewards));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [rewards]);

  useEffect(() => {
    try {
      localStorage.setItem('imperial_vip_config', JSON.stringify(vipConfig));
    } catch (e) {
      console.warn('Storage quota', e);
    }
  }, [vipConfig]);

  // Sync client user
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('imperial_client_user', JSON.stringify(currentUser));
      } else {
        localStorage.removeItem('imperial_client_user');
      }
    } catch (e) {
      console.warn(e);
    }
  }, [currentUser]);

  // Sync logged barber
  useEffect(() => {
    try {
      if (loggedBarber) {
        localStorage.setItem('imperial_logged_barber', JSON.stringify(loggedBarber));
      }
    } catch (e) {
      console.warn(e);
    }
  }, [loggedBarber]);

  // Sync notifications
  useEffect(() => {
    try {
      localStorage.setItem('imperial_notifications', JSON.stringify(notifications));
    } catch (e) {
      console.warn(e);
    }
  }, [notifications]);

  const latestCatalogRef = useRef({
    atelierConfig,
    services,
    barbers,
    courses,
    galleryItems,
    vipConfig,
    pixConfig,
    rewards,
    specialties,
  });
  latestCatalogRef.current = {
    atelierConfig,
    services,
    barbers,
    courses,
    galleryItems,
    vipConfig,
    pixConfig,
    rewards,
    specialties,
  };

  const latestScheduleRef = useRef({
    baseTimeSlots,
    blockedSlots,
    bookedSlotKeys: cloudBookedSlotKeys,
  });
  latestScheduleRef.current = {
    baseTimeSlots,
    blockedSlots,
    bookedSlotKeys: cloudBookedSlotKeys,
  };

  const appointmentsRef = useRef(appointments);
  appointmentsRef.current = appointments;
  const blockedClientsRef = useRef(blockedClients);
  blockedClientsRef.current = blockedClients;
  const vipSubscribersRef = useRef(vipSubscribers);
  vipSubscribersRef.current = vipSubscribers;
  const notificationsRef = useRef(notifications);
  notificationsRef.current = notifications;
  const barbersRef = useRef(barbers);
  barbersRef.current = barbers;
  const registeredClientsRef = useRef(registeredClients);
  registeredClientsRef.current = registeredClients;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser || !fbUser.emailVerified || !isBootstrappedAdminEmail(fbUser.email)) {
        setUserRole((prev) => (prev === 'admin' ? 'client' : prev));
      }
    });
    return unsub;
  }, []);

  // Real-time public storefront sync (catalog, Pix, services, barbers, schedule & occupied slots across all phones)
  useEffect(() => {
    const unsub = subscribePublicStorefront({
      onCatalog: (payload) => {
        if (payload.atelierConfig) setAtelierConfig(payload.atelierConfig);
        if (payload.services && payload.services.length > 0) setServices(payload.services);
        if (payload.barbersPublic && payload.barbersPublic.length > 0) {
          setBarbers((prev) =>
            payload.barbersPublic!.map((pub) => {
              const existing = prev.find((b) => b.id === pub.id);
              return {
                ...(existing || {}),
                ...pub,
                pin: existing?.pin,
                email: existing?.email,
              } as Barber;
            })
          );
        }
        if (payload.courses) setCourses(payload.courses);
        if (payload.galleryItems) setGalleryItems(payload.galleryItems);
        if (payload.vipConfig) {
          setVipConfig((prev) => ({
            ...prev,
            ...payload.vipConfig,
            plans:
              payload.vipConfig?.plans && payload.vipConfig.plans.length > 0
                ? payload.vipConfig.plans
                : prev.plans,
          }));
        }
        if (payload.pixConfig) setPixConfig(normalizePixConfig(payload.pixConfig));
        if (payload.rewards) setRewards(payload.rewards);
        if (payload.specialties && payload.specialties.length > 0) setSpecialties(payload.specialties);
      },
      onSchedule: (payload) => {
        if (payload.baseTimeSlots && payload.baseTimeSlots.length > 0) {
          setBaseTimeSlots(payload.baseTimeSlots);
        }
        if (payload.blockedSlots) setBlockedSlots(payload.blockedSlots);
        if (payload.bookedSlotKeys) setCloudBookedSlotKeys(payload.bookedSlotKeys);
      },
    });
    return unsub;
  }, []);

  // Seed split public storefront documents if bootstrapped admin connects for the first time
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !isBootstrappedAdminEmail(firebaseUser.email)) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [catalogSnap, servicesSnap, gallerySnap, coursesSnap, pixSnap, scheduleSnap] = await Promise.all([
          getDoc(doc(db, 'public_storefront', 'catalog')),
          getDoc(doc(db, 'public_storefront', 'services')),
          getDoc(doc(db, 'public_storefront', 'gallery')),
          getDoc(doc(db, 'public_storefront', 'courses')),
          getDoc(doc(db, 'public_storefront', 'pix')),
          getDoc(doc(db, 'public_storefront', 'schedule')),
        ]);
        if (cancelled) return;
        const snapshot = latestCatalogRef.current;
        if (!catalogSnap.exists()) {
          await savePublicCatalogToCloud(snapshot);
        }
        if (!servicesSnap.exists()) {
          await savePublicServicesToCloud(snapshot.services);
        }
        if (!gallerySnap.exists()) {
          await savePublicGalleryToCloud(snapshot.galleryItems);
        }
        if (!coursesSnap.exists()) {
          await savePublicCoursesToCloud(snapshot.courses);
        }
        if (!pixSnap.exists()) {
          await savePublicPixToCloud(snapshot.pixConfig);
        }
        if (!scheduleSnap.exists()) {
          await savePublicScheduleToCloud(latestScheduleRef.current);
        }
      } catch (err) {
        console.warn('Erro ao inicializar vitrine na nuvem:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [firebaseUser]);

  // Real-time authenticated user/staff/admin data sync across phones
  const firebaseEmailNormalized = (firebaseUser?.email || '').trim().toLowerCase();
  const isCloudStaffOrAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      (isBootstrappedAdminEmail(firebaseEmailNormalized) ||
        barbers.some((b) => (b.email || '').trim().toLowerCase() === firebaseEmailNormalized) ||
        userRole === 'barber')
  );

  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !firebaseEmailNormalized) {
      hasLoadedCloudNotifsRef.current = false;
      knownNotifIdsRef.current = new Set();
      return;
    }

    const unsub = subscribeAuthenticatedUserData({
      uid: firebaseUser.uid,
      email: firebaseEmailNormalized,
      isStaffOrAdmin: isCloudStaffOrAdmin,
      onOwnClientProfile: (cloudClient) => {
        if (!cloudClient) return;
        setCurrentUser((prev) => ({
          ...(prev || cloudClient),
          ...cloudClient,
        }));
        setRegisteredClients((prev) => {
          const exists = prev.some(
            (c) =>
              c.id === cloudClient.id ||
              phonesMatch(c.phone, cloudClient.phone) ||
              (c.email && c.email.trim().toLowerCase() === cloudClient.email.trim().toLowerCase())
          );
          if (exists) {
            return prev.map((c) =>
              c.id === cloudClient.id ||
              phonesMatch(c.phone, cloudClient.phone) ||
              (c.email && c.email.trim().toLowerCase() === cloudClient.email.trim().toLowerCase())
                ? { ...c, ...cloudClient }
                : c
            );
          }
          return [cloudClient, ...prev];
        });
      },
      onClients: (cloudClients) => {
        setRegisteredClients((prev) => {
          const remainingLocal = prev.filter(
            (p) =>
              !cloudClients.some(
                (c) =>
                  c.id === p.id ||
                  phonesMatch(c.phone, p.phone) ||
                  (p.email && c.email && c.email.trim().toLowerCase() === p.email.trim().toLowerCase())
              )
          );
          return [...cloudClients, ...remainingLocal];
        });
      },
      onAppointments: (cloudAppts) => {
        setAppointments((prev) => {
          const cloudMap = new Map(cloudAppts.map((a) => [a.id, a]));
          const localOnly = prev.filter((p) => !cloudMap.has(p.id) && p.id.startsWith('local-'));
          return [...cloudAppts, ...localOnly];
        });
      },
      onVipSubscribers: (cloudSubs) => {
        setVipSubscribers(cloudSubs);
        const curr = currentUserRef.current;
        if (curr) {
          const activeSub =
            findClientVipSubscription(curr.name, curr.phone, cloudSubs) ||
            cloudSubs.find(
              (s) =>
                s.status === 'active' &&
                Boolean(s.clientEmail && curr.email && s.clientEmail.trim().toLowerCase() === curr.email.trim().toLowerCase())
            );
          const nextTier: ClientUser['tier'] = activeSub
            ? planIdToClientTier(activeSub.planId)
            : 'Cliente Cadastrado';
          if (curr.tier !== nextTier) {
            setCurrentUser((prev) => (prev ? { ...prev, tier: nextTier } : prev));
          }
        }
      },
      onBlockedClients: (cloudBlocked) => {
        setBlockedClients(cloudBlocked);
      },
      onNotifications: (cloudNotifs) => {
        if (hasLoadedCloudNotifsRef.current) {
          const newestUnread = cloudNotifs.find(
            (n) => !n.read && !knownNotifIdsRef.current.has(n.id)
          );
          if (newestUnread) {
            playNotificationChime();
            setLiveCallToast(newestUnread);
            setTimeout(() => {
              setLiveCallToast((curr) => (curr?.id === newestUnread.id ? null : curr));
            }, 10000);
          }
        }
        knownNotifIdsRef.current = new Set(cloudNotifs.map((n) => n.id));
        hasLoadedCloudNotifsRef.current = true;
        setNotifications(cloudNotifs);
      },
      onClientPhotos: (photos) => {
        setCloudClientPhotos(photos);
      },
    });

    return unsub;
  }, [firebaseUser, firebaseEmailNormalized, isCloudStaffOrAdmin]);

  // Effective blocked slots merging manual blocks + anonymized cloud booked slots across all phones
  const effectiveBlockedSlots = useMemo<BlockedSlot[]>(() => {
    const extraBooked: BlockedSlot[] = [];
    for (const key of cloudBookedSlotKeys) {
      const parts = key.split('|');
      if (parts.length !== 3) continue;
      const [barberId, date, time] = parts;
      const alreadyInAppointments = appointments.some(
        (a) =>
          (a.status === 'confirmed' || a.status === 'in_progress') &&
          a.barberId === barberId &&
          a.date === date &&
          a.time === time
      );
      if (!alreadyInAppointments) {
        extraBooked.push({
          id: `cloud-booked-${key}`,
          barberId,
          date,
          time,
          reason: 'Horário já reservado por outro cliente',
        });
      }
    }
    return [...blockedSlots, ...extraBooked];
  }, [blockedSlots, cloudBookedSlotKeys, appointments]);

  // Merge public gallery items with real-time client cut photos uploaded by barbers/admin
  const mergedGalleryItems = useMemo<GalleryItem[]>(() => {
    const seen = new Set<string>();
    const result: GalleryItem[] = [];
    for (const item of [...cloudClientPhotos, ...galleryItems]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        result.push(item);
      }
    }
    return result;
  }, [cloudClientPhotos, galleryItems]);

  const resolveActiveClientCloudId = (client?: ClientUser | null): string | undefined => {
    if (!client) return undefined;
    if (auth.currentUser?.emailVerified && client.id === auth.currentUser.uid) {
      return auth.currentUser.uid;
    }
    return getClientPrimaryCloudId(client);
  };

  const handleRegisterOrLoginClient = (user: ClientUser) => {
    const cleanEmail = (user.email || '').trim().toLowerCase();
    const hasPaidVip = vipSubscribers.some(
      (s) =>
        s.status === 'active' &&
        (phonesMatch(s.clientPhone, user.phone) ||
          Boolean(s.clientEmail && cleanEmail && s.clientEmail.trim().toLowerCase() === cleanEmail) ||
          s.clientName.trim().toLowerCase() === user.name.trim().toLowerCase())
    );
    const resolvedId =
      auth.currentUser?.emailVerified && user.id === auth.currentUser.uid
        ? user.id
        : getClientPrimaryCloudId(user);
    const normalizedUser: ClientUser = {
      ...user,
      id: resolvedId,
      tier: hasPaidVip ? user.tier : 'Cliente Cadastrado',
    };
    setCurrentUser(normalizedUser);
    setRegisteredClients((prev) => {
      const matchesUser = (c: ClientUser) =>
        c.id === normalizedUser.id ||
        phonesMatch(c.phone, normalizedUser.phone) ||
        Boolean(cleanEmail && c.email && c.email.trim().toLowerCase() === cleanEmail) ||
        c.name.trim().toLowerCase() === normalizedUser.name.trim().toLowerCase();

      const exists = prev.some(matchesUser);
      if (exists) {
        return prev.map((c) => (matchesUser(c) ? { ...c, ...normalizedUser } : c));
      }
      return [normalizedUser, ...prev];
    });

    upsertClientProfileInCloud(normalizedUser, barbersRef.current).catch((err) =>
      console.warn('Erro ao sincronizar perfil do cliente:', err)
    );

    fetchClientAppointmentsInCloud(resolvedId)
      .then((cloudAppts) => {
        if (!cloudAppts || cloudAppts.length === 0) return;
        setAppointments((prev) => {
          const map = new Map<string, Appointment>();
          for (const a of prev) map.set(a.id, a);
          for (const a of cloudAppts) map.set(a.id, a);
          return Array.from(map.values()).sort((a, b) =>
            (b.createdAt || '').localeCompare(a.createdAt || '')
          );
        });
      })
      .catch(() => {});
  };

  const handleAdminUpdateClientPassword = async (
    target: { id?: string; name: string; phone: string; email?: string },
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const trimmed = newPassword.trim();
    if (trimmed.length < 4) {
      return { ok: false, error: 'A nova senha deve ter pelo menos 4 caracteres.' };
    }
    const cleanEmail = (target.email || '').trim().toLowerCase();
    const existing = registeredClientsRef.current.find(
      (c) =>
        (target.id && c.id === target.id) ||
        (target.phone && phonesMatch(c.phone, target.phone)) ||
        Boolean(cleanEmail && c.email && c.email.trim().toLowerCase() === cleanEmail) ||
        c.name.trim().toLowerCase() === target.name.trim().toLowerCase()
    );
    const resolvedId = getClientPrimaryCloudId({
      id: existing?.id || target.id,
      phone: target.phone || existing?.phone,
      email: cleanEmail || existing?.email,
      name: target.name || existing?.name,
    });
    const baseRecord: ClientUser = existing
      ? {
          ...existing,
          name: target.name || existing.name,
          phone: target.phone || existing.phone,
          email: cleanEmail || existing.email,
          password: trimmed,
        }
      : {
          id: resolvedId,
          name: target.name || 'Cliente',
          email: cleanEmail,
          phone: target.phone || '',
          password: trimmed,
          memberCode: `IMP-${Math.floor(1000 + Math.random() * 9000)}`,
          tier: 'Cliente Cadastrado',
          points: 0,
          joinedDate: new Intl.DateTimeFormat('pt-BR', {
            month: 'long',
            year: 'numeric',
          }).format(new Date()),
        };

    setRegisteredClients((prev) => {
      const matches = (c: ClientUser) =>
        c.id === baseRecord.id ||
        c.id === resolvedId ||
        (baseRecord.phone && phonesMatch(c.phone, baseRecord.phone)) ||
        Boolean(baseRecord.email && c.email && c.email.trim().toLowerCase() === baseRecord.email.trim().toLowerCase());
      if (prev.some(matches)) {
        return prev.map((c) => (matches(c) ? { ...c, ...baseRecord, password: trimmed } : c));
      }
      return [{ ...baseRecord, id: resolvedId }, ...prev];
    });

    const curr = currentUserRef.current;
    if (
      curr &&
      (curr.id === baseRecord.id ||
        curr.id === resolvedId ||
        (baseRecord.phone && phonesMatch(curr.phone, baseRecord.phone)) ||
        Boolean(baseRecord.email && curr.email && curr.email.trim().toLowerCase() === baseRecord.email.trim().toLowerCase()))
    ) {
      setCurrentUser((prev) => (prev ? { ...prev, password: trimmed } : prev));
    }

    const cloudRes = await adminResetClientPasswordInCloud(baseRecord, trimmed, barbersRef.current);
    if (!cloudRes.ok) {
      return {
        ok: true,
        error: `Senha salva localmente; nuvem avisou: ${cloudRes.error || 'verifique a conexão Google do ADM.'}`,
      };
    }
    return { ok: true };
  };

  const handleLogoutClient = () => {
    setCurrentUser(null);
    if (auth.currentUser) {
      signOutFirebase().catch(() => {});
    }
    try {
      localStorage.removeItem('imperial_active_vip_plan');
    } catch {
      // Ignore storage failures
    }
  };

  const handleBookingConfirmed = (appt: Appointment) => {
    if (!currentUser) {
      handleOpenAuthModal('client-register', 'booking');
      return;
    }
    const resolvedClientId = resolveActiveClientCloudId(currentUser) || getClientPrimaryCloudId(currentUser);
    const normalizedClient: ClientUser = { ...currentUser, id: resolvedClientId };
    const slotKey = makeBookedSlotKey(appt.barberId, appt.date, appt.time);
    setAppointments((prev) => [appt, ...prev]);
    setCloudBookedSlotKeys((prev) => (prev.includes(slotKey) ? prev : [...prev, slotKey]));
    setConfirmedAppointment(appt);

    // Create live call notification for the designated master barber
    const paymentSummary = getWhatsAppPaymentSummaryLines(appt);
    const newNotif: BarberNotification = {
      id: `notif-${Date.now()}`,
      barberId: appt.barberId,
      appointmentId: appt.id,
      clientName: appt.clientName,
      clientPhone: appt.clientPhone,
      serviceName: appt.serviceName,
      date: appt.date,
      dateFormatted: appt.dateFormatted,
      time: appt.time,
      price: appt.price,
      clientPaymentChoice: appt.clientPaymentChoice,
      paymentSummary: paymentSummary.statusLabel,
      read: false,
      createdAt: new Date().toISOString()
    };

    setNotifications((prev) => [newNotif, ...prev]);
    setLiveCallToast(newNotif);

    // Play real audio chime so the chosen professional/system receives the alert with sound
    playNotificationChime();

    // Auto-dismiss floating toast after 12 seconds
    setTimeout(() => {
      setLiveCallToast((curr) => (curr?.id === newNotif.id ? null : curr));
    }, 12000);

    // Accrue loyalty points to client user and sync with registeredClients list
    const earnedPoints = Math.round(appt.price);
    setCurrentUser((prev) =>
      prev
        ? {
            ...prev,
            id: resolvedClientId,
            points: prev.points + earnedPoints
          }
        : prev
    );
    setRegisteredClients((prev) =>
      prev.map((c) =>
        c.id === resolvedClientId ||
        c.id === currentUser.id ||
        phonesMatch(c.phone, currentUser.phone) ||
        c.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase()
          ? { ...c, points: (c.points || 0) + earnedPoints }
          : c
      )
    );

    createAppointmentInCloud(appt, barbersRef.current, normalizedClient).catch((err) =>
      console.warn('Erro ao salvar agendamento na nuvem:', err)
    );
    createNotificationInCloud(newNotif, barbersRef.current, resolvedClientId).catch((err) =>
      console.warn('Erro ao enviar chamada na nuvem:', err)
    );
    updateBookedSlotInCloud(slotKey, 'add').catch((err) =>
      console.warn('Erro ao travar horário na nuvem:', err)
    );
    if (earnedPoints > 0) {
      incrementClientPointsInCloud(resolvedClientId, earnedPoints).catch((err) =>
        console.warn('Erro ao somar pontos na nuvem:', err)
      );
    }
  };

  const handleRequireAuthForBooking = (intent?: {
    serviceId?: string;
    barberId?: string;
    date?: string;
    time?: string;
  }) => {
    pendingBookingIntentRef.current = intent || {};
    handleOpenAuthModal('client-login', 'booking');
  };

  const handleStartBooking = () => {
    if (!currentUser) {
      handleRequireAuthForBooking({});
      return;
    }
    setCurrentTab('booking');
    scrollToBookingInstant();
  };

  const handleSelectBarberForBooking = (barberId: string) => {
    if (!currentUser) {
      handleRequireAuthForBooking({ barberId });
      return;
    }
    setPreselectedBarberId(barberId);
    setPreselectedDate(undefined);
    setPreselectedTime(undefined);
    setPreselectNonce((n) => n + 1);
    setCurrentTab('booking');
    scrollToBookingInstant();
  };

  const handleSelectServiceForBooking = (serviceId: string) => {
    if (!currentUser) {
      handleRequireAuthForBooking({ serviceId });
      return;
    }
    setPreselectedServiceId(serviceId);
    setPreselectedDate(undefined);
    setPreselectedTime(undefined);
    setPreselectNonce((n) => n + 1);
    setCurrentTab('booking');
    scrollToBookingInstant();
  };

  const handleBookWithStyle = (styleTitle: string, barberName?: string) => {
    const foundBarber = barberName
      ? barbers.find((b) => barberName.includes(b.name.split(' ')[0]))
      : undefined;
    const matchedSvc = styleTitle.toLowerCase().includes('barba')
      ? services.find((s) => s.category === 'Barba')
      : services.find((s) => s.category === 'Cortes');

    if (!currentUser) {
      handleRequireAuthForBooking({
        serviceId: matchedSvc?.id,
        barberId: foundBarber?.id,
      });
      return;
    }
    if (foundBarber) setPreselectedBarberId(foundBarber.id);
    if (matchedSvc) setPreselectedServiceId(matchedSvc.id);
    setPreselectedDate(undefined);
    setPreselectedTime(undefined);
    setPreselectNonce((n) => n + 1);
    setCurrentTab('booking');
    scrollToBookingInstant();
  };

  const handleAddGalleryItem = (newItem: GalleryItem) => {
    if (newItem.clientName || newItem.clientPhone) {
      handleSendClientPhoto({
        id: newItem.id,
        ownerUid: '',
        clientName: newItem.clientName || 'Cliente',
        clientPhone: newItem.clientPhone || '',
        barberName: newItem.barberName,
        title: newItem.title,
        imageUrl: newItem.imageUrl,
      });
      return;
    }
    const nextGallery = [newItem, ...latestCatalogRef.current.galleryItems];
    latestCatalogRef.current = { ...latestCatalogRef.current, galleryItems: nextGallery };
    setGalleryItems(nextGallery);
    if (isBootstrappedAdminEmail(auth.currentUser?.email)) {
      trackCloudSave(() => savePublicGalleryToCloud(nextGallery));
    }
  };

  const handleCancelAppointment = (id: string) => {
    const target = appointmentsRef.current.find((a) => a.id === id);
    const clientOwnerId = resolveActiveClientCloudId(currentUserRef.current);
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'cancelled' } : a))
    );
    if (target) {
      const slotKey = makeBookedSlotKey(target.barberId, target.date, target.time);
      setCloudBookedSlotKeys((prev) => prev.filter((k) => k !== slotKey));
      updateBookedSlotInCloud(slotKey, 'remove').catch(() => {});
    }
    updateAppointmentFieldsInCloud(id, { status: 'cancelled' }, clientOwnerId).catch((err) =>
      console.warn('Erro ao cancelar na nuvem:', err)
    );
  };

  const handleRateAppointment = (appointmentId: string, rating: number, review: string) => {
    const reviewedAt = new Date().toISOString();
    const clientOwnerId = resolveActiveClientCloudId(currentUserRef.current);
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              clientRating: rating,
              clientReview: review,
              reviewedAt
            }
          : a
      )
    );
    updateAppointmentFieldsInCloud(
      appointmentId,
      {
        clientRating: rating,
        clientReview: review,
        reviewedAt,
      },
      clientOwnerId
    ).catch((err) => console.warn('Erro ao salvar avaliação na nuvem:', err));
  };

  const handleRebookAppointment = (pastAppt: Appointment) => {
    if (!currentUser) {
      handleRequireAuthForBooking({
        serviceId: pastAppt.serviceId,
        barberId: pastAppt.barberId,
      });
      return;
    }
    setPreselectedServiceId(pastAppt.serviceId);
    setPreselectedBarberId(pastAppt.barberId);
    setPreselectedDate(undefined);
    setPreselectedTime(undefined);
    setPreselectNonce((n) => n + 1);
    setCurrentTab('booking');
    scrollToBookingInstant();
  };

  const handleBookSlotFromSchedule = (barberId: string, date: string, time: string) => {
    if (!currentUser) {
      handleRequireAuthForBooking({ barberId, date, time });
      return;
    }
    setPreselectedBarberId(barberId);
    setPreselectedDate(date);
    setPreselectedTime(time);
    setPreselectNonce((n) => n + 1);
    setCurrentTab('booking');
    scrollToBookingInstant();
  };

  const handleActivateVipSubscription = (sub: Omit<VipSubscriber, 'id' | 'startedAt'>): boolean => {
    const hasValidPhone = Boolean(currentUser && currentUser.phone.replace(/\D/g, '').length >= 8);
    const hasValidEmail = Boolean(currentUser && currentUser.email && currentUser.email.includes('@'));
    if (!currentUser || !currentUser.name.trim() || (!hasValidPhone && !hasValidEmail)) {
      return false;
    }

    const isClientKnown =
      isRegisteredClientMatch(sub.clientName, sub.clientPhone, registeredClients, appointments) ||
      phonesMatch(currentUser.phone, sub.clientPhone) ||
      Boolean(hasValidEmail && currentUser.email?.trim().toLowerCase() === sub.clientPhone.trim().toLowerCase());

    if (!isClientKnown) {
      return false;
    }

    const cleanPhone = (sub.clientPhone || '').replace(/\D/g, '');
    const removedSubs = vipSubscribers.filter((existing) => {
      const eClean = (existing.clientPhone || '').replace(/\D/g, '');
      const samePhone = Boolean(cleanPhone && eClean && (eClean === cleanPhone || eClean.slice(-8) === cleanPhone.slice(-8)));
      const sameName = !cleanPhone && existing.clientName.trim().toLowerCase() === sub.clientName.trim().toLowerCase();
      return samePhone || sameName;
    });
    const filtered = vipSubscribers.filter((existing) => !removedSubs.some((r) => r.id === existing.id));
    const created: VipSubscriber = {
      id: `vip-sub-${Date.now()}`,
      startedAt: new Date().toISOString().split('T')[0],
      clientEmail: sub.clientEmail || currentUser.email,
      paymentMethod: sub.paymentMethod || 'pix',
      ...sub
    };
    const resolvedClientId = resolveActiveClientCloudId(currentUser);
    setVipSubscribers([created, ...filtered]);
    setCurrentUser((prev) => (prev ? { ...prev, tier: planIdToClientTier(created.planId) } : prev));
    createVipSubscriberInCloud(created, barbersRef.current, resolvedClientId).catch((err) =>
      console.warn('Erro ao salvar assinatura VIP na nuvem:', err)
    );
    return true;
  };

  // Cloud sync wrappers for Admin & Barber actions
  const handleSyncAppointmentsChange = (nextAppts: Appointment[]) => {
    const prevMap = new Map(appointmentsRef.current.map((a) => [a.id, a]));
    setAppointments(nextAppts);

    const keysToUnlock = new Set<string>();
    for (const next of nextAppts) {
      const prev = prevMap.get(next.id);
      if (prev && next.status === 'cancelled' && prev.status !== 'cancelled') {
        keysToUnlock.add(makeBookedSlotKey(next.barberId, next.date, next.time));
      }
    }
    if (keysToUnlock.size > 0) {
      setCloudBookedSlotKeys((prev) => prev.filter((k) => !keysToUnlock.has(k)));
    }

    if (!auth.currentUser?.emailVerified) return;

    for (const next of nextAppts) {
      const prev = prevMap.get(next.id);
      if (!prev) continue;
      const diff: Record<string, unknown> = {};
      if (next.status !== prev.status) diff.status = next.status;
      if (next.paymentStatus !== prev.paymentStatus) diff.paymentStatus = next.paymentStatus;
      if (next.pixStatus !== prev.pixStatus) diff.pixStatus = next.pixStatus;
      if (next.clientPaymentChoice !== prev.clientPaymentChoice) {
        diff.clientPaymentChoice = next.clientPaymentChoice;
      }
      if (JSON.stringify(next.resultPhotos || []) !== JSON.stringify(prev.resultPhotos || [])) {
        diff.resultPhotos = next.resultPhotos || [];
      }
      if (Object.keys(diff).length > 0) {
        updateAppointmentFieldsInCloud(next.id, diff).catch((err) =>
          console.warn('Erro ao atualizar agendamento na nuvem:', err)
        );
      }
      if (next.status === 'cancelled' && prev.status !== 'cancelled') {
        updateBookedSlotInCloud(
          makeBookedSlotKey(next.barberId, next.date, next.time),
          'remove'
        ).catch(() => {});
      }
    }
  };

  const handleSyncNotificationsChange = (nextNotifs: BarberNotification[]) => {
    const prevMap = new Map(notificationsRef.current.map((n) => [n.id, n]));
    setNotifications(nextNotifs);
    if (!auth.currentUser?.emailVerified) return;
    for (const n of nextNotifs) {
      const prev = prevMap.get(n.id);
      if (n.read && (!prev || !prev.read)) {
        markNotificationReadInCloud(n.id).catch(() => {});
      }
    }
  };

  const handleSyncBlockedClientsChange = (nextBlocked: BlockedClient[]) => {
    const prevList = blockedClientsRef.current;
    setBlockedClients(nextBlocked);
    if (!auth.currentUser?.emailVerified) return;

    const nextIds = new Set(nextBlocked.map((b) => b.id));
    for (const item of nextBlocked) {
      const prev = prevList.find((p) => p.id === item.id);
      if (!prev || JSON.stringify(prev) !== JSON.stringify(item)) {
        upsertBlockedClientInCloud(item, barbersRef.current).catch((err) =>
          console.warn('Erro ao salvar bloqueio na nuvem:', err)
        );
      }
    }
    for (const old of prevList) {
      if (!nextIds.has(old.id)) {
        removeBlockedClientInCloud(old.id).catch((err) =>
          console.warn('Erro ao remover bloqueio na nuvem:', err)
        );
      }
    }
  };

  const handleSyncVipSubscribersChange = (nextSubs: VipSubscriber[]) => {
    const prevList = vipSubscribersRef.current;
    const prevMap = new Map(prevList.map((s) => [s.id, s]));
    const nextMap = new Map(nextSubs.map((s) => [s.id, s]));
    setVipSubscribers(nextSubs);

    // Immediately reflect tier updates locally for registeredClients & currentUser
    setRegisteredClients((prev) =>
      prev.map((c) => {
        const activeSub =
          findClientVipSubscription(c.name, c.phone, nextSubs) ||
          nextSubs.find(
            (s) =>
              s.status === 'active' &&
              Boolean(s.clientEmail && c.email && s.clientEmail.trim().toLowerCase() === c.email.trim().toLowerCase())
          );
        const nextTier = activeSub ? planIdToClientTier(activeSub.planId) : 'Cliente Cadastrado';
        return c.tier !== nextTier ? { ...c, tier: nextTier } : c;
      })
    );
    const curr = currentUserRef.current;
    if (curr) {
      const activeForCurr =
        findClientVipSubscription(curr.name, curr.phone, nextSubs) ||
        nextSubs.find(
          (s) =>
            s.status === 'active' &&
            Boolean(s.clientEmail && curr.email && s.clientEmail.trim().toLowerCase() === curr.email.trim().toLowerCase())
        );
      const nextCurrTier = activeForCurr ? planIdToClientTier(activeForCurr.planId) : 'Cliente Cadastrado';
      if (curr.tier !== nextCurrTier) {
        setCurrentUser((prev) => (prev ? { ...prev, tier: nextCurrTier } : prev));
      }
    }

    if (!auth.currentUser?.emailVerified) return;

    (async () => {
      // 1. Delete subscribers removed by Admin ("Tirar VIP" or replaced plan)
      for (const oldSub of prevList) {
        if (!nextMap.has(oldSub.id)) {
          await deleteVipSubscriberInCloud(oldSub.id);
          const stillHasActive = findClientVipSubscription(oldSub.clientName, oldSub.clientPhone, nextSubs);
          if (!stillHasActive && isBootstrappedAdminEmail(auth.currentUser?.email)) {
            const identity = await resolveClientCloudIdentity({
              phone: oldSub.clientPhone,
              name: oldSub.clientName,
              email: oldSub.clientEmail,
              registeredClients: registeredClientsRef.current,
            });
            if (identity.ownerUid) {
              await updateClientTierInCloud(identity.ownerUid, 'Cliente Cadastrado');
            }
          }
        }
      }

      // 2. Create or update active/modified VIP subscribers in cloud & sync client tier
      for (const sub of nextSubs) {
        const prev = prevMap.get(sub.id);
        const identity = await resolveClientCloudIdentity({
          phone: sub.clientPhone,
          name: sub.clientName,
          email: sub.clientEmail,
          registeredClients: registeredClientsRef.current,
        });
        const resolvedEmail = (sub.clientEmail || identity.email || '').trim().toLowerCase() || undefined;
        const enrichedSub: VipSubscriber = {
          ...sub,
          ...(resolvedEmail ? { clientEmail: resolvedEmail } : {}),
        };

        if (!prev) {
          await createVipSubscriberInCloud(enrichedSub, barbersRef.current, identity.ownerUid);
        } else if (
          prev.planId !== sub.planId ||
          prev.status !== sub.status ||
          prev.validUntil !== sub.validUntil ||
          prev.notes !== sub.notes ||
          prev.paymentMethod !== sub.paymentMethod ||
          prev.clientName !== sub.clientName ||
          prev.clientPhone !== sub.clientPhone ||
          prev.clientEmail !== resolvedEmail
        ) {
          await updateVipSubscriberInCloud(sub.id, {
            planId: sub.planId,
            status: sub.status,
            validUntil: sub.validUntil,
            paymentMethod: sub.paymentMethod,
            notes: sub.notes,
            clientName: sub.clientName,
            clientPhone: sub.clientPhone,
            clientEmail: resolvedEmail,
            ...(identity.ownerUid && isBootstrappedAdminEmail(auth.currentUser?.email)
              ? { ownerUid: identity.ownerUid }
              : {}),
          });
        }

        if (identity.ownerUid && isBootstrappedAdminEmail(auth.currentUser?.email)) {
          const targetTier = sub.status === 'active' ? planIdToClientTier(sub.planId) : 'Cliente Cadastrado';
          await updateClientTierInCloud(identity.ownerUid, targetTier);
        }
      }
    })().catch((err) => console.warn('Erro ao sincronizar Clube VIP na nuvem:', err));
  };

  const handleSendClientPhoto = (photo: {
    id: string;
    ownerUid: string;
    clientName: string;
    clientPhone: string;
    barberName: string;
    title: string;
    imageUrl: string;
  }) => {
    const matchedClient = registeredClientsRef.current.find(
      (c) =>
        (photo.clientPhone && phonesMatch(c.phone, photo.clientPhone)) ||
        (photo.clientName && c.name.trim().toLowerCase() === photo.clientName.trim().toLowerCase())
    );
    const resolvedOwnerUid =
      matchedClient?.id || photo.ownerUid.replace(/^cust-reg-/, '') || auth.currentUser?.uid || 'client';

    const localItem: GalleryItem = {
      id: photo.id,
      title: photo.title,
      category: 'fade',
      barberName: photo.barberName,
      technique: 'Atendimento em Salão',
      description: `Foto enviada para ${photo.clientName}`,
      imageUrl: photo.imageUrl,
      likesCount: 0,
      tags: ['Perfil do Cliente'],
      clientName: photo.clientName,
      clientPhone: photo.clientPhone,
    };
    setCloudClientPhotos((prev) => [localItem, ...prev.filter((p) => p.id !== localItem.id)]);

    if (auth.currentUser?.emailVerified) {
      createClientPhotoInCloud({
        ...photo,
        ownerUid: resolvedOwnerUid,
        barbers: barbersRef.current,
      }).catch((err) => console.warn('Erro ao enviar foto do cliente na nuvem:', err));
    }
  };

  // Admin catalog & schedule cloud persistence wrappers
  const trackCloudSave = async (op: () => Promise<CloudSaveResult>) => {
    if (!isBootstrappedAdminEmail(auth.currentUser?.email) || !auth.currentUser?.emailVerified) {
      setCloudSyncStatus('error');
      setCloudSyncError('Conecte sua conta Google de proprietário (jackson.tcrx@gmail.com) para gravar na nuvem.');
      return;
    }
    setCloudSyncStatus('saving');
    setCloudSyncError(null);
    const res = await op();
    if (res.ok) {
      setCloudSyncStatus('saved');
      setCloudSyncError(null);
    } else {
      setCloudSyncStatus('error');
      setCloudSyncError(res.error || 'Falha ao sincronizar na nuvem. Verifique sua internet.');
    }
  };

  const syncCatalogMetaPatch = (patch: Partial<typeof latestCatalogRef.current>) => {
    const merged = { ...latestCatalogRef.current, ...patch };
    latestCatalogRef.current = merged;
    trackCloudSave(() => savePublicCatalogToCloud(merged));
  };

  const handleForceSyncAllToCloud = async () => {
    if (!isBootstrappedAdminEmail(auth.currentUser?.email) || !auth.currentUser?.emailVerified) {
      setCloudSyncStatus('error');
      setCloudSyncError('Conecte sua conta Google de proprietário para sincronizar tudo na nuvem.');
      return;
    }
    setCloudSyncStatus('saving');
    setCloudSyncError(null);
    const snap = latestCatalogRef.current;
    const results = await Promise.all([
      savePublicCatalogToCloud(snap),
      savePublicServicesToCloud(snap.services),
      savePublicGalleryToCloud(snap.galleryItems),
      savePublicCoursesToCloud(snap.courses),
      savePublicPixToCloud(snap.pixConfig),
      savePublicScheduleToCloud(latestScheduleRef.current),
    ]);
    const failed = results.find((r) => !r.ok);
    if (failed) {
      setCloudSyncStatus('error');
      setCloudSyncError(failed.error || 'Erro ao sincronizar um dos itens na nuvem.');
    } else {
      setCloudSyncStatus('saved');
      setCloudSyncError(null);
    }
  };

  const handleAdminUpdateServices = (next: Service[]) => {
    latestCatalogRef.current = { ...latestCatalogRef.current, services: next };
    setServices(next);
    trackCloudSave(() => savePublicServicesToCloud(next));
  };
  const handleAdminUpdateBarbers = (next: Barber[]) => {
    setBarbers(next);
    syncCatalogMetaPatch({ barbers: next });
  };
  const handleAdminUpdateCourses = (next: Course[]) => {
    latestCatalogRef.current = { ...latestCatalogRef.current, courses: next };
    setCourses(next);
    trackCloudSave(() => savePublicCoursesToCloud(next));
  };
  const handleAdminUpdateGallery = (next: GalleryItem[]) => {
    latestCatalogRef.current = { ...latestCatalogRef.current, galleryItems: next };
    setGalleryItems(next);
    trackCloudSave(() => savePublicGalleryToCloud(next));
  };
  const handleAdminUpdateAtelierConfig = (next: AtelierConfig) => {
    setAtelierConfig(next);
    syncCatalogMetaPatch({ atelierConfig: next });
  };
  const handleAdminUpdateRewards = (next: Reward[]) => {
    setRewards(next);
    syncCatalogMetaPatch({ rewards: next });
  };
  const handleAdminUpdateVipConfig = (next: VipClubConfig) => {
    setVipConfig(next);
    syncCatalogMetaPatch({ vipConfig: next });
  };
  const handleAdminUpdatePixConfig = (next: PixConfig) => {
    latestCatalogRef.current = { ...latestCatalogRef.current, pixConfig: next };
    setPixConfig(next);
    trackCloudSave(() => savePublicPixToCloud(next));
  };
  const handleAdminUpdateSpecialties = (next: SpecialtyCategory[]) => {
    setSpecialties(next);
    syncCatalogMetaPatch({ specialties: next });
  };

  const handleUpdateBlockedSlotsSync = (next: BlockedSlot[]) => {
    const nextSchedule = { ...latestScheduleRef.current, blockedSlots: next };
    latestScheduleRef.current = nextSchedule;
    setBlockedSlots(next);
    if (isBootstrappedAdminEmail(auth.currentUser?.email)) {
      trackCloudSave(() => savePublicScheduleToCloud(nextSchedule));
    }
  };

  const handleAdminUpdateBaseTimeSlots = (next: string[]) => {
    const nextSchedule = { ...latestScheduleRef.current, baseTimeSlots: next };
    latestScheduleRef.current = nextSchedule;
    setBaseTimeSlots(next);
    if (isBootstrappedAdminEmail(auth.currentUser?.email)) {
      trackCloudSave(() => savePublicScheduleToCloud(nextSchedule));
    }
  };

  const handleResetDefaults = () => {
    setServices(SERVICES_CATALOG);
    setBarbers(MASTER_BARBERS);
    setCourses(INITIAL_COURSES);
    setGalleryItems(INITIAL_GALLERY);
    setAtelierConfig(INITIAL_ATELIER_CONFIG);
    setBlockedSlots(INITIAL_BLOCKED_SLOTS);
    setBaseTimeSlots(DEFAULT_BASE_TIME_SLOTS);
    setRewards(REWARDS_CATALOG);
    setVipConfig(INITIAL_VIP_CONFIG);
    latestCatalogRef.current = {
      atelierConfig: INITIAL_ATELIER_CONFIG,
      services: SERVICES_CATALOG,
      barbers: MASTER_BARBERS,
      courses: INITIAL_COURSES,
      galleryItems: INITIAL_GALLERY,
      vipConfig: INITIAL_VIP_CONFIG,
      pixConfig,
      rewards: REWARDS_CATALOG,
      specialties,
    };
    latestScheduleRef.current = {
      baseTimeSlots: DEFAULT_BASE_TIME_SLOTS,
      blockedSlots: INITIAL_BLOCKED_SLOTS,
      bookedSlotKeys: cloudBookedSlotKeys,
    };
    if (isBootstrappedAdminEmail(auth.currentUser?.email)) {
      handleForceSyncAllToCloud().catch(() => {});
    }
    try {
      localStorage.removeItem('imperial_services');
      localStorage.removeItem('imperial_barbers');
      localStorage.removeItem('imperial_courses');
      localStorage.removeItem('imperial_gallery');
      localStorage.removeItem('imperial_config');
      localStorage.removeItem('imperial_blocked_slots');
      localStorage.removeItem('imperial_base_slots');
      localStorage.removeItem('imperial_rewards');
      localStorage.removeItem('imperial_vip_config');
    } catch (e) {
      console.warn(e);
    }
  };

  const renderLiveCallToast = () => (
    <AnimatePresence>
      {liveCallToast && !(confirmedAppointment && userRole === 'client') && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ duration: 0.25 }}
          className="fixed bottom-20 md:bottom-6 left-3 right-3 sm:left-auto sm:right-6 z-50 sm:max-w-sm sm:w-full bg-[#121f15] border border-[#25D366]/50 rounded-2xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-md"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#25D366]/20 border border-[#25D366]/40 flex items-center justify-center text-[#25D366] shrink-0 animate-bounce">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#25D366]"></span>
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#86efac]">
                    Nova Chamada de Horário!
                  </span>
                </div>
                <h4 className="text-sm font-black text-[#F3F4F6] leading-tight">
                  {liveCallToast.clientName}
                </h4>
                <p className="text-xs text-[#A7F3D0]/80">
                  {liveCallToast.serviceName} · {liveCallToast.dateFormatted} às {liveCallToast.time}
                </p>
                {liveCallToast.paymentSummary && (
                  <span className="text-[10px] font-bold text-[#FBBF24] block mt-0.5">
                    {liveCallToast.paymentSummary}
                  </span>
                )}
                {(() => {
                  const targetBarber = barbers.find((b) => b.id === liveCallToast.barberId);
                  return targetBarber ? (
                    <span className="text-[10px] text-[#25D366] font-mono font-bold block mt-0.5">
                      Profissional: {targetBarber.name} ({targetBarber.phone || '(21) 97425-6339'})
                    </span>
                  ) : null;
                })()}
              </div>
            </div>
            <button
              onClick={() => setLiveCallToast(null)}
              className="text-[#A7F3D0]/60 hover:text-[#F3F4F6] p-1 rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/[0.08] flex flex-col gap-2">
            {(() => {
              const targetBarber = barbers.find((b) => b.id === liveCallToast.barberId) || loggedBarber;
              const targetPhone =
                userRole === 'admin' || userRole === 'barber'
                  ? liveCallToast.clientPhone || targetBarber?.phone || atelierConfig.mainWhatsApp || '(21) 97425-6339'
                  : targetBarber?.phone || atelierConfig.mainWhatsApp || '(21) 97425-6339';
              const matchingToastAppt = appointments.find((a) => a.id === liveCallToast.appointmentId);
              const whatsappUrl =
                userRole === 'admin' || userRole === 'barber'
                  ? `https://wa.me/${(() => {
                      const d = (liveCallToast.clientPhone || '').replace(/\D/g, '');
                      return d.length <= 11 ? `55${d}` : d;
                    })()}?text=${encodeURIComponent(
                      `Olá ${liveCallToast.clientName}! Recebemos seu agendamento na Barbearia IMPERADOR (${liveCallToast.serviceName}) para ${liveCallToast.dateFormatted} às ${liveCallToast.time}. Qualquer dúvida estamos à disposição!`
                    )}`
                  : formatBarberWhatsAppUrl(targetPhone, {
                      ...liveCallToast,
                      ...(matchingToastAppt
                        ? {
                            paymentMethod: matchingToastAppt.paymentMethod,
                            paymentType: matchingToastAppt.paymentType,
                            pixAmount: matchingToastAppt.pixAmount,
                            pixStatus: matchingToastAppt.pixStatus,
                            paymentStatus: matchingToastAppt.paymentStatus,
                            clientPaymentChoice: matchingToastAppt.clientPaymentChoice,
                            coveredByVipPlan: matchingToastAppt.coveredByVipPlan,
                            specialDateFee: matchingToastAppt.specialDateFee,
                            baseServicePrice: matchingToastAppt.baseServicePrice,
                          }
                        : {}),
                      barberName: targetBarber?.name || 'Barbeiro Designado'
                    });
              return (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 px-3 bg-[#25D366] hover:bg-[#20ba59] active:scale-[0.98] text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-lg text-center transition-all shadow-md flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5 fill-current" />
                  <span>
                    {userRole === 'admin' || userRole === 'barber'
                      ? `Responder ${liveCallToast.clientName.split(' ')[0]} no WhatsApp`
                      : `Confirmar no WhatsApp de ${targetBarber?.name?.split(' ')[0] || 'Barbeiro'}`}
                  </span>
                </a>
              );
            })()}

            <div className="flex items-center gap-2">
              {userRole === 'client' ? (
                <button
                  onClick={() => {
                    setLiveCallToast(null);
                    if (loggedBarber && loggedBarber.id === liveCallToast.barberId) {
                      setUserRole('barber');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    } else {
                      handleOpenAuthModal('barber-login');
                    }
                  }}
                  className="flex-1 py-1.5 px-3 bg-[#1D2125] hover:bg-[#25282c] text-[#F3F4F6] font-bold text-[11px] rounded-lg text-center transition-colors border border-white/10 flex items-center justify-center gap-1.5"
                >
                  <Scissors className="w-3 h-3 text-[#F59E0B]" />
                  <span>Área do Barbeiro (Requer PIN)</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    const updated = notifications.map((n) =>
                      n.id === liveCallToast.id ? { ...n, read: true } : n
                    );
                    handleSyncNotificationsChange(updated);
                    setLiveCallToast(null);
                  }}
                  className="flex-1 py-1.5 px-3 bg-[#1D2125] hover:bg-[#25282c] text-[#86efac] font-bold text-[11px] rounded-lg text-center transition-colors border border-[#25D366]/30 flex items-center justify-center gap-1.5"
                >
                  <Check className="w-3 h-3" />
                  <span>Marcar como Lida</span>
                </button>
              )}
              <button
                onClick={() => setLiveCallToast(null)}
                className="py-1.5 px-3 bg-[#121314] hover:bg-[#181a1c] text-[#9CA3AF] text-[11px] rounded-lg transition-colors border border-white/10"
              >
                Fechar
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // =========================================================================
  // ROLE 1: DEDICATED ADMIN PORTAL (VERIFIED OWNER FIREBASE AUTH ONLY)
  // =========================================================================
  if (
    userRole === 'admin' &&
    firebaseUser &&
    firebaseUser.emailVerified &&
    isBootstrappedAdminEmail(firebaseUser.email)
  ) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0C0D0E] flex items-center justify-center"><PortalLoadingFallback /></div>}>
        <AdminPortalScreen
          onExitAdmin={() => {
            setUserRole('client');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          services={services}
          onUpdateServices={handleAdminUpdateServices}
          barbers={barbers}
          onUpdateBarbers={handleAdminUpdateBarbers}
          courses={courses}
          onUpdateCourses={handleAdminUpdateCourses}
          galleryItems={galleryItems}
          onUpdateGallery={handleAdminUpdateGallery}
          atelierConfig={atelierConfig}
          onUpdateAtelierConfig={handleAdminUpdateAtelierConfig}
          blockedSlots={blockedSlots}
          bookedSlotKeys={cloudBookedSlotKeys}
          onUpdateBlockedSlots={handleUpdateBlockedSlotsSync}
          baseTimeSlots={baseTimeSlots}
          onUpdateBaseTimeSlots={handleAdminUpdateBaseTimeSlots}
          appointments={appointments}
          onCancelAppointment={handleCancelAppointment}
          onUpdateAppointments={handleSyncAppointmentsChange}
          notifications={notifications}
          onUpdateNotifications={handleSyncNotificationsChange}
          rewards={rewards}
          onUpdateRewards={handleAdminUpdateRewards}
          vipConfig={vipConfig}
          onUpdateVipConfig={handleAdminUpdateVipConfig}
          onResetDefaults={handleResetDefaults}
          initialTab={adminInitialTab}
          pixConfig={pixConfig}
          onUpdatePixConfig={handleAdminUpdatePixConfig}
          specialties={specialties}
          onUpdateSpecialties={handleAdminUpdateSpecialties}
          blockedClients={blockedClients}
          onUpdateBlockedClients={handleSyncBlockedClientsChange}
          vipSubscribers={vipSubscribers}
          onUpdateVipSubscribers={handleSyncVipSubscribersChange}
          registeredClients={registeredClients}
          onUpdateClientPassword={handleAdminUpdateClientPassword}
          onSendClientPhoto={handleSendClientPhoto}
          onOpenSharePhones={() => setIsShareModalOpen(true)}
          isCloudAdminConnected={Boolean(
            firebaseUser && firebaseUser.emailVerified && isBootstrappedAdminEmail(firebaseUser.email)
          )}
          cloudSyncStatus={cloudSyncStatus}
          cloudSyncError={cloudSyncError}
          onForceSyncAllToCloud={handleForceSyncAllToCloud}
        />
        {renderLiveCallToast()}
        {isShareModalOpen && (
          <SharePhonesModal
            isOpen={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
            brandName={atelierConfig.name}
          />
        )}
      </Suspense>
    );
  }

  // =========================================================================
  // ROLE 2: DEDICATED MASTER BARBER PORTAL (LIVE CALL NOTIFICATIONS & SCHEDULE)
  // =========================================================================
  if (userRole === 'barber' && loggedBarber) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0C0D0E] flex items-center justify-center"><PortalLoadingFallback /></div>}>
        <BarberPortalScreen
          currentBarber={loggedBarber}
          onExit={() => {
            setLoggedBarber(null);
            setUserRole('client');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          appointments={appointments}
          onUpdateAppointments={handleSyncAppointmentsChange}
          notifications={notifications}
          onUpdateNotifications={handleSyncNotificationsChange}
          blockedSlots={blockedSlots}
          bookedSlotKeys={cloudBookedSlotKeys}
          onUpdateBlockedSlots={handleUpdateBlockedSlotsSync}
          baseTimeSlots={baseTimeSlots}
          blockedClients={blockedClients}
          onUpdateBlockedClients={handleSyncBlockedClientsChange}
          vipSubscribers={vipSubscribers}
          onUpdateVipSubscribers={handleSyncVipSubscribersChange}
          vipConfig={vipConfig}
          registeredClients={registeredClients}
          galleryItems={mergedGalleryItems}
          onAddGalleryItem={handleAddGalleryItem}
          onSendClientPhoto={handleSendClientPhoto}
          onOpenShareModal={() => setIsShareModalOpen(true)}
          isCloudConnected={Boolean(firebaseUser?.emailVerified)}
        />
        {renderLiveCallToast()}
        {isShareModalOpen && (
          <SharePhonesModal
            isOpen={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
            brandName={atelierConfig.name}
          />
        )}
      </Suspense>
    );
  }

  const activeClientVipSubscriber = currentUser
    ? vipSubscribers.find(
        (s) =>
          s.status === 'active' &&
          (phonesMatch(s.clientPhone, currentUser.phone) ||
            Boolean(s.clientEmail && currentUser.email && s.clientEmail.trim().toLowerCase() === currentUser.email.trim().toLowerCase()) ||
            s.clientName.trim().toLowerCase() === currentUser.name.trim().toLowerCase())
      ) || null
    : null;

  const clientStatusLabel = activeClientVipSubscriber
    ? `VIP ${activeClientVipSubscriber.planId.toUpperCase()}`
    : 'Cliente Cadastrado';

  // =========================================================================
  // ROLE 3: CLIENT VIEW (PUBLIC LUXURY BARBERSHOP & BOOKING SYSTEM)
  // =========================================================================
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#0C0D0E] text-[#E3E2E3] flex flex-col font-sans selection:bg-[#F59E0B]/30 selection:text-[#FFC174] pb-20 md:pb-0">
      {/* Top Bar Client Navigation with Direct ADM Entrance */}
      <Header
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setCurrentTab(tab);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        isMobileFrame={isMobileFrame}
        onToggleFrame={() => setIsMobileFrame(!isMobileFrame)}
        onStartBooking={handleStartBooking}
        onOpenAdmin={() => handleOpenAdminWithTab('agendamentos')}
        brandName={atelierConfig.name}
        currentUser={currentUser}
        clientStatusLabel={clientStatusLabel}
        loggedBarber={loggedBarber}
        userRole={userRole}
        unreadNotificationsCount={notifications.filter((n) => !n.read).length}
        onOpenAuthModal={handleOpenAuthModal}
        onOpenBarberPortal={() => {
          if (loggedBarber) {
            setUserRole('barber');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            handleOpenAuthModal('barber-login');
          }
        }}
        onLogout={handleLogoutClient}
        onOpenSharePhones={() => setIsShareModalOpen(true)}
      />

      {/* Main View Area */}
      <main className="flex-1 w-full">
        {/* If Mobile Simulator Mode is active */}
        {isMobileFrame ? (
          <div className="py-8 px-4 flex flex-col items-center">
            {/* Notice header to toggle back and quick admin trigger */}
            <div className="mb-6 flex items-center justify-between w-full max-w-[420px] px-2 text-xs text-[#9CA3AF]">
              <span className="flex items-center gap-1.5 text-[#F59E0B]">
                <Smartphone className="w-4 h-4" />
                Simulador Mobile iOS
              </span>
              <div className="flex items-center gap-3">
                {!currentUser && (
                  <>
                    <button
                      onClick={() => handleOpenAuthModal('admin-login')}
                      className="text-[#FBBF24] hover:underline flex items-center gap-1 font-bold"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Acesso ADM</span>
                    </button>
                    <span>·</span>
                  </>
                )}
                <button
                  onClick={() => setIsMobileFrame(false)}
                  className="hover:text-[#F3F4F6] underline underline-offset-4"
                >
                  Visão Desktop
                </button>
              </div>
            </div>

            <MobileDeviceFrame
              currentTab={currentTab}
              onSelectTab={setCurrentTab}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`mobile-${currentTab}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full tab-fade-in"
                >
                  {currentTab === 'booking' && (
                    <div className="space-y-4">
                      {/* Mobile Entrance Hero Card (only shown on Step 1 home view) */}
                      {bookingStep === 1 && !confirmedAppointment && (
                        <div className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-black group shadow-xl">
                          <div className="h-36 w-full relative overflow-hidden bg-black">
                            {atelierConfig.heroImageFit === 'contain' && (
                              <img
                                src={atelierConfig.heroImageUrl}
                                alt=""
                                aria-hidden="true"
                                className="absolute inset-0 w-full h-full object-cover blur-md opacity-30 scale-125"
                              />
                            )}
                            <img
                              src={atelierConfig.heroImageUrl}
                              alt="Entrada do Atelier"
                              className={`relative z-10 w-full h-full ${
                                atelierConfig.heroImageFit === 'contain' ? 'object-contain' : 'object-cover'
                              } ${
                                atelierConfig.heroImagePosition === 'top'
                                  ? 'object-top'
                                  : atelierConfig.heroImagePosition === 'bottom'
                                  ? 'object-bottom'
                                  : 'object-center'
                              }`}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src =
                                  'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1600&q=80';
                              }}
                            />
                            <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#0C0D0E] via-[#0C0D0E]/60 to-transparent pointer-events-none" />
                            
                            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 bg-[#0C0D0E]/80 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/10 text-[9px] font-bold text-[#F59E0B]">
                              <Crown className="w-2.5 h-2.5" />
                              <span>{atelierConfig.name}</span>
                            </div>

                            <div className="absolute bottom-2.5 left-2.5 right-2.5">
                              <h2 className="text-base font-black text-[#F3F4F6] leading-tight">
                                {atelierConfig.heroTitle} <span className="text-[#F59E0B]">{atelierConfig.heroTitleAccent}</span>
                              </h2>
                              <span className="text-[10px] text-[#9CA3AF] line-clamp-1 mt-0.5">
                                {atelierConfig.badgeText} · {atelierConfig.statusText}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      <BookingWizard
                        preselectedBarberId={preselectedBarberId}
                        preselectedServiceId={preselectedServiceId}
                        preselectedDate={preselectedDate}
                        preselectedTime={preselectedTime}
                        preselectNonce={preselectNonce}
                        onStepChange={setBookingStep}
                        onBookingConfirmed={handleBookingConfirmed}
                        onOpenServiceDetails={(s) => setActiveRitualModal(s)}
                        onRequireAuthForBooking={(serviceId) =>
                          handleRequireAuthForBooking({ serviceId })
                        }
                        services={services}
                        barbers={barbers}
                        appointments={appointments}
                        blockedSlots={effectiveBlockedSlots}
                        baseTimeSlots={baseTimeSlots}
                        currentUser={currentUser}
                        registeredClients={registeredClients}
                        onQuickClientAuth={handleRegisterOrLoginClient}
                        onLogoutClient={handleLogoutClient}
                        onOpenAuthModal={() => handleRequireAuthForBooking({})}
                        pixConfig={pixConfig}
                        blockedClients={blockedClients}
                        vipSubscribers={vipSubscribers}
                        vipConfig={vipConfig}
                        shopWhatsApp={atelierConfig.mainWhatsApp || atelierConfig.phone}
                      />
                    </div>
                  )}

                  {currentTab === 'services' && (
                    <ServicesScreen
                      services={services}
                      onSelectServiceForBooking={handleSelectServiceForBooking}
                      activeModalService={activeRitualModal}
                      onCloseModal={() => setActiveRitualModal(null)}
                    />
                  )}

                  <Suspense fallback={<PortalLoadingFallback />}>
                    {currentTab === 'courses' && (
                      <CoursesScreen courses={courses} />
                    )}

                    {currentTab === 'gallery' && (
                      <GalleryScreen
                        galleryItems={galleryItems}
                        onAddGalleryItem={handleAddGalleryItem}
                        onBookWithStyle={handleBookWithStyle}
                        userRole={userRole}
                        loggedBarber={loggedBarber}
                        barbers={barbers}
                      />
                    )}

                    {currentTab === 'barbers' && (
                      <BarbersScreen
                        barbers={barbers}
                        specialties={specialties}
                        onSelectBarberForBooking={handleSelectBarberForBooking}
                      />
                    )}

                    {currentTab === 'vip' && (
                      <VipClubScreen
                        rewards={rewards}
                        onUpdateRewards={setRewards}
                        vipConfig={vipConfig}
                        atelierConfig={atelierConfig}
                        pixConfig={pixConfig}
                        currentUser={currentUser}
                        vipSubscribers={vipSubscribers}
                        onNavigateToBooking={() => setCurrentTab('booking')}
                        onOpenAuthModal={handleOpenAuthModal}
                        onActivateSubscription={handleActivateVipSubscription}
                      />
                    )}

                    {currentTab === 'metrics' && <MetricsScreen />}

                    {currentTab === 'appointments' && (
                      <AppointmentsScreen
                        appointments={appointments}
                        currentUser={currentUser}
                        onCancelAppointment={handleCancelAppointment}
                        onRebookAppointment={handleRebookAppointment}
                        onNewBookingClick={() => setCurrentTab('booking')}
                        barbers={barbers}
                        blockedSlots={effectiveBlockedSlots}
                        baseTimeSlots={baseTimeSlots}
                        onBookSlot={handleBookSlotFromSchedule}
                      />
                    )}

                    {currentTab === 'profile' && (
                      <ClientProfileScreen
                        currentUser={currentUser}
                        appointments={appointments}
                        galleryItems={mergedGalleryItems}
                        vipSubscribers={vipSubscribers}
                        vipConfig={vipConfig}
                        onUpdateClientUser={handleRegisterOrLoginClient}
                        onRateAppointment={handleRateAppointment}
                        onRebookAppointment={handleRebookAppointment}
                        onNavigateToVip={() => setCurrentTab('vip')}
                        onNavigateToBooking={() => setCurrentTab('booking')}
                        onOpenAuthModal={handleOpenAuthModal}
                        onLogout={handleLogoutClient}
                      />
                    )}
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </MobileDeviceFrame>
          </div>
        ) : (
          /* Desktop / Full Responsive Layout */
          <div className="w-full max-w-full overflow-x-clip">
            {/* Atelier Hero Atmosphere Strip (only shown on Step 1 home entrance) */}
            <AnimatePresence>
              {currentTab === 'booking' && bookingStep === 1 && !confirmedAppointment && (
                <motion.div
                  key="desktop-hero-strip"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full max-w-full overflow-hidden"
                >
                    <div className="relative w-full max-w-full border-b border-white/[0.08] bg-[#121314] overflow-hidden py-8 sm:py-10 md:py-16 px-4 md:px-8 mb-6 sm:mb-8">
                    {/* Dynamic Home Entrance Photo with Luxury Scrim */}
                    {atelierConfig.heroImageUrl && (
                      <div className="absolute inset-0 z-0 overflow-hidden bg-black">
                        {atelierConfig.heroImageFit === 'contain' && (
                          <img
                            src={atelierConfig.heroImageUrl}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-md opacity-30 scale-125"
                          />
                        )}
                        <img
                          src={atelierConfig.heroImageUrl}
                          alt="Fachada e Atmosfera da Barbearia do Imperador"
                          className={`relative z-10 w-full h-full ${
                            atelierConfig.heroImageFit === 'contain' ? 'object-contain' : 'object-cover'
                          } ${
                            atelierConfig.heroImagePosition === 'top'
                              ? 'object-top'
                              : atelierConfig.heroImagePosition === 'bottom'
                              ? 'object-bottom'
                              : 'object-center'
                          } opacity-35 mix-blend-luminosity filter contrast-125 scale-105 transition-transform duration-1000`}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1600&q=80';
                          }}
                        />
                        <div className="absolute inset-0 z-20 bg-gradient-to-r from-[#0C0D0E] via-[#0C0D0E]/90 to-[#0C0D0E]/65 pointer-events-none" />
                        <div className="absolute inset-0 z-20 bg-radial-[ellipse_at_top_right] from-[#F59E0B]/20 to-transparent pointer-events-none" />
                      </div>
                    )}

                    {/* Ambient gilded glow */}
                    <div className="absolute -top-24 right-0 w-96 h-96 bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.18),transparent_70%)] pointer-events-none z-0" />

                    <div className="relative z-10 max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-8">
                      <div className="max-w-2xl space-y-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-extrabold tracking-[0.1em] uppercase text-[#F59E0B] flex items-center gap-1.5 bg-[#0C0D0E]/80 backdrop-blur-sm px-3 py-1 rounded-full border border-[#F59E0B]/30 shadow-[0_0_12px_rgba(245,158,11,0.15)]">
                            <Crown className="w-3.5 h-3.5 animate-pulse" />
                            {atelierConfig.badgeText || `${atelierConfig.name} · ${atelierConfig.city}`}
                          </span>
                          <span className="text-white/20">·</span>
                          <span className="text-[11px] text-[#9CA3AF] font-mono">
                            {!atelierConfig.establishedYear || atelierConfig.establishedYear === '@imperador.corte11'
                              ? 'Desde 2012'
                              : atelierConfig.establishedYear.replace(/2018/g, '2012')}
                          </span>
                          {currentUser && (
                            <span className="text-[10px] font-bold text-[#86efac] bg-[#142318] border border-[#25D366]/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3 text-[#25D366]" />
                              {clientStatusLabel}
                            </span>
                          )}
                        </div>

                        <h1 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight text-[#F3F4F6] leading-[1.1]">
                          {atelierConfig.heroTitle} <br />
                          <span className="bg-gradient-to-r from-[#F59E0B] via-[#FDE68A] to-[#D97706] bg-clip-text text-transparent drop-shadow-[0_2px_14px_rgba(245,158,11,0.3)]">
                            {atelierConfig.heroTitleAccent}
                          </span>
                        </h1>

                        <p className="text-sm md:text-base text-[#9CA3AF] leading-relaxed max-w-xl">
                          {atelierConfig.heroDescription}
                        </p>

                        {/* Quick Action Navigation Strip */}
                        <div className="pt-1 flex flex-wrap items-center gap-2.5">
                          <button
                            onClick={handleStartBooking}
                            className="px-4 py-2 bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider rounded-lg shadow-[0_4px_16px_rgba(245,158,11,0.25)] transition-all flex items-center gap-1.5"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Agendar Agora</span>
                          </button>

                          <button
                            onClick={() => setCurrentTab('gallery')}
                            className="px-3.5 py-2 bg-[#151719]/90 hover:bg-[#1D2125] text-[#F3F4F6] font-semibold text-xs rounded-lg border border-white/10 transition-colors flex items-center gap-1.5"
                          >
                            <Camera className="w-3.5 h-3.5 text-[#F59E0B]" />
                            <span>Galeria de Serviços</span>
                          </button>

                          <button
                            onClick={() => setCurrentTab('vip')}
                            className="px-3.5 py-2 bg-[#151719]/90 hover:bg-[#1D2125] text-[#FBBF24] font-semibold text-xs rounded-lg border border-[#F59E0B]/30 transition-colors flex items-center gap-1.5"
                          >
                            <Crown className="w-3.5 h-3.5 text-[#F59E0B]" />
                            <span>Clube Afiliado</span>
                          </button>
                        </div>

                        {/* Features Strip */}
                        <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#d8c3ad]">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-[#F59E0B]" />
                            {atelierConfig.amenity1 || 'Pontualidade britânica'}
                          </span>
                          {atelierConfig.amenity2 &&
                            !/whisk|whysk|espresso|single malt/i.test(atelierConfig.amenity2) && (
                              <>
                                <span>·</span>
                                <span className="flex items-center gap-1.5">
                                  <MapPin className="w-4 h-4 text-[#F59E0B]" />
                                  {atelierConfig.amenity2}
                                </span>
                              </>
                            )}
                          <span>·</span>
                          <span className="flex items-center gap-1.5">
                            <Award className="w-4 h-4 text-[#F59E0B]" />
                            {atelierConfig.amenity3 || 'Clube Fidelidade VIP'}
                          </span>
                        </div>
                      </div>

                      {/* Atelier Quick Access & Owner Controls Badge */}
                      <div className="relative z-10 bg-[#151719]/95 backdrop-blur-md border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col gap-3 w-full lg:w-auto lg:min-w-[290px]">
                        <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                          <span className="text-xs font-bold text-[#F3F4F6] uppercase tracking-wider">
                            Status da Barbearia
                          </span>
                          <span className="text-[10px] font-bold uppercase text-[#F59E0B] bg-[#F59E0B]/10 px-2 py-0.5 rounded-full border border-[#F59E0B]/20">
                            {atelierConfig.statusText || 'Atendimento Aberto'}
                          </span>
                        </div>

                        <div className="text-xs space-y-2 text-[#9CA3AF]">
                          <p className="flex justify-between">
                            <span>Barbeiro 01:</span>
                            <strong className="text-[#F3F4F6]">{barbers[0]?.name || 'NEM BARBEIRO'}</strong>
                          </p>
                          <p className="flex justify-between">
                            <span>Localização:</span>
                            <strong className="text-[#F3F4F6]">{atelierConfig.city}</strong>
                          </p>
                          <p className="flex justify-between">
                            <span>Instagram:</span>
                            <a
                              href={`https://instagram.com/${(atelierConfig.instagram || '@imperador.corte11').replace(/^@/, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#FBBF24] hover:underline font-mono font-bold"
                            >
                              {atelierConfig.instagram || '@imperador.corte11'}
                            </a>
                          </p>
                          <p className="flex justify-between">
                            <span>Terça a Domingo:</span>
                            <strong className="text-[#86efac] font-mono">{atelierConfig.hoursWeek}</strong>
                          </p>
                        </div>

                        <div className="pt-2 border-t border-white/[0.05] grid grid-cols-2 gap-2">
                          <button
                            onClick={() => setCurrentTab('courses')}
                            className="py-2 px-2.5 text-xs font-semibold rounded-lg bg-[#1D2125] hover:bg-[#25282c] text-[#FBBF24] border border-[#F59E0B]/30 flex items-center justify-center gap-1 transition-colors"
                          >
                            <GraduationCap className="w-3.5 h-3.5" />
                            <span>Ver Cursos</span>
                          </button>

                          <button
                            onClick={() => setCurrentTab('services')}
                            className="py-2 px-2.5 text-xs font-semibold rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold flex items-center justify-center gap-1 transition-colors shadow-md"
                          >
                            <Scissors className="w-3.5 h-3.5" />
                            <span>Ver Serviços</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Screen Routing for Client */}
            <div id="booking-section" className="max-w-6xl mx-auto px-3 sm:px-4 md:px-8 py-4 sm:py-6 scroll-mt-24">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`desktop-${currentTab}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full tab-fade-in"
                >
                  {currentTab === 'booking' && (
                    <BookingWizard
                      preselectedBarberId={preselectedBarberId}
                      preselectedServiceId={preselectedServiceId}
                      preselectedDate={preselectedDate}
                      preselectedTime={preselectedTime}
                      preselectNonce={preselectNonce}
                      onStepChange={setBookingStep}
                      onBookingConfirmed={handleBookingConfirmed}
                      onOpenServiceDetails={(s) => setActiveRitualModal(s)}
                      onRequireAuthForBooking={(serviceId) =>
                        handleRequireAuthForBooking({ serviceId })
                      }
                      services={services}
                      barbers={barbers}
                      appointments={appointments}
                      blockedSlots={effectiveBlockedSlots}
                      baseTimeSlots={baseTimeSlots}
                      currentUser={currentUser}
                      registeredClients={registeredClients}
                      onQuickClientAuth={handleRegisterOrLoginClient}
                      onLogoutClient={handleLogoutClient}
                      onOpenAuthModal={() => handleRequireAuthForBooking({})}
                      pixConfig={pixConfig}
                      blockedClients={blockedClients}
                      vipSubscribers={vipSubscribers}
                      vipConfig={vipConfig}
                      shopWhatsApp={atelierConfig.mainWhatsApp || atelierConfig.phone}
                    />
                  )}

                  {currentTab === 'services' && (
                    <ServicesScreen
                      services={services}
                      onSelectServiceForBooking={handleSelectServiceForBooking}
                      activeModalService={activeRitualModal}
                      onCloseModal={() => setActiveRitualModal(null)}
                    />
                  )}

                  <Suspense fallback={<PortalLoadingFallback />}>
                    {currentTab === 'courses' && (
                      <CoursesScreen courses={courses} />
                    )}

                    {currentTab === 'gallery' && (
                      <GalleryScreen
                        galleryItems={galleryItems}
                        onAddGalleryItem={handleAddGalleryItem}
                        onBookWithStyle={handleBookWithStyle}
                        userRole={userRole}
                        loggedBarber={loggedBarber}
                        barbers={barbers}
                      />
                    )}

                    {currentTab === 'barbers' && (
                      <BarbersScreen
                        barbers={barbers}
                        specialties={specialties}
                        onSelectBarberForBooking={handleSelectBarberForBooking}
                      />
                    )}

                    {currentTab === 'vip' && (
                      <VipClubScreen
                        rewards={rewards}
                        onUpdateRewards={setRewards}
                        vipConfig={vipConfig}
                        atelierConfig={atelierConfig}
                        pixConfig={pixConfig}
                        currentUser={currentUser}
                        vipSubscribers={vipSubscribers}
                        onNavigateToBooking={() => {
                          setCurrentTab('booking');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        onOpenAuthModal={handleOpenAuthModal}
                        onActivateSubscription={handleActivateVipSubscription}
                      />
                    )}

                    {currentTab === 'metrics' && <MetricsScreen />}

                    {currentTab === 'appointments' && (
                      <AppointmentsScreen
                        appointments={appointments}
                        currentUser={currentUser}
                        onCancelAppointment={handleCancelAppointment}
                        onRebookAppointment={handleRebookAppointment}
                        onNewBookingClick={handleStartBooking}
                        barbers={barbers}
                        blockedSlots={effectiveBlockedSlots}
                        baseTimeSlots={baseTimeSlots}
                        onBookSlot={handleBookSlotFromSchedule}
                        shopWhatsApp={atelierConfig.mainWhatsApp || atelierConfig.phone}
                        whatsappDestination={atelierConfig.whatsappDestination}
                      />
                    )}

                    {currentTab === 'profile' && (
                      <ClientProfileScreen
                        currentUser={currentUser}
                        appointments={appointments}
                        galleryItems={mergedGalleryItems}
                        vipSubscribers={vipSubscribers}
                        vipConfig={vipConfig}
                        onUpdateClientUser={handleRegisterOrLoginClient}
                        onRateAppointment={handleRateAppointment}
                        onRebookAppointment={handleRebookAppointment}
                        onNavigateToVip={() => {
                          setCurrentTab('vip');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        onNavigateToBooking={() => {
                          setCurrentTab('booking');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        onOpenAuthModal={handleOpenAuthModal}
                        onLogout={handleLogoutClient}
                      />
                    )}
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}
      </main>

      {/* Global Service Photo & Details Modal (accessible from BookingWizard "Ver Foto" & Services) */}
      {activeRitualModal && (
        <ServiceDetailModal
          service={activeRitualModal}
          onClose={() => setActiveRitualModal(null)}
          onSelectServiceForBooking={handleSelectServiceForBooking}
        />
      )}

      {/* Confirmation Modal Pass with Direct Master Barber WhatsApp link & Pix QR Code */}
      {confirmedAppointment && (
        <ConfirmationModal
          appointment={confirmedAppointment}
          barber={barbers.find((b) => b.id === confirmedAppointment.barberId) || null}
          pixConfig={pixConfig}
          atelierConfig={atelierConfig}
          onPaymentDecision={(appId, decision, details) => {
            const clientOwnerId = resolveActiveClientCloudId(currentUserRef.current);
            const patch: Partial<Appointment> = {
              clientPaymentChoice: decision,
              ...(details
                ? {
                    paymentMethod: details.paymentMethod,
                    paymentType: details.paymentType,
                    pixAmount: details.pixAmount,
                  }
                : {}),
              ...(decision === 'not_paid'
                ? {
                    pixStatus: 'pending',
                    paymentStatus: 'pending',
                  }
                : {}),
            };
            const targetAppt = appointmentsRef.current.find((a) => a.id === appId) || confirmedAppointment;
            const summaryLabel = targetAppt
              ? getWhatsAppPaymentSummaryLines({ ...targetAppt, ...patch }).statusLabel
              : decision === 'paid_with_receipt'
              ? '✅ JÁ PAGO VIA PIX'
              : '❌ AINDA NÃO PAGO';

            setAppointments((prev) =>
              prev.map((a) => (a.id === appId ? { ...a, ...patch } : a))
            );
            setConfirmedAppointment((prev) =>
              prev && prev.id === appId ? { ...prev, ...patch } : prev
            );
            setNotifications((prev) =>
              prev.map((n) =>
                n.appointmentId === appId
                  ? { ...n, clientPaymentChoice: decision, paymentSummary: summaryLabel }
                  : n
              )
            );
            setLiveCallToast((prev) =>
              prev && prev.appointmentId === appId
                ? { ...prev, clientPaymentChoice: decision, paymentSummary: summaryLabel }
                : prev
            );
            updateAppointmentFieldsInCloud(appId, patch, clientOwnerId).catch((err) =>
              console.warn('Erro ao salvar escolha de pagamento na nuvem:', err)
            );
            const matchingNotif = notificationsRef.current.find((n) => n.appointmentId === appId);
            if (matchingNotif) {
              updateNotificationPaymentInCloud(
                matchingNotif.id,
                { clientPaymentChoice: decision, paymentSummary: summaryLabel },
                clientOwnerId
              ).catch(() => {});
            }
          }}
          onPixPaymentConfirmed={(appId, type, amount) => {
            const clientOwnerId = resolveActiveClientCloudId(currentUserRef.current);
            const targetAppt = appointmentsRef.current.find((a) => a.id === appId) || confirmedAppointment;
            const summaryLabel = targetAppt
              ? getWhatsAppPaymentSummaryLines({
                  ...targetAppt,
                  paymentMethod: 'pix',
                  paymentType: type,
                  pixAmount: amount,
                  clientPaymentChoice: 'paid_with_receipt',
                }).statusLabel
              : '✅ JÁ PAGO VIA PIX';

            setAppointments((prev) =>
              prev.map((a) =>
                a.id === appId
                  ? {
                      ...a,
                      paymentMethod: 'pix',
                      paymentType: type,
                      pixAmount: amount,
                      clientPaymentChoice: 'paid_with_receipt',
                      pixStatus: a.pixStatus === 'paid' ? 'paid' : 'pending'
                    }
                  : a
              )
            );
            setConfirmedAppointment((prev) =>
              prev && prev.id === appId
                ? {
                    ...prev,
                    paymentMethod: 'pix',
                    paymentType: type,
                    pixAmount: amount,
                    clientPaymentChoice: 'paid_with_receipt',
                    pixStatus: prev.pixStatus === 'paid' ? 'paid' : 'pending',
                  }
                : prev
            );
            setNotifications((prev) =>
              prev.map((n) =>
                n.appointmentId === appId
                  ? { ...n, clientPaymentChoice: 'paid_with_receipt', paymentSummary: summaryLabel }
                  : n
              )
            );
            setLiveCallToast((prev) =>
              prev && prev.appointmentId === appId
                ? { ...prev, clientPaymentChoice: 'paid_with_receipt', paymentSummary: summaryLabel }
                : prev
            );
            updateAppointmentFieldsInCloud(
              appId,
              {
                paymentMethod: 'pix',
                paymentType: type,
                pixAmount: amount,
                clientPaymentChoice: 'paid_with_receipt',
                pixStatus: 'pending',
              },
              clientOwnerId
            ).catch((err) => console.warn('Erro ao salvar Pix na nuvem:', err));
            const matchingNotif = notificationsRef.current.find((n) => n.appointmentId === appId);
            if (matchingNotif) {
              updateNotificationPaymentInCloud(
                matchingNotif.id,
                { clientPaymentChoice: 'paid_with_receipt', paymentSummary: summaryLabel },
                clientOwnerId
              ).catch(() => {});
            }
          }}
          onClose={() => setConfirmedAppointment(null)}
          onViewAppointments={() => {
            setConfirmedAppointment(null);
            setCurrentTab('appointments');
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
        />
      )}

      {/* Floating Real-Time Call Notification Toast for Collaborators / Master */}
      {renderLiveCallToast()}

      {/* Authentication Modal (Client Affiliation, Master Barber Portal & Admin Access) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalMode}
        onClose={() => {
          setIsAuthModalOpen(false);
          setAuthContextHint(null);
          pendingBookingIntentRef.current = null;
        }}
        onClientLogin={(user) => {
          handleRegisterOrLoginClient(user);
          setIsAuthModalOpen(false);
          setAuthContextHint(null);

          const intent = pendingBookingIntentRef.current;
          pendingBookingIntentRef.current = null;
          if (intent) {
            if (intent.serviceId !== undefined) setPreselectedServiceId(intent.serviceId);
            if (intent.barberId !== undefined) setPreselectedBarberId(intent.barberId);
            if (intent.date !== undefined) setPreselectedDate(intent.date);
            if (intent.time !== undefined) setPreselectedTime(intent.time);
            setPreselectNonce((n) => n + 1);
            setCurrentTab('booking');
            scrollToBookingInstant();
          }
        }}
        onBarberLogin={(barber) => {
          setLoggedBarber(barber);
          setUserRole('barber');
          setIsAuthModalOpen(false);
          setAuthContextHint(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onAdminLogin={() => {
          const currentFb = auth.currentUser;
          if (!currentFb || !currentFb.emailVerified || !isBootstrappedAdminEmail(currentFb.email)) {
            return;
          }
          setFirebaseUser(currentFb);
          setUserRole('admin');
          setIsAuthModalOpen(false);
          setAuthContextHint(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        barbers={barbers}
        registeredClients={registeredClients}
        contextHint={authContextHint}
        shopWhatsApp={atelierConfig.mainWhatsApp || atelierConfig.phone}
      />

      {/* Atelier Footer (hidden during booking review/selection steps > 1 or confirmation) */}
      {!(currentTab === 'booking' && (bookingStep > 1 || !!confirmedAppointment)) && (
        <AtelierFooter
          atelierConfig={atelierConfig}
          isClientLoggedIn={!!currentUser}
          onOpenAdminAuth={() => handleOpenAuthModal('admin-login')}
        />
      )}

      {/* Floating Thumb-Friendly Mobile Bottom Navigation Bar (Phones) */}
      <MobileBottomNav
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setCurrentTab(tab);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
      />

      {isShareModalOpen && (
        <Suspense fallback={null}>
          <SharePhonesModal
            isOpen={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
            brandName={atelierConfig.name}
          />
        </Suspense>
      )}
    </div>
  );
}
