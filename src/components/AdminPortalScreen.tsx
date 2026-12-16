import React, { useState, useMemo, useRef } from 'react';
import {
  ShieldCheck,
  Eye,
  Plus,
  Trash2,
  Edit3,
  Save,
  RefreshCw,
  Scissors,
  Users,
  Settings,
  Calendar,
  Clock,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  Ban,
  Phone,
  DollarSign,
  Image as ImageIcon,
  Camera,
  Upload,
  Check,
  Search,
  FileText,
  Sparkles,
  GraduationCap,
  TrendingUp,
  BarChart3,
  Layers,
  ArrowLeftRight,
  ExternalLink,
  Crown,
  Gift,
  Percent,
  QrCode,
  Copy,
  MessageCircle,
  Send,
  PhoneCall,
  ChevronLeft,
  ChevronRight,
  Flame,
  Star,
  X,
  Bell
} from 'lucide-react';
import { Service, Barber, AtelierConfig, BlockedSlot, Appointment, SlotAvailability, Course, GalleryItem, Reward, VipClubConfig, VipSubscriptionPlan, VipSubscriber, SpecialtyCategory, PixConfig, BlockedClient, ClientUser, BarberNotification } from '../types';
import {
  formatCurrencyBRL,
  generateDatesList,
  computeSlotAvailability,
  playNotificationChime,
  getWhatsAppPaymentSummaryLines,
  formatClientApprovalWhatsAppUrl,
  resolveAppointmentFeeAmount
} from '../utils/formatters';
import { MetricsScreen } from './MetricsScreen';
import { ClientsTab } from './ClientsTab';
import { ImageFitControl } from './ImageFitControl';
import { getImageFitClasses } from '../utils/imageHelpers';
import { DEFAULT_PIX_CONFIG, normalizePixConfig, generatePixPayload, generatePixQrCodeDataUrl } from '../utils/pix';
import { DEFAULT_SPECIALTY_CATEGORIES, DEFAULT_VIP_PLANS, INITIAL_VIP_SUBSCRIBERS } from '../data/barberData';
import { validateAppointmentVipCoverage } from '../utils/vipValidation';
import { VipValidationBadge } from './VipValidationBadge';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { signInWithGoogle } from '../firebase';

interface AdminPortalScreenProps {
  onExitAdmin: () => void;
  services: Service[];
  onUpdateServices: (services: Service[]) => void;
  barbers: Barber[];
  onUpdateBarbers: (barbers: Barber[]) => void;
  courses: Course[];
  onUpdateCourses: (courses: Course[]) => void;
  galleryItems: GalleryItem[];
  onUpdateGallery: (items: GalleryItem[]) => void;
  atelierConfig: AtelierConfig;
  onUpdateAtelierConfig: (config: AtelierConfig) => void;
  blockedSlots: BlockedSlot[];
  bookedSlotKeys?: string[];
  onUpdateBlockedSlots: (blocked: BlockedSlot[]) => void;
  baseTimeSlots: string[];
  onUpdateBaseTimeSlots: (slots: string[]) => void;
  appointments: Appointment[];
  onCancelAppointment: (id: string) => void;
  onUpdateAppointments: (appointments: Appointment[]) => void;
  notifications?: BarberNotification[];
  onUpdateNotifications?: (notifications: BarberNotification[]) => void;
  rewards: Reward[];
  onUpdateRewards: (rewards: Reward[]) => void;
  vipConfig: VipClubConfig;
  onUpdateVipConfig: (config: VipClubConfig) => void;
  onResetDefaults: () => void;
  initialTab?: string;
  pixConfig?: PixConfig;
  onUpdatePixConfig?: (config: PixConfig) => void;
  specialties?: SpecialtyCategory[];
  onUpdateSpecialties?: (specs: SpecialtyCategory[]) => void;
  blockedClients?: BlockedClient[];
  onUpdateBlockedClients?: (blocked: BlockedClient[]) => void;
  vipSubscribers?: VipSubscriber[];
  onUpdateVipSubscribers?: (subs: VipSubscriber[]) => void;
  registeredClients?: ClientUser[];
  onUpdateClientPassword?: (
    client: { id?: string; name: string; phone: string; email?: string },
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string } | void;
  onSendClientPhoto?: (photo: {
    id: string;
    ownerUid: string;
    clientName: string;
    clientPhone: string;
    barberName: string;
    title: string;
    imageUrl: string;
  }) => void;
  onOpenSharePhones?: () => void;
  isCloudAdminConnected?: boolean;
  cloudSyncStatus?: 'idle' | 'saving' | 'saved' | 'error';
  cloudSyncError?: string | null;
  onForceSyncAllToCloud?: () => Promise<void> | void;
  onRefreshCloudData?: () => Promise<{
    ok: boolean;
    newCallsCount: number;
    pendingApprovalCount: number;
    syncedAt: string;
    requiresGoogleAuth?: boolean;
    error?: string;
  }>;
  isRefreshingCloud?: boolean;
  lastCloudSyncAt?: string | null;
}

const HERO_PRESETS = [
  {
    name: 'Atelier Chesterfield Dark',
    desc: 'Poltronas de couro marrom, tijolo rústico e iluminação quente',
    url: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1600&q=80'
  },
  {
    name: 'Barbearia Vintage Dourada',
    desc: 'Cadeiras retrô clássicas com espelhos luminosos e navalhas',
    url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1600&q=80'
  },
  {
    name: 'Salão Industrial Black',
    desc: 'Luzes neon, ambiente noturno moderno e tesouras de precisão',
    url: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=1600&q=80'
  },
  {
    name: 'Lounge Clássico & Barbearia',
    desc: 'Bancada de carvalho, navalhas alemãs e iluminação de destaque',
    url: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=1600&q=80'
  },
  {
    name: 'Fachada Atelier Minimalista',
    desc: 'Design cosmopolita de luxo, clean e iluminação cênica',
    url: 'https://images.unsplash.com/photo-1512690459411-b9245aed614b?auto=format&fit=crop&w=1600&q=80'
  }
];

export const AdminPortalScreen: React.FC<AdminPortalScreenProps> = ({
  onExitAdmin,
  services,
  onUpdateServices,
  barbers,
  onUpdateBarbers,
  courses,
  onUpdateCourses,
  galleryItems,
  onUpdateGallery,
  atelierConfig,
  onUpdateAtelierConfig,
  blockedSlots,
  bookedSlotKeys = [],
  onUpdateBlockedSlots,
  baseTimeSlots,
  onUpdateBaseTimeSlots,
  appointments,
  onCancelAppointment,
  onUpdateAppointments,
  notifications = [],
  onUpdateNotifications,
  rewards,
  onUpdateRewards,
  vipConfig,
  onUpdateVipConfig,
  onResetDefaults,
  initialTab = 'agendamentos',
  pixConfig = DEFAULT_PIX_CONFIG,
  onUpdatePixConfig,
  specialties = DEFAULT_SPECIALTY_CATEGORIES,
  onUpdateSpecialties,
  blockedClients = [],
  onUpdateBlockedClients,
  vipSubscribers = INITIAL_VIP_SUBSCRIBERS,
  onUpdateVipSubscribers,
  registeredClients = [],
  onUpdateClientPassword,
  onSendClientPhoto,
  onOpenSharePhones,
  isCloudAdminConnected = false,
  cloudSyncStatus = 'idle',
  cloudSyncError = null,
  onForceSyncAllToCloud,
  onRefreshCloudData,
  isRefreshingCloud = false,
  lastCloudSyncAt = null
}) => {
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState<boolean>(false);
  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  const handleManualCloudRefresh = async () => {
    if (!onRefreshCloudData) return;
    const res = await onRefreshCloudData();
    if (!res.ok) {
      notify(res.error || 'Não foi possível atualizar da nuvem agora.');
      return;
    }
    if (res.newCallsCount > 0) {
      notify(`${res.newCallsCount} nova(s) chamada(s) recebida(s) da nuvem!`);
    } else if (res.pendingApprovalCount > 0) {
      notify(`Nuvem atualizada! ${res.pendingApprovalCount} reserva(s) aguardando liberação.`);
    } else {
      notify('Nuvem atualizada! Nenhuma nova chamada no momento.');
    }
  };

  // Local state for editing
  const [localServices, setLocalServices] = useState<Service[]>(services);
  const [localBarbers, setLocalBarbers] = useState<Barber[]>(barbers);
  const [barberToDelete, setBarberToDelete] = useState<Barber | null>(null);
  const [localCourses, setLocalCourses] = useState<Course[]>(courses);
  const [localGallery, setLocalGallery] = useState<GalleryItem[]>(galleryItems);
  const [localConfig, setLocalConfig] = useState<AtelierConfig>(atelierConfig);
  const [localRewards, setLocalRewards] = useState<Reward[]>(rewards);
  const [localVipConfig, setLocalVipConfig] = useState<VipClubConfig>({
    ...vipConfig,
    plans: vipConfig.plans && vipConfig.plans.length > 0 ? vipConfig.plans : DEFAULT_VIP_PLANS
  });
  const [localPixConfig, setLocalPixConfig] = useState<PixConfig>(() => normalizePixConfig(pixConfig));
  const [specialFeeAmountDraft, setSpecialFeeAmountDraft] = useState<string>(() =>
    String(normalizePixConfig(pixConfig).specialFeeAmount ?? 20)
  );
  const [localSpecialties, setLocalSpecialties] = useState<SpecialtyCategory[]>(specialties);
  const [adminQrPreview, setAdminQrPreview] = useState<string>('');
  const [adminPixPayload, setAdminPixPayload] = useState<string>('');
  const [copiedAdminPix, setCopiedAdminPix] = useState<boolean>(false);
  const [copiedAdminKey, setCopiedAdminKey] = useState<boolean>(false);
  const qrFileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    // If a custom copia e cola string was provided by the user, preview that
    if (localPixConfig.customPayload && localPixConfig.customPayload.trim().length > 10) {
      setAdminPixPayload(localPixConfig.customPayload.trim());
    } else {
      const payload = generatePixPayload({
        key: localPixConfig.key,
        keyType: localPixConfig.keyType,
        merchantName: localPixConfig.merchantName,
        merchantCity: localPixConfig.merchantCity,
        amount: 50.0,
        txId: 'ADMTESTE',
        customPayload: localPixConfig.customPayload
      });
      setAdminPixPayload(payload);
    }

    if (localPixConfig.useCustomImage && localPixConfig.customQrImageUrl) {
      setAdminQrPreview(localPixConfig.customQrImageUrl);
    } else {
      const payload = (localPixConfig.customPayload && localPixConfig.customPayload.trim().length > 10)
        ? localPixConfig.customPayload.trim()
        : generatePixPayload({
            key: localPixConfig.key,
            keyType: localPixConfig.keyType,
            merchantName: localPixConfig.merchantName,
            merchantCity: localPixConfig.merchantCity,
            amount: 50.0,
            txId: 'ADMTESTE'
          });
      generatePixQrCodeDataUrl(payload).then((url) => setAdminQrPreview(url));
    }
  }, [localPixConfig]);

  // Item edit selection
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [editingBarberId, setEditingBarberId] = useState<string | null>(null);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editingRewardId, setEditingRewardId] = useState<string | null>(null);

  // Gallery / Portfolio management state
  const [editingGalleryId, setEditingGalleryId] = useState<string | null>(null);
  const [gallerySearch, setGallerySearch] = useState<string>('');
  const [galleryCategoryFilter, setGalleryCategoryFilter] = useState<string>('todos');
  const [galleryItemToDelete, setGalleryItemToDelete] = useState<GalleryItem | null>(null);
  const [galleryPreviewBefore, setGalleryPreviewBefore] = useState<Record<string, boolean>>({});
  const [galleryTagsDraft, setGalleryTagsDraft] = useState<string>('');

  // VIP & Rewards management state
  const [rewardSearch, setRewardSearch] = useState<string>('');
  const [rewardCategoryFilter, setRewardCategoryFilter] = useState<string>('all');
  const [isAddingNewReward, setIsAddingNewReward] = useState<boolean>(false);
  const [newReward, setNewReward] = useState<Omit<Reward, 'id'>>({
    title: '',
    pointsCost: 500,
    priceValue: 50.0,
    category: 'Serviços',
    description: '',
    claimed: false
  });

  // Barber specialties text draft while editing
  const [barberSpecialtiesDraft, setBarberSpecialtiesDraft] = useState<Record<string, string>>({});

  // Manual VIP Subscribers management state (Admin)
  const [vipSubscriberSearch, setVipSubscriberSearch] = useState<string>('');
  const [isAddingManualVip, setIsAddingManualVip] = useState<boolean>(false);
  const [manualVipClientKey, setManualVipClientKey] = useState<string>('');
  const [manualVipName, setManualVipName] = useState<string>('');
  const [manualVipPhone, setManualVipPhone] = useState<string>('');
  const [manualVipEmail, setManualVipEmail] = useState<string>('');
  const [manualVipPlanId, setManualVipPlanId] = useState<'bronze' | 'prata' | 'ouro'>('ouro');
  const [manualVipPaymentMethod, setManualVipPaymentMethod] = useState<'dinheiro' | 'pix' | 'cartao' | 'cortesia'>('dinheiro');
  const [manualVipValidUntil, setManualVipValidUntil] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [manualVipNotes, setManualVipNotes] = useState<string>('');
  const [vipToRevokeId, setVipToRevokeId] = useState<string | null>(null);

  // Appointments Filter
  const [appointmentSearch, setAppointmentSearch] = useState('');
  const [appointmentStatusFilter, setAppointmentStatusFilter] = useState<'all' | 'pending_approval' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled'>('all');
  const pendingApprovalCount = useMemo(
    () => appointments.filter((a) => a.status === 'pending_approval').length,
    [appointments]
  );

  // Schedule Tab state
  const datesList = useMemo(() => generateDatesList(), []);
  const [selectedScheduleDate, setSelectedScheduleDate] = useState<string>(datesList[0]?.dateStr || '');
  const [selectedScheduleBarberId, setSelectedScheduleBarberId] = useState<string>('all');
  const [newCustomTimeSlot, setNewCustomTimeSlot] = useState<string>('');

  const heroFileInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!editingServiceId) {
      setLocalServices(services);
    }
  }, [services, editingServiceId]);

  React.useEffect(() => {
    if (!editingBarberId) {
      setLocalBarbers(barbers);
    }
  }, [barbers, editingBarberId]);

  React.useEffect(() => {
    if (!editingCourseId) {
      setLocalCourses(courses);
    }
  }, [courses, editingCourseId]);

  React.useEffect(() => {
    if (!editingGalleryId) {
      setLocalGallery(galleryItems);
    }
  }, [galleryItems, editingGalleryId]);

  React.useEffect(() => {
    setLocalConfig(atelierConfig);
  }, [atelierConfig]);

  React.useEffect(() => {
    if (!editingRewardId) {
      setLocalRewards(rewards);
    }
  }, [rewards, editingRewardId]);

  React.useEffect(() => {
    setLocalVipConfig({
      ...vipConfig,
      plans: vipConfig.plans && vipConfig.plans.length > 0 ? vipConfig.plans : DEFAULT_VIP_PLANS
    });
  }, [vipConfig]);

  React.useEffect(() => {
    const normalized = normalizePixConfig(pixConfig);
    setLocalPixConfig(normalized);
    setSpecialFeeAmountDraft(String(normalized.specialFeeAmount ?? 20));
  }, [pixConfig]);

  const bottomNavItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  React.useEffect(() => {
    const activeBtn = bottomNavItemRefs.current[activeTab];
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeTab]);

  const selectAdminTab = (tabId: string) => {
    setActiveTab(tabId);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const handleTestWhatsApp = () => {
    const targetPhone = localConfig.mainWhatsApp || localConfig.phone || '(21) 97425-6339';
    const cleanPhone = targetPhone.replace(/\D/g, '');
    const fullPhone = cleanPhone.length <= 11 ? `55${cleanPhone}` : cleanPhone;
    const testMsg = `🚨 *TESTE DE INTEGRAÇÃO DO WHATSAPP - ${(localConfig.name || 'BARBEARIA IMPERADOR').toUpperCase()}*\n\nOlá! Seu WhatsApp está conectado com sucesso ao sistema de agendamentos. Quando qualquer cliente finalizar uma reserva no site/aplicativo, a notificação com os detalhes do cliente, corte e horário chegará instantaneamente neste número.`;
    const url = `https://wa.me/${fullPhone}?text=${encodeURIComponent(testMsg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    notify(`Disparando mensagem de teste no WhatsApp para ${targetPhone}...`);
  };

  const handleSaveWhatsAppConfig = () => {
    onUpdateAtelierConfig(localConfig);
    notify('Configurações do WhatsApp salvas com sucesso!');
  };

  // Image upload helper (bounded <= 46KB for fast mobile load and reliable Firestore sync)
  const handleImageFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onSuccess: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      notify('A imagem é muito grande. Escolha uma foto de até 15MB.');
      return;
    }

    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 640,
        maxHeight: 640,
        quality: 0.72,
        maxDataUrlLength: 46000,
      });
      onSuccess(compressed);
    } catch {
      notify('Erro ao processar a foto selecionada.');
    }
  };

  // Dedicated QR Code image upload with automatic optimization
  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      notify('A imagem é muito grande. Escolha uma foto de até 15MB.');
      return;
    }

    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 600,
        maxHeight: 600,
        quality: 0.78,
        maxDataUrlLength: 85000,
      });
      setLocalPixConfig((prev) => ({
        ...prev,
        customQrImageUrl: compressed,
        useCustomImage: true
      }));
      notify('Foto do seu QR Code oficial carregada! Clique em "Salvar Configuração Pix".');
    } catch {
      notify('Erro ao processar a foto do QR Code.');
    }
  };

  // --- GALLERY / PORTFOLIO ACTIONS ---
  const handleGalleryImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onSuccess: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      notify('A imagem é muito grande. Escolha uma foto de até 15MB.');
      return;
    }

    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 640,
        maxHeight: 640,
        quality: 0.72,
        maxDataUrlLength: 46000,
      });
      onSuccess(compressed);
    } catch {
      notify('Erro ao processar a foto da galeria.');
    }
  };

  const handleOpenGalleryEditor = (item: GalleryItem) => {
    setEditingGalleryId(item.id);
    setGalleryTagsDraft((item.tags || []).join(', '));
  };

  const handleAddGalleryWork = () => {
    const newId = `gal-${Date.now()}`;
    const defaultBarber = localBarbers[0]?.name || 'NEM BARBEIRO';
    const newItem: GalleryItem = {
      id: newId,
      title: 'Novo Corte / Trabalho',
      category: 'fade',
      barberName: defaultBarber,
      technique: 'Degradê Navalhado + Acabamento',
      description: 'Trabalho realizado com acabamento preciso na navalha e finalização profissional.',
      imageUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=800&q=80',
      beforeImageUrl: undefined,
      likesCount: 0,
      userLiked: false,
      isWeekHighlight: localGallery.length === 0,
      isTrending: false,
      tags: ['Degradê', 'Na Régua'],
      imageFit: 'cover',
      imagePosition: 'center'
    };
    const updated = [newItem, ...localGallery];
    setLocalGallery(updated);
    onUpdateGallery(updated);
    setEditingGalleryId(newId);
    setGalleryTagsDraft(newItem.tags.join(', '));
    notify('Novo trabalho criado! Envie a foto e personalize os detalhes abaixo.');
  };

  const handleGalleryFieldChange = (id: string, field: keyof GalleryItem, value: any) => {
    setLocalGallery((prev) =>
      prev.map((item) => {
        if (field === 'isWeekHighlight' && value === true) {
          return item.id === id
            ? { ...item, isWeekHighlight: true }
            : { ...item, isWeekHighlight: false };
        }
        return item.id === id ? { ...item, [field]: value } : item;
      })
    );
  };

  const handleSaveGalleryItem = () => {
    const parsedTags = galleryTagsDraft
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);

    const updated = localGallery.map((item) =>
      item.id === editingGalleryId
        ? { ...item, tags: parsedTags.length > 0 ? parsedTags : item.tags }
        : item
    );
    setLocalGallery(updated);
    onUpdateGallery(updated);
    setEditingGalleryId(null);
    notify('Trabalho salvo e atualizado na Galeria dos clientes!');
  };

  const handleSetWeekHighlight = (id: string) => {
    const updated = localGallery.map((item) => ({
      ...item,
      isWeekHighlight: item.id === id
    }));
    setLocalGallery(updated);
    onUpdateGallery(updated);
    notify('Definido como "Corte da Semana" na Galeria!');
  };

  const handleToggleGalleryTrending = (id: string) => {
    const updated = localGallery.map((item) =>
      item.id === id ? { ...item, isTrending: !item.isTrending } : item
    );
    setLocalGallery(updated);
    onUpdateGallery(updated);
    notify('Selo "Em Alta" atualizado!');
  };

  const handleMoveGalleryItem = (id: string, direction: 'left' | 'right') => {
    const idx = localGallery.findIndex((g) => g.id === id);
    if (idx === -1) return;
    const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= localGallery.length) return;
    const updated = [...localGallery];
    const [moved] = updated.splice(idx, 1);
    updated.splice(targetIdx, 0, moved);
    setLocalGallery(updated);
    onUpdateGallery(updated);
    notify('Ordem de exibição na Galeria atualizada!');
  };

  const handleConfirmDeleteGalleryItem = (id: string) => {
    const updated = localGallery.filter((item) => item.id !== id);
    setLocalGallery(updated);
    onUpdateGallery(updated);
    if (editingGalleryId === id) setEditingGalleryId(null);
    setGalleryItemToDelete(null);
    notify('Trabalho removido do portfólio.');
  };

  // --- SERVICE ACTIONS ---
  const handleServiceChange = (id: string, field: keyof Service, value: any) => {
    setLocalServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  const handleSaveServices = () => {
    onUpdateServices(localServices);
    setEditingServiceId(null);
    notify('Serviços e preços atualizados no sistema!');
  };

  const handleAddNewService = () => {
    const newId = `svc-${Date.now()}`;
    const newSvc: Service = {
      id: newId,
      name: 'Novo Serviço de Atendimento',
      category: 'Cortes',
      durationMinutes: 45,
      price: 90.0,
      description: 'Descrição completa do atendimento visagista.',
      shortDesc: 'Atendimento de alta precisão com consultoria.',
      rituals: ['Análise facial', 'Corte com toalha quente', 'Finalização artesanal'],
      imageUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=600&q=80'
    };
    const updated = [newSvc, ...localServices];
    setLocalServices(updated);
    onUpdateServices(updated);
    setEditingServiceId(newId);
    notify('Novo serviço adicionado. Edite os campos abaixo.');
  };

  const handleDeleteService = (id: string) => {
    const updated = localServices.filter((s) => s.id !== id);
    setLocalServices(updated);
    onUpdateServices(updated);
    notify('Serviço removido com sucesso.');
  };

  // --- COURSE ACTIONS ---
  const handleCourseChange = (id: string, field: keyof Course, value: any) => {
    setLocalCourses((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const handleSaveCourses = () => {
    onUpdateCourses(localCourses);
    setEditingCourseId(null);
    notify('Cursos e treinamentos atualizados com sucesso!');
  };

  const handleAddNewCourse = () => {
    const newId = `course-${Date.now()}`;
    const newCourse: Course = {
      id: newId,
      title: 'Novo Workshop de Barbearia',
      instructor: 'Mestre da Navalha',
      durationHours: 12,
      price: 750.0,
      level: 'Intermediário',
      description: 'Treinamento presencial intensivo com prática em modelos reais e certificado oficial.',
      syllabus: ['Geometria craniana', 'Navalhete tradicional', 'Marketing para barbeiros'],
      imageUrl: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=800&q=80',
      availableSpots: 8,
      startDate: 'Em Breve',
      category: 'Cortes & Fade'
    };
    const updated = [newCourse, ...localCourses];
    setLocalCourses(updated);
    onUpdateCourses(updated);
    setEditingCourseId(newId);
    notify('Novo curso adicionado! Edite os detalhes.');
  };

  const handleDeleteCourse = (id: string) => {
    const updated = localCourses.filter((c) => c.id !== id);
    setLocalCourses(updated);
    onUpdateCourses(updated);
    notify('Curso removido.');
  };

  // --- BARBER ACTIONS ---
  const handleBarberChange = (id: string, field: keyof Barber, value: any) => {
    setLocalBarbers((prev) =>
      prev.map((b) => (b.id === id ? { ...b, [field]: value } : b))
    );
  };

  const handleSaveBarbers = () => {
    const mergedBarbers = localBarbers.map((b) => {
      const draftSpec = barberSpecialtiesDraft[b.id];
      if (draftSpec !== undefined) {
        const parsedSpecs = draftSpec
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
        return {
          ...b,
          specialties: parsedSpecs.length > 0 ? parsedSpecs : b.specialties
        };
      }
      return b;
    });
    setLocalBarbers(mergedBarbers);
    onUpdateBarbers(mergedBarbers);
    setBarberSpecialtiesDraft({});
    setEditingBarberId(null);
    notify('Equipe de barbeiros e legendas atualizadas na nuvem!');
  };

  const handleDeleteBarber = (id: string, name: string) => {
    if (localBarbers.length <= 1) {
      notify('Atenção: A barbearia precisa manter pelo menos um barbeiro na equipe.');
      return;
    }
    const updated = localBarbers.filter((b) => b.id !== id);
    setLocalBarbers(updated);
    onUpdateBarbers(updated);
    setBarberToDelete(null);
    if (editingBarberId === id) {
      setEditingBarberId(null);
    }
    notify(`Barbeiro "${name}" excluído com sucesso da equipe.`);
  };

  const handleAddNewBarber = () => {
    const newId = `barber-${Date.now()}`;
    const newBarber: Barber = {
      id: newId,
      name: 'Novo Barbeiro Profissional',
      nickname: 'Barbeiro',
      title: 'Especialista em Cortes & Fade',
      photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80',
      rating: 5.0,
      reviewCount: 10,
      experienceYears: 4,
      bio: 'Especialista em cortes contemporâneos, degradê navalhado e barba terapia clássica.',
      specialties: ['Degradê & Fade', 'Navalha Tradicional'],
      signatureService: 'Corte Tradicional na Tesoura',
      availableNext: 'Hoje',
      instagram: '@imperador.corte11',
      phone: '(21) 97425-6339',
      email: 'contato@barbeariaimperador.com',
      pin: '1234',
      commissionRate: 50
    };
    const updated = [...localBarbers, newBarber];
    setLocalBarbers(updated);
    onUpdateBarbers(updated);
    setBarberSpecialtiesDraft((prev) => ({
      ...prev,
      [newId]: newBarber.specialties.join(', ')
    }));
    setEditingBarberId(newId);
    notify('Novo barbeiro cadastrado! Edite a legenda, detalhes e WhatsApp abaixo.');
  };

  // --- SCHEDULE ACTIONS ---
  const scheduleDisplayBlockedSlots = useMemo<BlockedSlot[]>(() => {
    const extraBooked: BlockedSlot[] = [];
    for (const key of bookedSlotKeys) {
      const parts = key.split('|');
      if (parts.length !== 3) continue;
      const [barberId, date, time] = parts;
      const alreadyInAppointments = appointments.some(
        (a) =>
          (a.status === 'pending_approval' || a.status === 'confirmed' || a.status === 'in_progress') &&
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
          reason: 'Horário já reservado por cliente',
        });
      }
    }
    return [...blockedSlots, ...extraBooked];
  }, [blockedSlots, bookedSlotKeys, appointments]);

  const currentSlotAvailabilities: SlotAvailability[] = computeSlotAvailability(
    baseTimeSlots,
    selectedScheduleDate,
    selectedScheduleBarberId,
    appointments,
    scheduleDisplayBlockedSlots
  );

  const handleToggleBlockSlot = (time: string, isBlocked: boolean) => {
    if (isBlocked) {
      const updated = blockedSlots.filter(
        (b) =>
          !(
            b.date === selectedScheduleDate &&
            b.time === time &&
            b.barberId === selectedScheduleBarberId
          )
      );
      onUpdateBlockedSlots(updated);
      notify(`Horário ${time} liberado!`);
    } else {
      const newBlock: BlockedSlot = {
        id: `blk-${Date.now()}-${Math.random()}`,
        date: selectedScheduleDate,
        time: time,
        barberId: selectedScheduleBarberId,
        reason: 'Bloqueado pelo Administrador'
      };
      const updated = [...blockedSlots, newBlock];
      onUpdateBlockedSlots(updated);
      notify(`Horário ${time} bloqueado.`);
    }
  };

  const handleBlockAllSlotsForDay = () => {
    const newBlocks: BlockedSlot[] = [];
    currentSlotAvailabilities.forEach((slot) => {
      if (slot.status === 'available') {
        newBlocks.push({
          id: `blk-${Date.now()}-${Math.random()}`,
          date: selectedScheduleDate,
          time: slot.time,
          barberId: selectedScheduleBarberId,
          reason: 'Dia Fechado pelo ADM'
        });
      }
    });
    onUpdateBlockedSlots([...blockedSlots, ...newBlocks]);
    notify(`Todos os horários de ${selectedScheduleDate} bloqueados.`);
  };

  const handleUnblockAllSlotsForDay = () => {
    const updated = blockedSlots.filter(
      (b) =>
        !(
          b.date === selectedScheduleDate &&
          (selectedScheduleBarberId === 'all' || b.barberId === selectedScheduleBarberId)
        )
    );
    onUpdateBlockedSlots(updated);
    notify(`Horários de ${selectedScheduleDate} liberados.`);
  };

  const handleAddCustomBaseSlot = () => {
    if (!newCustomTimeSlot || !newCustomTimeSlot.includes(':')) {
      notify('Digite um horário válido no formato HH:MM (ex: 18:30).');
      return;
    }
    if (baseTimeSlots.includes(newCustomTimeSlot)) {
      notify('Este horário já existe na grade.');
      return;
    }
    const updated = [...baseTimeSlots, newCustomTimeSlot].sort();
    onUpdateBaseTimeSlots(updated);
    setNewCustomTimeSlot('');
    notify(`Horário ${newCustomTimeSlot} adicionado à grade!`);
  };

  const handleRemoveBaseSlot = (time: string) => {
    const updated = baseTimeSlots.filter((t) => t !== time);
    onUpdateBaseTimeSlots(updated);
    notify(`Horário ${time} removido da grade.`);
  };

  // --- APPOINTMENTS ACTIONS ---
  const handleToggleAppointmentStatus = (
    id: string,
    newStatus: 'pending_approval' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled'
  ) => {
    const updated = appointments.map((a) => (a.id === id ? { ...a, status: newStatus } : a));
    onUpdateAppointments(updated);
    const labelMap: Record<string, string> = {
      pending_approval: 'Aguardando Liberação',
      confirmed: 'Confirmado e Liberado',
      in_progress: 'Em Andamento',
      completed: 'Concluído',
      cancelled: 'Cancelado (Horário liberado na agenda)'
    };
    notify(`Status alterado para "${labelMap[newStatus] || newStatus}".`);
  };

  const handleApproveWithPaymentMode = (id: string, mode: 'none' | 'fee' | 'full') => {
    const target = appointments.find((a) => a.id === id);
    const feeAmt = target ? resolveAppointmentFeeAmount(target, localPixConfig) : 0;
    const updated = appointments.map((a) => {
      if (a.id !== id) return a;
      if (mode === 'fee') {
        const effectiveFee = resolveAppointmentFeeAmount(a, localPixConfig);
        return {
          ...a,
          status: 'confirmed' as const,
          paymentStatus: 'partial' as const,
          pixStatus: 'paid' as const,
          paymentMethod: 'pix' as const,
          paymentType: 'sinal' as const,
          pixAmount: effectiveFee,
          clientPaymentChoice: 'paid_with_receipt' as const,
        };
      }
      if (mode === 'full') {
        return {
          ...a,
          status: 'confirmed' as const,
          paymentStatus: 'paid' as const,
          pixStatus: 'paid' as const,
          paymentMethod: 'pix' as const,
          paymentType: 'total' as const,
          pixAmount: a.price,
          clientPaymentChoice: 'paid_with_receipt' as const,
        };
      }
      return {
        ...a,
        status: 'confirmed' as const,
      };
    });
    onUpdateAppointments(updated);
    if (onUpdateNotifications) {
      const hasUnreadMatch = notifications.some((n) => n.appointmentId === id && !n.read);
      if (hasUnreadMatch) {
        onUpdateNotifications(
          notifications.map((n) => (n.appointmentId === id ? { ...n, read: true } : n))
        );
      }
    }
    if (mode === 'fee') {
      notify(
        `Taxa (${formatCurrencyBRL(feeAmt)}) confirmada e horário LIBERADO! Restante fica pendente para o serviço.`
      );
    } else if (mode === 'full') {
      notify('Pagamento TOTAL confirmado e horário LIBERADO! Envie a confirmação no WhatsApp do cliente.');
    } else {
      notify('Horário confirmado e LIBERADO! Envie a confirmação no WhatsApp do cliente.');
    }
  };

  const handleSetAdminPaymentMode = (id: string, mode: 'pending' | 'partial' | 'paid') => {
    const target = appointments.find((a) => a.id === id);
    const feeAmt = target ? resolveAppointmentFeeAmount(target, localPixConfig) : 0;
    const updated = appointments.map((a) => {
      if (a.id !== id) return a;
      if (mode === 'partial') {
        const effectiveFee = resolveAppointmentFeeAmount(a, localPixConfig);
        return {
          ...a,
          paymentStatus: 'partial' as const,
          pixStatus: 'paid' as const,
          paymentMethod: 'pix' as const,
          paymentType: 'sinal' as const,
          pixAmount: effectiveFee,
          clientPaymentChoice: 'paid_with_receipt' as const,
        };
      }
      if (mode === 'paid') {
        return {
          ...a,
          paymentStatus: 'paid' as const,
          pixStatus: 'paid' as const,
          paymentMethod: 'pix' as const,
          paymentType: 'total' as const,
          pixAmount: a.price,
          clientPaymentChoice: 'paid_with_receipt' as const,
        };
      }
      return {
        ...a,
        paymentStatus: 'pending' as const,
        pixStatus: 'pending' as const,
        pixAmount: 0,
      };
    });
    onUpdateAppointments(updated);
    if (mode === 'partial') {
      notify(`Marcado como TAXA PAGA (${formatCurrencyBRL(feeAmt)}) — falta pagar o restante do serviço.`);
    } else if (mode === 'paid') {
      notify('Marcado como PAGO TODO O SERVIÇO (Quitado)!');
    } else {
      notify('Pagamento marcado como PENDENTE.');
    }
  };

  const filteredAppointments = useMemo(() => {
    return appointments.filter((appt) => {
      const matchesSearch =
        appt.clientName.toLowerCase().includes(appointmentSearch.toLowerCase()) ||
        appt.clientPhone?.toLowerCase().includes(appointmentSearch.toLowerCase()) ||
        appt.serviceName.toLowerCase().includes(appointmentSearch.toLowerCase()) ||
        appt.id.toLowerCase().includes(appointmentSearch.toLowerCase());

      const matchesStatus =
        appointmentStatusFilter === 'all' || appt.status === appointmentStatusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [appointments, appointmentSearch, appointmentStatusFilter]);

  // --- VIP & REWARDS ACTIONS ---
  const handleRewardChange = (id: string, field: keyof Reward, value: any) => {
    setLocalRewards((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const handleSaveReward = (id: string) => {
    onUpdateRewards(localRewards);
    setEditingRewardId(null);
    notify('Benefício VIP e valores salvos!');
  };

  const handleDeleteReward = (id: string) => {
    const updated = localRewards.filter((r) => r.id !== id);
    setLocalRewards(updated);
    onUpdateRewards(updated);
    notify('Benefício removido do Clube VIP.');
  };

  const handleCreateNewReward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReward.title.trim()) {
      notify('Por favor, digite o título do benefício.');
      return;
    }
    const created: Reward = {
      id: `rew-${Date.now()}`,
      title: newReward.title.trim(),
      pointsCost: Number(newReward.pointsCost) || 100,
      priceValue: Number(newReward.priceValue) || 0,
      category: newReward.category,
      description: newReward.description.trim() || 'Benefício VIP exclusivo para membros.',
      claimed: false
    };

    const updated = [created, ...localRewards];
    setLocalRewards(updated);
    onUpdateRewards(updated);
    setIsAddingNewReward(false);
    setNewReward({
      title: '',
      pointsCost: 500,
      priceValue: 50.0,
      category: 'Serviços',
      description: '',
      claimed: false
    });
    notify(`Novo benefício "${created.title}" cadastrado com sucesso!`);
  };

  const handleSaveVipConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateVipConfig(localVipConfig);
    notify('Pacotes mensais, regras de fidelidade e preços do Clube VIP atualizados!');
  };

  const handleUpdateVipPlan = (planId: string, field: keyof VipSubscriptionPlan, value: any) => {
    const currentPlans =
      localVipConfig.plans && localVipConfig.plans.length > 0 ? localVipConfig.plans : DEFAULT_VIP_PLANS;
    const updatedPlans = currentPlans.map((plan) =>
      plan.id === planId ? { ...plan, [field]: value } : plan
    );
    setLocalVipConfig({ ...localVipConfig, plans: updatedPlans });
  };

  // --- ADMIN MANUAL VIP SUBSCRIBER ACTIONS ---
  const activePlansList =
    localVipConfig.plans && localVipConfig.plans.length > 0 ? localVipConfig.plans : DEFAULT_VIP_PLANS;

  const getVipPlanLabel = (planId?: string) => {
    const normalized = (planId || '').toLowerCase();
    const matched = activePlansList.find((p) => p.id.toLowerCase() === normalized);
    if (matched) return matched.name;
    if (normalized === 'bronze' || normalized === 'vip-bronze') return 'VIP Bronze';
    if (normalized === 'prata' || normalized === 'vip-prata') return 'VIP Prata';
    return 'VIP Ouro';
  };

  const vipClientCandidates = useMemo(() => {
    const map = new Map<string, { key: string; name: string; phone: string; email?: string }>();
    registeredClients.forEach((client) => {
      const cleanPhone = (client.phone || '').replace(/\D/g, '');
      const cleanEmail = (client.email || '').trim().toLowerCase();
      const key = cleanPhone || cleanEmail || client.id;
      if (!key) return;
      map.set(key, {
        key,
        name: client.name,
        phone: client.phone || '',
        email: cleanEmail || undefined
      });
    });
    appointments.forEach((appt) => {
      const cleanPhone = (appt.clientPhone || '').replace(/\D/g, '');
      const key = cleanPhone || appt.clientName.toLowerCase();
      if (!key) return;
      const existing = map.get(key);
      if (existing) {
        if (!existing.phone && appt.clientPhone) existing.phone = appt.clientPhone;
      } else {
        map.set(key, {
          key,
          name: appt.clientName,
          phone: appt.clientPhone || ''
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [registeredClients, appointments]);

  const filteredVipSubscribers = useMemo(() => {
    const q = vipSubscriberSearch.trim().toLowerCase();
    const qDigits = vipSubscriberSearch.replace(/\D/g, '');
    return [...vipSubscribers]
      .filter((sub) => {
        if (!q && !qDigits) return true;
        const planLabel = getVipPlanLabel(sub.planId).toLowerCase();
        const matchName = sub.clientName.toLowerCase().includes(q);
        const matchEmail = (sub.clientEmail || '').toLowerCase().includes(q);
        const matchPlan = planLabel.includes(q);
        const matchPhone = qDigits.length >= 3 && (sub.clientPhone || '').replace(/\D/g, '').includes(qDigits);
        return matchName || matchEmail || matchPlan || matchPhone;
      })
      .sort((a, b) => {
        if (a.status === 'active' && b.status !== 'active') return -1;
        if (a.status !== 'active' && b.status === 'active') return 1;
        return a.clientName.localeCompare(b.clientName);
      });
  }, [vipSubscribers, vipSubscriberSearch, activePlansList]);

  const handleSelectManualVipCandidate = (candidateKey: string) => {
    setManualVipClientKey(candidateKey);
    if (!candidateKey) return;
    const found = vipClientCandidates.find((c) => c.key === candidateKey);
    if (found) {
      setManualVipName(found.name);
      setManualVipPhone(found.phone);
      setManualVipEmail(found.email || '');
    }
  };

  const handleAdminGrantManualVip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateVipSubscribers) return;
    const trimmedName = manualVipName.trim();
    const digits = manualVipPhone.replace(/\D/g, '');
    if (!trimmedName || digits.length < 8) {
      notify('Informe o nome completo e um WhatsApp válido (com DDD).');
      return;
    }

    const normalizedEmail = manualVipEmail.trim().toLowerCase();
    const matchedClient = registeredClients.find((c) => {
      if (normalizedEmail && (c.email || '').trim().toLowerCase() === normalizedEmail) return true;
      const cDigits = (c.phone || '').replace(/\D/g, '');
      return cDigits.length >= 8 && cDigits === digits;
    });

    const planLabel = getVipPlanLabel(manualVipPlanId);
    const paymentLabels: Record<string, string> = {
      dinheiro: 'Dinheiro (Em Espécie)',
      pix: 'Pix',
      cartao: 'Cartão',
      cortesia: 'Cortesia / Admin'
    };

    const existingSub = vipSubscribers.find((sub) => {
      const subDigits = (sub.clientPhone || '').replace(/\D/g, '');
      const subEmail = (sub.clientEmail || '').trim().toLowerCase();
      if (digits.length >= 8 && subDigits.length >= 8 && subDigits === digits) return true;
      if (normalizedEmail && subEmail && subEmail === normalizedEmail) return true;
      return false;
    });

    const todayStr = new Date().toISOString().split('T')[0];
    const defaultValidUntil = (() => {
      const d = new Date();
      d.setDate(d.getDate() + 30);
      return d.toISOString().split('T')[0];
    })();

    const finalNotes =
      manualVipNotes.trim() || `Liberado manualmente no ADM (${paymentLabels[manualVipPaymentMethod] || 'Presencial'})`;

    let updatedList: VipSubscriber[];
    if (existingSub) {
      updatedList = vipSubscribers.map((sub) =>
        sub.id === existingSub.id
          ? {
              ...sub,
              clientName: trimmedName,
              clientPhone: manualVipPhone.trim(),
              clientEmail: normalizedEmail || matchedClient?.email || sub.clientEmail,
              planId: manualVipPlanId,
              status: 'active',
              startedAt: sub.startedAt || todayStr,
              validUntil: manualVipValidUntil || defaultValidUntil,
              paymentMethod: manualVipPaymentMethod,
              notes: finalNotes
            }
          : sub
      );
    } else {
      const newSub: VipSubscriber = {
        id: `vip-sub-${Date.now()}`,
        clientName: trimmedName,
        clientPhone: manualVipPhone.trim(),
        clientEmail: normalizedEmail || matchedClient?.email,
        planId: manualVipPlanId,
        status: 'active',
        startedAt: todayStr,
        validUntil: manualVipValidUntil || defaultValidUntil,
        paymentMethod: manualVipPaymentMethod,
        notes: finalNotes
      };
      updatedList = [newSub, ...vipSubscribers];
    }

    onUpdateVipSubscribers(updatedList);
    setManualVipClientKey('');
    setManualVipName('');
    setManualVipPhone('');
    setManualVipEmail('');
    setManualVipNotes('');
    setIsAddingManualVip(false);
    notify(`${planLabel} liberado para ${trimmedName} e salvo na nuvem!`);
  };

  const handleAdminChangeVipPlan = (subId: string, newPlanId: 'bronze' | 'prata' | 'ouro') => {
    if (!onUpdateVipSubscribers) return;
    const planLabel = getVipPlanLabel(newPlanId);
    const updatedList = vipSubscribers.map((sub) =>
      sub.id === subId
        ? {
            ...sub,
            planId: newPlanId,
            status: 'active' as const
          }
        : sub
    );
    onUpdateVipSubscribers(updatedList);
    notify(`Plano atualizado para ${planLabel}!`);
  };

  const handleAdminRevokeVip = (sub: VipSubscriber) => {
    if (!onUpdateVipSubscribers) return;
    const updatedList = vipSubscribers.filter((item) => item.id !== sub.id);
    onUpdateVipSubscribers(updatedList);
    setVipToRevokeId(null);
    notify(`VIP removido de ${sub.clientName}. Acesso voltou para cliente comum.`);
  };

  const handleSavePixConfig = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (onUpdatePixConfig) {
      onUpdatePixConfig(localPixConfig);
    }
    notify('Configurações do Pix salvas e ativadas no checkout!');
  };

  const handleToggleBookingPaymentPolicy = (policy: 'free_or_optional' | 'require_payment') => {
    const updated: PixConfig = {
      ...localPixConfig,
      bookingPaymentPolicy: policy
    };
    setLocalPixConfig(updated);
    if (onUpdatePixConfig) {
      onUpdatePixConfig(updated);
    }
    notify(
      policy === 'require_payment'
        ? 'Regra ativada: Cliente só marca horário mediante pagamento via Pix!'
        : 'Regra ativada: Clientes liberados para marcar horário sem pagar antes!'
    );
  };

  const parseFeeAmountInput = (raw: string): number => {
    const normalized = raw.replace(',', '.').replace(/[^0-9.]/g, '');
    const parsed = parseFloat(normalized);
    return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed * 100) / 100) : 0;
  };

  const handleSpecialFeeDraftChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9.,]/g, '');
    setSpecialFeeAmountDraft(cleaned);
    const parsed = parseFeeAmountInput(cleaned);
    setLocalPixConfig((prev) => ({
      ...prev,
      specialFeeAmount: parsed
    }));
  };

  const handleQuickSaveSpecialFee = () => {
    const parsed = parseFeeAmountInput(specialFeeAmountDraft);
    const updated: PixConfig = {
      ...localPixConfig,
      specialFeeAmount: parsed
    };
    setLocalPixConfig(updated);
    setSpecialFeeAmountDraft(String(parsed));
    if (onUpdatePixConfig) {
      onUpdatePixConfig(updated);
    }
    notify(`Taxa para marcar a vez atualizada para ${formatCurrencyBRL(parsed)} (à parte do serviço)!`);
  };

  const handleToggleSpecialDateFee = () => {
    const nextEnabled = !localPixConfig.specialFeeEnabled;
    const updated: PixConfig = {
      ...localPixConfig,
      specialFeeEnabled: nextEnabled
    };
    setLocalPixConfig(updated);
    if (onUpdatePixConfig) {
      onUpdatePixConfig(updated);
    }
    notify(
      nextEnabled
        ? `Taxa para marcar a vez ativada (${formatCurrencyBRL(updated.specialFeeAmount || 20)} à parte do serviço)!`
        : 'Taxa para marcar a vez desativada.'
    );
  };

  const handleSaveSpecialties = () => {
    if (onUpdateSpecialties) {
      onUpdateSpecialties(localSpecialties);
    }
    notify('Todos os filtros dos Barbeiros foram atualizados no site!');
  };

  const handleSpecialtyChange = (id: string, field: 'label' | 'filterKeyword', value: string) => {
    setLocalSpecialties((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  const handleAddSpecialty = () => {
    const newId = `spec-${Date.now()}`;
    const newCat: SpecialtyCategory = {
      id: newId,
      label: 'Novo Filtro',
      filterKeyword: ''
    };
    setLocalSpecialties([...localSpecialties, newCat]);
    notify('Novo botão de filtro adicionado! Digite o nome e clique em Salvar.');
  };

  const handleRemoveSpecialty = (id: string) => {
    if (localSpecialties.length <= 1) {
      notify('Você deve manter pelo menos uma aba de filtro.');
      return;
    }
    setLocalSpecialties(localSpecialties.filter((s) => s.id !== id));
  };

  const handleResetSpecialties = () => {
    setLocalSpecialties(DEFAULT_SPECIALTY_CATEGORIES);
    if (onUpdateSpecialties) {
      onUpdateSpecialties(DEFAULT_SPECIALTY_CATEGORIES);
    }
    notify('Os 5 filtros originais foram restaurados com sucesso!');
  };

  const filteredRewards = useMemo(() => {
    return localRewards.filter((r) => {
      const matchesSearch =
        r.title.toLowerCase().includes(rewardSearch.toLowerCase()) ||
        r.description.toLowerCase().includes(rewardSearch.toLowerCase()) ||
        r.category.toLowerCase().includes(rewardSearch.toLowerCase());
      const matchesCategory =
        rewardCategoryFilter === 'all' || r.category === rewardCategoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [localRewards, rewardSearch, rewardCategoryFilter]);

  // Financial Stats
  const revenueToday = appointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((sum, a) => sum + a.price, 0);

  const bookedCount = currentSlotAvailabilities.filter((s) => s.status === 'booked' || s.status === 'in_progress').length;
  const blockedCount = currentSlotAvailabilities.filter((s) => s.status === 'blocked').length;
  const availableCount = currentSlotAvailabilities.filter((s) => s.status === 'available').length;

  return (
    <div className="w-full min-h-screen bg-[#0C0D0E] text-[#E3E2E3] pb-28 md:pb-16 animate-in fade-in duration-200">
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 bg-[#F59E0B] text-[#0C0D0E] font-bold text-xs rounded-full shadow-2xl flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 stroke-[3]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* TOP ADMIN CONTROL BAR - RESPONSIVE & MOBILE ERGONOMIC */}
      <div
        className="sticky top-0 z-40 bg-[#151719]/95 backdrop-blur-md border-b border-[#F59E0B]/30 px-3 sm:px-6 md:px-8 pb-2.5 sm:pb-3.5 shadow-xl"
        style={{ paddingTop: 'calc(0.625rem + env(safe-area-inset-top))' }}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#F59E0B] text-[#0C0D0E] flex items-center justify-center font-bold shadow-[0_0_15px_rgba(245,158,11,0.3)] shrink-0">
                <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-[#F3F4F6] truncate">
                    Painel Gestão
                  </span>
                  <span className="text-[8px] sm:text-[9px] font-bold uppercase bg-[#86efac]/15 text-[#86efac] border border-[#86efac]/30 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                    Proprietário
                  </span>
                </div>
                <span className="text-[10px] sm:text-[11px] text-[#9CA3AF] truncate block">
                  {atelierConfig.name}
                </span>
              </div>
            </div>

            {/* Mobile Exit Button right in top row for 1-tap thumb access */}
            <button
              onClick={() => {
                onUpdateServices(localServices);
                onUpdateGallery(localGallery);
                onUpdateCourses(localCourses);
                onUpdateBarbers(localBarbers);
                onUpdateAtelierConfig(localConfig);
                onExitAdmin();
              }}
              className="sm:hidden h-8 px-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-[11px] uppercase tracking-wider flex items-center gap-1.5 shadow-md shrink-0 active:scale-95"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Ver Site</span>
            </button>
          </div>

          {/* Quick Actions (Desktop + Tablet + Mobile Strip) */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end pt-1 sm:pt-0 border-t sm:border-t-0 border-white/[0.06]">
            {!isCloudAdminConnected ? (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await signInWithGoogle();
                    notify('Conta Google conectada para sincronização em nuvem!');
                  } catch {
                    notify('Conecte sua conta Google (jackson.tcrx@gmail.com) para sincronizar celulares.');
                  }
                }}
                className="h-8 sm:h-9 px-2.5 rounded-lg bg-white hover:bg-gray-100 text-[#0C0D0E] font-black text-[11px] flex items-center gap-1.5 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                <span>Conectar Nuvem Google</span>
              </button>
            ) : (
              onForceSyncAllToCloud && (
                <button
                  type="button"
                  onClick={async () => {
                    onUpdateServices(localServices);
                    onUpdateGallery(localGallery);
                    onUpdateCourses(localCourses);
                    onUpdateBarbers(localBarbers);
                    onUpdateAtelierConfig(localConfig);
                    await onForceSyncAllToCloud();
                    notify('Tudo publicado na nuvem para todos os clientes!');
                  }}
                  className={`h-8 sm:h-9 px-2.5 rounded-lg text-[10px] sm:text-[11px] font-bold flex items-center gap-1.5 border transition-all ${
                    cloudSyncStatus === 'error'
                      ? 'bg-[#2A1715] border-[#ffb4ab]/50 text-[#ffb4ab]'
                      : cloudSyncStatus === 'saving'
                      ? 'bg-[#1D2125] border-[#F59E0B]/40 text-[#FBBF24]'
                      : 'bg-[#111913] border-[#25D366]/40 text-[#86efac] hover:bg-[#162519]'
                  }`}
                  title={cloudSyncError || 'Publicar alterações na nuvem para todos os aparelhos'}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {cloudSyncStatus === 'saving'
                      ? 'Salvando Nuvem...'
                      : cloudSyncStatus === 'error'
                      ? 'Erro Nuvem — Toque p/ Reenviar'
                      : 'Nuvem Sincronizada · Reenviar'}
                  </span>
                </button>
              )
            )}

            {onRefreshCloudData && (
              <button
                type="button"
                onClick={handleManualCloudRefresh}
                disabled={isRefreshingCloud}
                className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-[#1D2125] hover:bg-[#252A30] disabled:opacity-60 border border-[#F59E0B]/45 text-[#FBBF24] text-[11px] font-black flex items-center gap-1.5 transition-all active:scale-95"
                title={
                  lastCloudSyncAt
                    ? `Atualizar chamados e agendamentos da nuvem (última sync: ${lastCloudSyncAt})`
                    : 'Atualizar chamados e agendamentos direto da nuvem'
                }
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingCloud ? 'animate-spin' : ''}`} />
                <span>{isRefreshingCloud ? 'Atualizando...' : 'Atualizar Nuvem'}</span>
                {lastCloudSyncAt && !isRefreshingCloud && (
                  <span className="hidden lg:inline text-[9px] font-mono text-[#9CA3AF]">
                    ({lastCloudSyncAt})
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsNotifDrawerOpen((o) => !o)}
              className={`relative h-8 sm:h-9 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                unreadNotifsCount > 0
                  ? 'bg-[#142318] border-[#25D366]/60 text-[#86efac] shadow-[0_0_12px_rgba(37,211,102,0.2)]'
                  : 'bg-[#1D2125] border-white/10 text-[#F3F4F6] hover:border-[#F59E0B]/40'
              }`}
              title="Central de Chamadas ao Vivo (Notificações de Agendamento)"
            >
              <Bell className={`w-3.5 h-3.5 ${unreadNotifsCount > 0 ? 'text-[#25D366] animate-bounce' : 'text-[#F59E0B]'}`} />
              <span className="hidden lg:inline">Chamadas</span>
              {unreadNotifsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black bg-[#EF4444] text-white">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            {onOpenSharePhones && (
              <button
                type="button"
                onClick={onOpenSharePhones}
                className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-[#1D2125] hover:bg-[#25282C] text-[#FBBF24] border border-[#F59E0B]/40 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition-all"
              >
                <QrCode className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Abrir em Celulares</span>
              </button>
            )}

            <button
              onClick={() => {
                onResetDefaults();
                notify('Dados originais restaurados com sucesso!');
              }}
              className="h-8 sm:h-9 px-2 rounded-lg text-[10px] sm:text-xs text-[#9CA3AF] hover:text-[#F59E0B] flex items-center gap-1"
              title="Restaurar dados padrões de fábrica"
            >
              <RefreshCw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Restaurar Padrões</span>
              <span className="sm:hidden">Reset</span>
            </button>

            <button
              onClick={() => {
                onUpdateServices(localServices);
                onUpdateGallery(localGallery);
                onUpdateCourses(localCourses);
                onUpdateBarbers(localBarbers);
                onUpdateAtelierConfig(localConfig);
                onExitAdmin();
              }}
              className="hidden sm:flex h-9 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider items-center gap-2 shadow-lg transition-all"
            >
              <Eye className="w-4 h-4" />
              <span>Ver Site como Cliente</span>
            </button>
          </div>
        </div>

        {/* Expandable Live Calls Notification Drawer for Owner */}
        {isNotifDrawerOpen && (
          <div className="max-w-7xl mx-auto mt-3 pt-3 border-t border-white/10">
            <div className="rounded-2xl bg-[#0C0D0E] border border-[#25D366]/35 p-3.5 sm:p-4 space-y-3 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#25D366]" />
                  <strong className="text-xs sm:text-sm font-black text-[#F3F4F6]">
                    Central de Chamadas ao Vivo ({unreadNotifsCount} não lida{unreadNotifsCount === 1 ? '' : 's'})
                  </strong>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onRefreshCloudData && (
                    <button
                      type="button"
                      onClick={handleManualCloudRefresh}
                      disabled={isRefreshingCloud}
                      className="px-2.5 py-1 rounded-lg bg-[#1D2125] hover:bg-[#25282c] disabled:opacity-60 text-[11px] font-black text-[#FBBF24] border border-[#F59E0B]/40 flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3 h-3 ${isRefreshingCloud ? 'animate-spin' : ''}`} />
                      <span>{isRefreshingCloud ? 'Buscando...' : 'Atualizar Agora'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      playNotificationChime();
                      notify('Som de chamada testado!');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#1D2125] hover:bg-[#25282c] text-[11px] font-bold text-[#FBBF24] border border-[#F59E0B]/30"
                  >
                    Testar Som
                  </button>
                  {unreadNotifsCount > 0 && onUpdateNotifications && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateNotifications(notifications.map((n) => ({ ...n, read: true })));
                        notify('Todas as chamadas marcadas como lidas.');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#142318] text-[11px] font-bold text-[#86efac] border border-[#25D366]/30"
                    >
                      Marcar Todas Lidas
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsNotifDrawerOpen(false)}
                    className="p-1 text-[#9CA3AF] hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {notifications.length === 0 ? (
                <p className="text-xs text-[#9CA3AF] py-3 text-center">
                  Nenhuma chamada recebida ainda. Assim que um cliente agendar, ela aparecerá aqui com som em tempo real.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {notifications.slice(0, 15).map((n) => {
                    const targetBarber = localBarbers.find((b) => b.id === n.barberId);
                    const matchingAppt = appointments.find((a) => a.id === n.appointmentId);
                    const paySummary = getWhatsAppPaymentSummaryLines(
                      matchingAppt || {
                        id: n.appointmentId,
                        clientName: n.clientName,
                        clientPhone: n.clientPhone,
                        serviceName: n.serviceName,
                        dateFormatted: n.dateFormatted,
                        time: n.time,
                        price: n.price,
                        clientPaymentChoice: n.clientPaymentChoice,
                      }
                    );
                    const cleanDigits = (n.clientPhone || '').replace(/\D/g, '');
                    const waPhone = cleanDigits.length <= 11 ? `55${cleanDigits}` : cleanDigits;
                    const isMatchingPending = matchingAppt?.status === 'pending_approval';
                    const isMatchingConfirmed = matchingAppt?.status === 'confirmed';
                    const feeAmt = matchingAppt ? resolveAppointmentFeeAmount(matchingAppt, localPixConfig) : 0;
                    const hasSplitFeeOption = Boolean(matchingAppt && feeAmt > 0 && feeAmt < matchingAppt.price - 0.01);
                    const waHref =
                      isMatchingConfirmed && matchingAppt
                        ? formatClientApprovalWhatsAppUrl(matchingAppt.clientPhone, matchingAppt)
                        : `https://wa.me/${waPhone}?text=${encodeURIComponent(
                            `Olá ${n.clientName}! Recebemos sua pré-reserva na Barbearia IMPERADOR (${n.serviceName}) para ${n.dateFormatted} às ${n.time}. Situação do pagamento: ${paySummary.statusLabel}.`
                          )}`;
                    return (
                      <div
                        key={n.id}
                        className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                          isMatchingPending
                            ? 'bg-[#221A0E] border-[#F59E0B]/55'
                            : !n.read
                            ? 'bg-[#142318]/80 border-[#25D366]/45'
                            : 'bg-[#151719] border-white/[0.06] opacity-80'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {!n.read && <span className="w-2 h-2 rounded-full bg-[#25D366] animate-ping" />}
                            <strong className="text-[#F3F4F6]">{n.clientName}</strong>
                            <span className="font-mono text-[10px] text-[#FBBF24] bg-[#F59E0B]/10 px-1.5 py-0.5 rounded">
                              {n.dateFormatted} · {n.time}
                            </span>
                            {isMatchingPending && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/40">
                                Aguardando Liberação
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                paySummary.isPaidDeclaration
                                  ? paySummary.isPartialPaid
                                    ? 'text-[#FDE68A] bg-[#221A10] border-[#F59E0B]/35'
                                    : 'text-[#86efac] bg-[#142318] border-[#25D366]/40'
                                  : 'text-[#ffb4ab] bg-[#241315] border-red-400/35'
                              }`}
                            >
                              {paySummary.isPartialPaid
                                ? `Taxa ${formatCurrencyBRL(paySummary.paidAmount)} Paga · Falta ${formatCurrencyBRL(paySummary.remainingAmount)}`
                                : paySummary.statusLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#9CA3AF]">
                            {n.serviceName} · Barbeiro: <strong className="text-white">{targetBarber?.name || matchingAppt?.barberName || 'Profissional'}</strong> · Total: {formatCurrencyBRL(n.price)}
                            {!paySummary.isVipFree && (
                              <>
                                {' '}· <span className="text-[#86efac]">Pago: {formatCurrencyBRL(paySummary.paidAmount)}</span> ·{' '}
                                <span className={paySummary.remainingAmount > 0 ? 'text-[#FBBF24] font-bold' : 'text-[#86efac]'}>
                                  Falta: {formatCurrencyBRL(paySummary.remainingAmount)}
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {isMatchingPending && matchingAppt && (
                            <>
                              {hasSplitFeeOption && (
                                <button
                                  type="button"
                                  onClick={() => handleApproveWithPaymentMode(matchingAppt.id, 'fee')}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-[11px] flex items-center gap-1"
                                  title={`Confirmar só a taxa de ${formatCurrencyBRL(feeAmt)} e liberar o horário`}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Pago Taxa ({formatCurrencyBRL(feeAmt)}) + Liberar</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleApproveWithPaymentMode(matchingAppt.id, 'full')}
                                className="px-2.5 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#052e16] font-black text-[11px] flex items-center gap-1"
                                title="Confirmar pagamento completo de todo o serviço e liberar"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>
                                  {hasSplitFeeOption
                                    ? `Pago Tudo (${formatCurrencyBRL(matchingAppt.price)}) + Liberar`
                                    : 'Pago ✓ + Liberar'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApproveWithPaymentMode(matchingAppt.id, 'none')}
                                className="px-2.5 py-1.5 rounded-lg bg-[#1D2125] hover:bg-[#272c32] text-[#F3F4F6] border border-white/15 font-bold text-[11px] flex items-center gap-1"
                              >
                                <Unlock className="w-3 h-3 text-[#F59E0B]" />
                                <span>Só Liberar</span>
                              </button>
                            </>
                          )}
                          {cleanDigits.length >= 8 && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-[#25D366] text-[#0C0D0E] font-bold text-[11px] flex items-center gap-1"
                            >
                              <MessageCircle className="w-3 h-3 fill-current" />
                              <span>{isMatchingConfirmed ? 'Confirmar Cliente (Zap)' : 'WhatsApp'}</span>
                            </a>
                          )}
                          {!n.read && onUpdateNotifications && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateNotifications(
                                  notifications.map((item) =>
                                    item.id === n.id ? { ...item, read: true } : item
                                  )
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#1D2125] text-[#9CA3AF] hover:text-white border border-white/10 text-[11px] font-semibold"
                            >
                              Marcar Lida
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* DESKTOP & TABLET NAVIGATION TABS */}
      <div className="hidden md:block max-w-7xl mx-auto px-4 md:px-8 pt-4">
        <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3 overflow-x-auto scrollbar-thin scrollbar-thumb-white/10">
          {[
            {
              id: 'agendamentos',
              label: 'Agendamentos',
              icon: Calendar,
              badge: pendingApprovalCount > 0 ? `${pendingApprovalCount} pend.` : appointments.length,
              isRedBadge: pendingApprovalCount > 0,
            },
            { id: 'clientes', label: 'Clientes & Bloqueios', icon: Users, badge: blockedClients.length > 0 ? `${blockedClients.length} bloq.` : undefined, isRedBadge: blockedClients.length > 0 },
            { id: 'barbeiros', label: 'Barbeiros & Equipe (WhatsApp)', icon: Users, badge: localBarbers.length, isGreen: true },
            { id: 'servicos', label: 'Serviços & Preços', icon: Scissors, badge: localServices.length },
            { id: 'pix', label: 'Pix & QR Code', icon: QrCode },
            { id: 'horarios', label: 'Horários & Escala', icon: Clock },
            { id: 'metricas', label: 'Faturamento & Métricas', icon: BarChart3 },
            { id: 'vip', label: 'Clube VIP & Fidelidade', icon: Crown, badge: localRewards.length },
            { id: 'cursos', label: 'Cursos & Workshops', icon: GraduationCap, badge: localCourses.length },
            { id: 'temas', label: 'Temas & Foto da Home', icon: Camera },
            { id: 'galeria', label: 'Galeria & Portfólio', icon: ImageIcon, badge: localGallery.length },
            { id: 'atelier', label: 'Dados da Barbearia', icon: Settings }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => selectAdminTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                  isActive
                    ? tab.isGreen
                      ? 'bg-[#25D366] text-[#0C0D0E] font-black shadow-[0_0_15px_rgba(37,211,102,0.4)]'
                      : 'bg-[#F59E0B] text-[#0C0D0E] shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                    : tab.isGreen
                    ? 'bg-[#151719] text-[#86efac] hover:text-white border border-[#25D366]/30'
                    : 'bg-[#151719] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/[0.06]'
                }`}
              >
                <Icon className={`w-4 h-4 ${tab.isGreen && !isActive ? 'text-[#25D366]' : ''}`} />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      (tab as any).isRedBadge
                        ? 'bg-red-500 text-white font-black'
                        : isActive ? 'bg-[#0C0D0E] text-[#F59E0B]' : 'bg-white/10 text-white'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ADMIN TAB CONTENT AREA (SHOWS ONLY SELECTED TAB UPFRONT) */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-4 md:px-8 pt-3 sm:pt-5">
        {/* ========================================================================= */}
        {/* TAB: FATURAMENTO & MÉTRICAS                                              */}
        {/* ========================================================================= */}
        {activeTab === 'metricas' && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-[#151719] border border-[#F59E0B]/30 flex items-center justify-between gap-3 shadow-md">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">
                  Faturamento Previsto (Agenda Atual)
                </span>
                <strong className="text-xl sm:text-2xl font-black font-mono text-[#FBBF24] block mt-0.5">
                  {formatCurrencyBRL(revenueToday)}
                </strong>
              </div>
              <div className="text-right text-xs text-[#86efac] flex items-center gap-1.5 font-semibold">
                <TrendingUp className="w-4 h-4 shrink-0" />
                <span>
                  {pendingApprovalCount > 0 && `${pendingApprovalCount} aguardando liberação · `}
                  {appointments.filter((a) => a.status === 'confirmed').length} confirmados
                  {appointments.some((a) => a.status === 'in_progress') && ` · ${appointments.filter((a) => a.status === 'in_progress').length} em andamento`}
                </span>
              </div>
            </div>
            <MetricsScreen onOpenBookingQueue={() => selectAdminTab('agendamentos')} />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB: CLUBE VIP, FIDELIDADE & PRECIFICAÇÃO                                */}
        {/* ========================================================================= */}
        {activeTab === 'vip' && (
          <div className="space-y-6">
            {/* VIP Overview KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="p-4 rounded-xl bg-[#151719] border border-[#F59E0B]/30 shadow-md">
                <span className="text-[10px] uppercase font-bold text-[#F59E0B] block">Assinantes VIP Ativos</span>
                <strong className="text-xl font-black font-mono text-[#FBBF24]">
                  {vipSubscribers.filter((s) => s.status === 'active').length} clientes
                </strong>
                <span className="text-[10px] text-[#86efac] block mt-0.5">Sincronizados na nuvem</span>
              </div>

              <div className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
                <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Recompensas VIP</span>
                <strong className="text-xl font-black font-mono text-[#FBBF24]">
                  {localRewards.length} itens
                </strong>
                <span className="text-[10px] text-[#86efac] block mt-0.5">No catálogo ativo</span>
              </div>

              <div className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
                <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Planos Mensais VIP</span>
                <strong className="text-xl font-black font-mono text-[#F3F4F6]">
                  {formatCurrencyBRL(
                    Math.min(...(localVipConfig.plans?.map((p) => p.monthlyPrice) || [localVipConfig.monthlyVipSubscriptionPrice]))
                  )}
                </strong>
                <span className="text-[10px] text-[#F59E0B] block mt-0.5">
                  A partir de · {localVipConfig.plans?.length || 3} pacotes
                </span>
              </div>

              <div className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
                <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Pontuação por Real</span>
                <strong className="text-xl font-black font-mono text-[#FBBF24]">
                  {localVipConfig.pointsPerReal}x pts
                </strong>
                <span className="text-[10px] text-[#9CA3AF] block mt-0.5">A cada R$ 1,00 gasto</span>
              </div>

              <div className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md col-span-2 lg:col-span-1">
                <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Valor Total do Catálogo</span>
                <strong className="text-xl font-black font-mono text-[#86efac]">
                  {formatCurrencyBRL(localRewards.reduce((sum, r) => sum + (r.priceValue || 0), 0))}
                </strong>
                <span className="text-[10px] text-[#86efac] block mt-0.5">Em benefícios disponíveis</span>
              </div>
            </div>

            {/* SECTION 0: ASSINANTES VIP ATIVOS & LIBERAÇÃO MANUAL (DINHEIRO / ESPÉCIE / PIX / CARTÃO) */}
            <div className="bg-[#151719] p-4 sm:p-5 rounded-2xl border border-[#F59E0B]/30 shadow-lg space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-[#F59E0B]" />
                    <h3 className="text-sm font-bold text-[#F3F4F6]">
                      Assinantes VIP & Liberação Manual (Espécie / Pix / Cartão)
                    </h3>
                  </div>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    Libere o VIP manualmente para clientes que pagaram em dinheiro na barbearia, altere o plano ou remova o VIP quando desejar.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAddingManualVip((prev) => !prev)}
                  className="h-10 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 self-start sm:self-auto shadow-md shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isAddingManualVip ? 'Fechar Cadastro VIP' : '+ Liberar VIP (Espécie / Pix)'}</span>
                </button>
              </div>

              {isAddingManualVip && (
                <form
                  onSubmit={handleAdminGrantManualVip}
                  className="p-4 rounded-xl bg-[#0C0D0E] border border-[#F59E0B]/40 space-y-4 animate-in fade-in"
                >
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F59E0B] flex items-center gap-1.5">
                      <Crown className="w-4 h-4" />
                      Liberar Passe VIP Manualmente
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddingManualVip(false)}
                      className="text-xs text-[#9CA3AF] hover:text-white"
                    >
                      Cancelar
                    </button>
                  </div>

                  {vipClientCandidates.length > 0 && (
                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Puxar Cliente Já Cadastrado (Opcional)
                      </label>
                      <select
                        value={manualVipClientKey}
                        onChange={(e) => handleSelectManualVipCandidate(e.target.value)}
                        className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                      >
                        <option value="">-- Digitar novo cliente manualmente --</option>
                        {vipClientCandidates.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.name} {c.phone ? `· ${c.phone}` : ''} {c.email ? `(${c.email})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Nome do Cliente *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Carlos Eduardo"
                        value={manualVipName}
                        onChange={(e) => setManualVipName(e.target.value)}
                        className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        WhatsApp / Celular *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="(21) 99999-9999"
                        value={manualVipPhone}
                        onChange={(e) => setManualVipPhone(e.target.value)}
                        className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        E-mail Google (Opcional)
                      </label>
                      <input
                        type="email"
                        placeholder="cliente@gmail.com"
                        value={manualVipEmail}
                        onChange={(e) => setManualVipEmail(e.target.value)}
                        className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                        Plano VIP *
                      </label>
                      <select
                        value={manualVipPlanId}
                        onChange={(e) => setManualVipPlanId(e.target.value as 'bronze' | 'prata' | 'ouro')}
                        className="w-full h-10 px-3 bg-[#151719] border border-[#F59E0B]/40 rounded-lg text-[#FBBF24] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                      >
                        {activePlansList.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.name} ({formatCurrencyBRL(plan.monthlyPrice)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#86efac] block mb-1">
                        Forma de Pagamento *
                      </label>
                      <select
                        value={manualVipPaymentMethod}
                        onChange={(e) =>
                          setManualVipPaymentMethod(e.target.value as 'dinheiro' | 'pix' | 'cartao' | 'cortesia')
                        }
                        className="w-full h-10 px-3 bg-[#151719] border border-[#25D366]/40 rounded-lg text-[#86efac] text-xs font-bold focus:border-[#25D366] focus:outline-none"
                      >
                        <option value="dinheiro">Dinheiro (Em Espécie)</option>
                        <option value="pix">Pix Presencial</option>
                        <option value="cartao">Cartão</option>
                        <option value="cortesia">Cortesia / Liberação ADM</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Válido Até
                      </label>
                      <input
                        type="date"
                        value={manualVipValidUntil}
                        onChange={(e) => setManualVipValidUntil(e.target.value)}
                        className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Observação
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Pago em espécie na cadeira"
                        value={manualVipNotes}
                        onChange={(e) => setManualVipNotes(e.target.value)}
                        className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      className="h-10 px-5 rounded-lg bg-[#25D366] hover:bg-[#1ebd5a] text-[#051b0e] font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirmar e Liberar VIP na Nuvem</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Search & List of VIP Subscribers */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={vipSubscriberSearch}
                  onChange={(e) => setVipSubscriberSearch(e.target.value)}
                  placeholder="Buscar assinante VIP por nome, telefone, plano ou e-mail..."
                  className="w-full h-10 pl-9 pr-3 bg-[#0C0D0E] border border-white/10 rounded-xl text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              {filteredVipSubscribers.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#0C0D0E] border border-white/[0.06] text-center text-xs text-[#9CA3AF]">
                  Nenhum assinante VIP encontrado. Clique em "+ Liberar VIP (Espécie / Pix)" para adicionar manualmente.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredVipSubscribers.map((sub) => {
                    const paymentLabel =
                      sub.paymentMethod === 'dinheiro'
                        ? 'Dinheiro (Espécie)'
                        : sub.paymentMethod === 'pix'
                        ? 'Pix'
                        : sub.paymentMethod === 'cartao'
                        ? 'Cartão'
                        : sub.paymentMethod === 'cortesia'
                        ? 'Cortesia ADM'
                        : 'Ativo';
                    const isConfirmingRevoke = vipToRevokeId === sub.id;

                    return (
                      <div
                        key={sub.id}
                        className="p-3.5 rounded-xl bg-[#0C0D0E] border border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Crown className="w-4 h-4 text-[#F59E0B] shrink-0" />
                            <strong className="text-sm font-bold text-[#F3F4F6] truncate">{sub.clientName}</strong>
                            <span className="px-2 py-0.5 rounded bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[10px] font-black uppercase text-[#FBBF24]">
                              {getVipPlanLabel(sub.planId)}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#25D366]/10 border border-[#25D366]/30 text-[10px] font-bold text-[#86efac]">
                              {paymentLabel}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#9CA3AF]">
                            <span className="font-mono">{sub.clientPhone}</span>
                            {sub.clientEmail && <span className="truncate">{sub.clientEmail}</span>}
                            {sub.validUntil && (
                              <span>
                                Validade:{' '}
                                <strong className="text-[#E5E7EB]">
                                  {sub.validUntil.includes('-')
                                    ? sub.validUntil.split('-').reverse().join('/')
                                    : sub.validUntil}
                                </strong>
                              </span>
                            )}
                          </div>

                          {sub.notes && (
                            <p className="text-[11px] text-[#9CA3AF]/90 italic truncate">{sub.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            value={sub.planId}
                            onChange={(e) =>
                              handleAdminChangeVipPlan(sub.id, e.target.value as 'bronze' | 'prata' | 'ouro')
                            }
                            aria-label={`Plano VIP de ${sub.clientName}`}
                            className="h-9 px-2.5 rounded-lg bg-[#151719] border border-[#F59E0B]/40 text-[#FBBF24] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                          >
                            {activePlansList.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>

                          {isConfirmingRevoke ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleAdminRevokeVip(sub)}
                                className="h-9 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wide flex items-center gap-1 shadow-sm"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Confirmar Tirar VIP</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setVipToRevokeId(null)}
                                className="h-9 px-2.5 rounded-lg bg-[#151719] border border-white/10 text-xs text-[#9CA3AF] hover:text-white"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setVipToRevokeId(sub.id)}
                              className="h-9 px-3 rounded-lg bg-red-950/50 hover:bg-red-900/70 border border-red-500/40 text-xs font-bold text-red-300 flex items-center gap-1.5 transition-colors"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Tirar VIP</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* SECTION 1: CONFIGURAÇÃO DOS PACOTES MENSAIS & REGRAS VIP */}
            <form onSubmit={handleSaveVipConfig} className="bg-[#151719] p-4 sm:p-5 rounded-2xl border border-white/[0.08] shadow-lg space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Crown className="w-5 h-5 text-[#F59E0B]" />
                    <h3 className="text-sm font-bold text-[#F3F4F6]">
                      Pacotes Mensais Clube VIP (Bronze, Prata & Ouro) & Pontuação
                    </h3>
                  </div>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    Personalize os valores mensais, benefícios semanais e regras de pontos exibidos para os clientes.
                  </p>
                </div>

                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 self-start sm:self-auto shadow-md shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salvar Planos & Regras VIP</span>
                </button>
              </div>

              {/* Editable Bronze / Prata / Ouro Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {(localVipConfig.plans && localVipConfig.plans.length > 0 ? localVipConfig.plans : DEFAULT_VIP_PLANS).map((plan) => (
                  <div
                    key={plan.id}
                    className="p-4 rounded-xl bg-[#0C0D0E] border border-white/[0.08] space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                      <span className="text-xs font-black uppercase tracking-wider text-[#FBBF24]">
                        {plan.name}
                      </span>
                      <span className="text-[10px] font-mono text-[#9CA3AF]">{plan.badge}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                          Mensalidade (R$)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          required
                          value={plan.monthlyPrice}
                          onChange={(e) => handleUpdateVipPlan(plan.id, 'monthlyPrice', Number(e.target.value) || 0)}
                          className="w-full h-9 px-2.5 bg-[#151719] border border-[#F59E0B]/40 rounded-lg text-[#FBBF24] text-xs font-black font-mono focus:border-[#F59E0B] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                          Valor Avulso Ref.
                        </label>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          value={plan.originalPrice || ''}
                          onChange={(e) => handleUpdateVipPlan(plan.id, 'originalPrice', Number(e.target.value) || 0)}
                          className="w-full h-9 px-2.5 bg-[#151719] border border-white/10 rounded-lg text-[#9CA3AF] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Benefício Principal (Destaque)
                      </label>
                      <input
                        type="text"
                        required
                        value={plan.headline}
                        onChange={(e) => handleUpdateVipPlan(plan.id, 'headline', e.target.value)}
                        className="w-full h-9 px-2.5 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Texto da Promoção
                      </label>
                      <input
                        type="text"
                        value={plan.promoTag || ''}
                        onChange={(e) => handleUpdateVipPlan(plan.id, 'promoTag', e.target.value)}
                        className="w-full h-9 px-2.5 bg-[#151719] border border-white/10 rounded-lg text-[#86efac] text-xs focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Vantagens Inclusas (1 por linha)
                      </label>
                      <textarea
                        rows={3}
                        value={plan.perks.join('\n')}
                        onChange={(e) =>
                          handleUpdateVipPlan(
                            plan.id,
                            'perks',
                            e.target.value.split('\n').filter((line) => line.trim() !== '')
                          )
                        }
                        className="w-full p-2.5 bg-[#151719] border border-white/10 rounded-lg text-[#E5E7EB] text-[11px] leading-relaxed focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-white/[0.06]">
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Pontos Acumulados por R$ 1,00 Gasto
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={localVipConfig.pointsPerReal}
                    onChange={(e) => setLocalVipConfig({ ...localVipConfig, pointsPerReal: Number(e.target.value) || 1 })}
                    className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                  />
                  <span className="text-[10px] text-[#9CA3AF] mt-1 block">Ex: 1 = R$ 100 gasto rende 100 pontos</span>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Nível Ouro: Pontos & Desconto (%)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={localVipConfig.goldMinPoints}
                      onChange={(e) => setLocalVipConfig({ ...localVipConfig, goldMinPoints: Number(e.target.value) || 0 })}
                      placeholder="Min. Pontos"
                      className="w-full h-9 px-2 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                    />
                    <div className="relative">
                      <input
                        type="number"
                        value={localVipConfig.goldDiscountPercent}
                        onChange={(e) => setLocalVipConfig({ ...localVipConfig, goldDiscountPercent: Number(e.target.value) || 0 })}
                        placeholder="% OFF"
                        className="w-full h-9 pl-2 pr-6 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                      />
                      <span className="absolute right-2 top-2 text-[#9CA3AF] text-[10px]">%</span>
                    </div>
                  </div>
                  <span className="text-[10px] text-[#9CA3AF] mt-1 block">Membro Ouro ({localVipConfig.goldDiscountPercent}% OFF)</span>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Clube Black: Pontos & Desconto (%)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={localVipConfig.blackMinPoints}
                      onChange={(e) => setLocalVipConfig({ ...localVipConfig, blackMinPoints: Number(e.target.value) || 0 })}
                      placeholder="Min. Pontos"
                      className="w-full h-9 px-2 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                    />
                    <div className="relative">
                      <input
                        type="number"
                        value={localVipConfig.blackDiscountPercent}
                        onChange={(e) => setLocalVipConfig({ ...localVipConfig, blackDiscountPercent: Number(e.target.value) || 0 })}
                        placeholder="% OFF"
                        className="w-full h-9 pl-2 pr-6 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                      />
                      <span className="absolute right-2 top-2 text-[#9CA3AF] text-[10px]">%</span>
                    </div>
                  </div>
                  <span className="text-[10px] text-[#9CA3AF] mt-1 block">Membro Black Imperial ({localVipConfig.blackDiscountPercent}% OFF)</span>
                </div>
              </div>
            </form>

            {/* SECTION 2: CATÁLOGO DE BENEFÍCIOS, VOUCHERS & PREÇOS/VALORES */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#151719] p-4 rounded-2xl border border-white/[0.08]">
                <div>
                  <h3 className="text-sm font-bold text-[#F3F4F6] flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#F59E0B]" />
                    <span>Catálogo de Benefícios & Tabela de Preços / Valores</span>
                  </h3>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    Gerencie o custo em pontos e o valor real equivalente em R$ para cada benefício resgatável.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAddingNewReward(!isAddingNewReward)}
                  className="h-9 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 self-start sm:self-auto shadow-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAddingNewReward ? 'Fechar Formulário' : '+ Novo Benefício VIP'}</span>
                </button>
              </div>

              {/* FORM TO ADD NEW VIP REWARD */}
              {isAddingNewReward && (
                <form
                  onSubmit={handleCreateNewReward}
                  className="bg-[#1A1D20] p-5 rounded-2xl border border-[#F59E0B] shadow-xl space-y-4 animate-in fade-in"
                >
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F59E0B] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Cadastrar Novo Benefício VIP
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddingNewReward(false)}
                      className="text-xs text-[#9CA3AF] hover:text-white"
                    >
                      Cancelar
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Título do Benefício *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Ritual Completo com Toalha Quente"
                        value={newReward.title}
                        onChange={(e) => setNewReward({ ...newReward, title: e.target.value })}
                        className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Categoria
                      </label>
                      <select
                        value={newReward.category}
                        onChange={(e) => setNewReward({ ...newReward, category: e.target.value })}
                        className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                      >
                        <option value="Serviços">Serviços</option>
                        <option value="Bebidas & Lounge">Bebidas & Lounge</option>
                        <option value="Tratamentos">Tratamentos</option>
                        <option value="Produtos Exclusivos">Produtos Exclusivos</option>
                        <option value="Assinaturas">Assinaturas</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                        Custo em Pontos *
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        placeholder="Ex: 500"
                        value={newReward.pointsCost}
                        onChange={(e) => setNewReward({ ...newReward, pointsCost: Number(e.target.value) || 0 })}
                        className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#FBBF24] text-xs font-mono font-bold focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-[#86efac] block mb-1">
                        Valor Equivalente (R$) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-2 text-[#9CA3AF] font-bold text-xs">R$</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          required
                          placeholder="Ex: 45.00"
                          value={newReward.priceValue || ''}
                          onChange={(e) => setNewReward({ ...newReward, priceValue: Number(e.target.value) || 0 })}
                          className="w-full h-9 pl-9 pr-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#86efac] text-xs font-mono font-bold focus:border-[#F59E0B] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                        Descrição do Benefício
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Degustação cortesia no bar da barbearia após o corte."
                        value={newReward.description}
                        onChange={(e) => setNewReward({ ...newReward, description: e.target.value })}
                        className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setIsAddingNewReward(false)}
                      className="px-4 py-2 rounded-lg bg-[#151719] hover:bg-[#25282c] text-xs text-[#9CA3AF]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider shadow-md"
                    >
                      Cadastrar Benefício
                    </button>
                  </div>
                </form>
              )}

              {/* SEARCH & CATEGORY FILTERS */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#151719] p-3 rounded-xl border border-white/[0.06]">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#9CA3AF]" />
                  <input
                    type="text"
                    placeholder="Filtrar benefícios por título ou descrição..."
                    value={rewardSearch}
                    onChange={(e) => setRewardSearch(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
                  {['all', 'Serviços', 'Bebidas & Lounge', 'Tratamentos', 'Produtos Exclusivos', 'Assinaturas'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setRewardCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold whitespace-nowrap transition-all ${
                        rewardCategoryFilter === cat
                          ? 'bg-[#F59E0B] text-[#0C0D0E]'
                          : 'bg-[#0C0D0E] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/5'
                      }`}
                    >
                      {cat === 'all' ? 'Todas Categorias' : cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* LIST OF REWARDS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredRewards.length === 0 ? (
                  <div className="col-span-full p-8 text-center bg-[#151719] rounded-xl border border-white/[0.06] text-[#9CA3AF] text-xs">
                    Nenhum benefício encontrado com este filtro.
                  </div>
                ) : (
                  filteredRewards.map((reward) => {
                    const isEditing = editingRewardId === reward.id;

                    if (isEditing) {
                      return (
                        <div
                          key={reward.id}
                          className="bg-[#1A1D20] p-4 rounded-xl border border-[#F59E0B] shadow-xl space-y-3 text-xs"
                        >
                          <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
                              Editando Valores & Dados
                            </span>
                            <span className="text-[10px] font-mono text-[#9CA3AF]">ID: {reward.id}</span>
                          </div>

                          <div className="space-y-2">
                            <div>
                              <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                                Nome do Benefício
                              </label>
                              <input
                                type="text"
                                value={reward.title}
                                onChange={(e) => handleRewardChange(reward.id, 'title', e.target.value)}
                                className="w-full h-8 px-2.5 bg-[#0C0D0E] border border-white/10 rounded-md text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                              />
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                                  Categoria
                                </label>
                                <select
                                  value={reward.category}
                                  onChange={(e) => handleRewardChange(reward.id, 'category', e.target.value)}
                                  className="w-full h-8 px-2 bg-[#0C0D0E] border border-white/10 rounded-md text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                                >
                                  <option value="Serviços">Serviços</option>
                                  <option value="Bebidas & Lounge">Bebidas & Lounge</option>
                                  <option value="Tratamentos">Tratamentos</option>
                                  <option value="Produtos Exclusivos">Produtos Exclusivos</option>
                                  <option value="Assinaturas">Assinaturas</option>
                                </select>
                              </div>

                              <div>
                                <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                                  Pontos (pts) *
                                </label>
                                <input
                                  type="number"
                                  min="1"
                                  value={reward.pointsCost}
                                  onChange={(e) => handleRewardChange(reward.id, 'pointsCost', Number(e.target.value) || 0)}
                                  className="w-full h-8 px-2 bg-[#0C0D0E] border border-[#F59E0B]/50 rounded-md text-[#FBBF24] font-mono font-bold text-xs focus:border-[#F59E0B] focus:outline-none"
                                />
                              </div>

                              <div>
                                <label className="text-[10px] font-bold uppercase text-[#86efac] block mb-1">
                                  Valor Real (R$) *
                                </label>
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  value={reward.priceValue || 0}
                                  onChange={(e) => handleRewardChange(reward.id, 'priceValue', Number(e.target.value) || 0)}
                                  className="w-full h-8 px-2 bg-[#0C0D0E] border border-[#86efac]/50 rounded-md text-[#86efac] font-mono font-bold text-xs focus:border-[#86efac] focus:outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                                Descrição
                              </label>
                              <textarea
                                rows={2}
                                value={reward.description}
                                onChange={(e) => handleRewardChange(reward.id, 'description', e.target.value)}
                                className="w-full p-2 bg-[#0C0D0E] border border-white/10 rounded-md text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
                            <button
                              type="button"
                              onClick={() => setEditingRewardId(null)}
                              className="px-3 py-1.5 rounded bg-[#151719] text-[#9CA3AF] text-xs hover:text-white"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveReward(reward.id)}
                              className="px-4 py-1.5 rounded bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs flex items-center gap-1 shadow-md"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Salvar Valores</span>
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={reward.id}
                        className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] hover:border-white/20 transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] uppercase font-bold text-[#F59E0B] tracking-wider block">
                                  {reward.category}
                                </span>
                                {reward.priceValue ? (
                                  <span className="text-[10px] font-mono font-bold text-[#86efac] bg-[#86efac]/10 px-2 py-0.5 rounded border border-[#86efac]/20">
                                    Valor: {formatCurrencyBRL(reward.priceValue)}
                                  </span>
                                ) : null}
                              </div>
                              <h4 className="text-sm font-bold text-[#F3F4F6] mt-1">{reward.title}</h4>
                            </div>

                            <span className="text-xs font-black font-mono text-[#FBBF24] bg-[#F59E0B]/10 px-2.5 py-1 rounded-md border border-[#F59E0B]/20 whitespace-nowrap">
                              {reward.pointsCost} pts
                            </span>
                          </div>

                          <p className="text-xs text-[#9CA3AF] mt-2 leading-relaxed">
                            {reward.description}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-white/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                          <span className="text-[11px] text-[#9CA3AF] font-mono">
                            ID: {reward.id}
                          </span>

                          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => setEditingRewardId(reward.id)}
                              className="h-9 sm:h-7 px-3 rounded-lg bg-[#1D2125] hover:bg-[#25282c] text-[#FBBF24] border border-white/10 flex items-center justify-center gap-1 font-semibold text-xs active:scale-95 transition-all"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar Valores</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteReward(reward.id)}
                              className="h-9 sm:h-7 px-3 rounded-lg bg-[#1D2125] hover:bg-red-950/40 text-[#ffb4ab] border border-white/10 flex items-center justify-center gap-1 text-xs active:scale-95 transition-all"
                              title="Excluir benefício"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="sm:hidden">Excluir</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB: CLIENTES DA BARBEARIA & CONTROLE DE BLOQUEIOS                        */}
        {/* ========================================================================= */}
        {activeTab === 'clientes' && (
          <ClientsTab
            appointments={appointments}
            blockedClients={blockedClients}
            onUpdateBlockedClients={onUpdateBlockedClients || (() => {})}
            currentOperatorName="Administrador"
            userRole="admin"
            vipSubscribers={vipSubscribers}
            onUpdateVipSubscribers={onUpdateVipSubscribers}
            vipPlans={localVipConfig.plans || DEFAULT_VIP_PLANS}
            registeredClients={registeredClients}
            onUpdateClientPassword={onUpdateClientPassword}
            galleryItems={galleryItems}
            onAddGalleryItem={(item) => onUpdateGallery([item, ...galleryItems])}
            onUpdateAppointments={onUpdateAppointments}
            onSendClientPhoto={onSendClientPhoto}
          />
        )}

        {/* ========================================================================= */}
        {/* TAB 1: AGENDAMENTOS DOS CLIENTES                                          */}
        {/* ========================================================================= */}
        {activeTab === 'agendamentos' && (
          <div className="space-y-3 sm:space-y-4">
            {/* Quick Booking Payment Policy Switcher */}
            <div className="bg-[#151719] p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border border-[#F59E0B]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                  (localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'require_payment'
                    ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#F59E0B]'
                    : 'bg-[#142318] border-[#25D366]/40 text-[#25D366]'
                }`}>
                  {(localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'require_payment' ? (
                    <Lock className="w-4 h-4" />
                  ) : (
                    <Unlock className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block">
                    Regra de Agendamento para Clientes
                  </span>
                  <strong className="text-xs sm:text-sm text-[#F3F4F6]">
                    {(localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'require_payment'
                      ? 'Exige Pagamento Prévio via Pix para Marcar Horário'
                      : 'Liberado: Pode Marcar Horário Sem Pagar Antes'}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleBookingPaymentPolicy('free_or_optional')}
                  className={`h-10 px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                    (localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'free_or_optional'
                      ? 'bg-[#25D366] text-[#052e16] border-[#25D366] font-black shadow-md'
                      : 'bg-[#0C0D0E] text-[#9CA3AF] border-white/10 hover:text-white'
                  }`}
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Liberar Sem Pagar</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleBookingPaymentPolicy('require_payment')}
                  className={`h-10 px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                    (localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'require_payment'
                      ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#F59E0B] font-black shadow-md'
                      : 'bg-[#0C0D0E] text-[#9CA3AF] border-white/10 hover:text-white'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Exigir Pagamento</span>
                </button>
              </div>
            </div>

            {/* Quick Special Date Symbolic Fee Switcher & Inline Value Editor */}
            <div className="bg-[#151719] p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border border-[#F59E0B]/25 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                  localPixConfig.specialFeeEnabled
                    ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#F59E0B]'
                    : 'bg-[#1D2125] border-white/10 text-[#9CA3AF]'
                }`}>
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block">
                    Taxa p/ Marcar a Vez (À Parte — Não Paga o Serviço)
                  </span>
                  <strong className="text-xs sm:text-sm text-[#F3F4F6] block">
                    {localPixConfig.specialFeeEnabled
                      ? `Ativa: +${formatCurrencyBRL(localPixConfig.specialFeeAmount || 0)} à parte do serviço ${
                          localPixConfig.specialFeeStartDate || localPixConfig.specialFeeEndDate
                            ? `(${(localPixConfig.specialFeeStartDate || '').split('-').reverse().slice(0, 2).join('/')} a ${(localPixConfig.specialFeeEndDate || '').split('-').reverse().slice(0, 2).join('/')})`
                            : '(Todas as datas)'
                        }`
                      : 'Desativada — Nenhuma taxa extra para marcar horário'}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5 bg-[#0C0D0E] border border-[#F59E0B]/35 rounded-xl px-2.5 h-9">
                  <span className="text-[11px] font-bold text-[#9CA3AF]">R$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={specialFeeAmountDraft}
                    onChange={(e) => handleSpecialFeeDraftChange(e.target.value)}
                    placeholder="20"
                    className="w-16 bg-transparent text-[#FBBF24] font-mono font-black text-sm focus:outline-none"
                    title="Digite o valor que desejar cobrar para marcar a vez"
                  />
                  <button
                    type="button"
                    onClick={handleQuickSaveSpecialFee}
                    className="px-2 py-1 rounded-lg bg-[#F59E0B]/20 hover:bg-[#F59E0B]/35 text-[#FBBF24] text-[10px] font-black uppercase transition-colors"
                  >
                    Salvar
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleToggleSpecialDateFee}
                  className={`h-9 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all ${
                    localPixConfig.specialFeeEnabled
                      ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#F59E0B] font-black shadow-md'
                      : 'bg-[#0C0D0E] text-[#9CA3AF] border-white/10 hover:text-white'
                  }`}
                >
                  <span>{localPixConfig.specialFeeEnabled ? 'Desativar' : 'Ativar Taxa'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectAdminTab('pix')}
                  className="h-9 px-3 rounded-xl bg-[#1D2125] hover:bg-[#25292E] text-[#FBBF24] border border-[#F59E0B]/35 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Datas & Regras</span>
                </button>
              </div>
            </div>

            {pendingApprovalCount > 0 && (
              <div className="p-3.5 rounded-xl bg-[#221A0E] border border-[#F59E0B]/55 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-lg">
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  <p className="text-xs font-bold text-[#F3F4F6]">
                    {pendingApprovalCount} {pendingApprovalCount === 1 ? 'horário pré-reservado aguardando' : 'horários pré-reservados aguardando'} sua liberação após conferir o comprovante no WhatsApp.
                  </p>
                </div>
                {appointmentStatusFilter !== 'pending_approval' && (
                  <button
                    type="button"
                    onClick={() => setAppointmentStatusFilter('pending_approval')}
                    className="h-9 px-3.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs shrink-0 transition-colors"
                  >
                    Ver Aguardando ({pendingApprovalCount})
                  </button>
                )}
              </div>
            )}

            <div className="bg-[#151719] p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-3 sm:top-2.5 text-[#9CA3AF]" />
                  <input
                    type="text"
                    placeholder="Buscar cliente, telefone ou ID..."
                    value={appointmentSearch}
                    onChange={(e) => setAppointmentSearch(e.target.value)}
                    className="w-full h-10 sm:h-9 pl-9 pr-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
                {onRefreshCloudData && (
                  <button
                    type="button"
                    onClick={handleManualCloudRefresh}
                    disabled={isRefreshingCloud}
                    className="h-10 sm:h-9 px-3.5 rounded-lg bg-[#1D2125] hover:bg-[#252A30] disabled:opacity-60 border border-[#F59E0B]/40 text-[#FBBF24] text-xs font-black flex items-center justify-center gap-1.5 shrink-0 transition-all active:scale-95"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingCloud ? 'animate-spin' : ''}`} />
                    <span>{isRefreshingCloud ? 'Atualizando...' : 'Atualizar Chamados'}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 bg-[#0C0D0E] p-1 rounded-lg border border-white/10 w-full sm:w-auto overflow-x-auto scrollbar-none">
                {(['all', 'pending_approval', 'confirmed', 'in_progress', 'completed', 'cancelled'] as const).map((status) => {
                  const countForStatus =
                    status === 'all'
                      ? appointments.length
                      : appointments.filter((a) => a.status === status).length;
                  const label =
                    status === 'all'
                      ? 'Todos'
                      : status === 'pending_approval'
                      ? 'Aguardando Liberação'
                      : status === 'confirmed'
                      ? 'Confirmados'
                      : status === 'in_progress'
                      ? 'Em Andamento'
                      : status === 'completed'
                      ? 'Concluídos'
                      : 'Cancelados';
                  return (
                    <button
                      key={status}
                      onClick={() => setAppointmentStatusFilter(status)}
                      className={`flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 sm:py-1 rounded text-[11px] font-bold transition-all whitespace-nowrap text-center flex items-center justify-center gap-1.5 ${
                        appointmentStatusFilter === status
                          ? status === 'in_progress'
                            ? 'bg-sky-500 text-[#0C0D0E] shadow-sm'
                            : 'bg-[#F59E0B] text-[#0C0D0E] shadow-sm'
                          : status === 'pending_approval' && countForStatus > 0
                          ? 'text-[#FBBF24] hover:text-[#F3F4F6]'
                          : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      {status === 'in_progress' && countForStatus > 0 && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                            appointmentStatusFilter === 'in_progress' ? 'bg-[#0C0D0E]' : 'bg-sky-400'
                          }`}
                        />
                      )}
                      {status === 'pending_approval' && countForStatus > 0 && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                            appointmentStatusFilter === 'pending_approval' ? 'bg-[#0C0D0E]' : 'bg-[#F59E0B]'
                          }`}
                        />
                      )}
                      <span>{label}</span>
                      {(status === 'in_progress' || status === 'pending_approval') && countForStatus > 0 && (
                        <span className="text-[10px] font-mono opacity-85">({countForStatus})</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 sm:space-y-3">
              {filteredAppointments.length === 0 ? (
                <div className="p-8 sm:p-12 text-center bg-[#151719] rounded-xl sm:rounded-2xl border border-white/[0.06] text-[#9CA3AF] space-y-2">
                  <FileText className="w-8 h-8 sm:w-10 sm:h-10 mx-auto text-[#F59E0B]/40" />
                  <p className="font-bold text-sm text-[#F3F4F6]">Nenhum agendamento encontrado.</p>
                  <p className="text-xs">Quando os clientes reservarem horários no site, eles aparecerão aqui instantaneamente.</p>
                </div>
              ) : (
                filteredAppointments.map((appt) => {
                  const paySummary = getWhatsAppPaymentSummaryLines(appt);
                  const feeAmt = resolveAppointmentFeeAmount(appt, localPixConfig);
                  const hasSplitFeeOption = feeAmt > 0 && feeAmt < appt.price - 0.01;
                  const isPartialPaid = paySummary.isPartialPaid;
                  const isFullPaid = paySummary.isPaidDeclaration && !isPartialPaid;
                  const isUnconfirmedPaid = appt.paymentStatus === 'pending' && appt.pixStatus !== 'paid';
                  const isPendingApproval = appt.status === 'pending_approval';
                  const clientApprovalWaUrl = appt.clientPhone
                    ? formatClientApprovalWhatsAppUrl(appt.clientPhone, appt)
                    : '';
                  const vipValidation = validateAppointmentVipCoverage(
                    appt,
                    vipSubscribers,
                    appointments,
                    localVipConfig.plans || DEFAULT_VIP_PLANS
                  );
                  return (
                    <div
                      key={appt.id}
                      className={`p-3.5 sm:p-4 rounded-xl border transition-all ${
                        appt.status === 'cancelled'
                          ? 'bg-[#151719]/40 border-white/[0.04] opacity-60'
                          : appt.status === 'completed'
                          ? 'bg-[#141815] border-[#86efac]/20'
                          : appt.status === 'in_progress'
                          ? 'bg-[#111922] border-sky-400/50 shadow-[0_0_18px_rgba(56,189,248,0.12)]'
                          : isPendingApproval
                          ? 'bg-[#1E180E] border-[#F59E0B]/60 shadow-[0_0_18px_rgba(245,158,11,0.12)]'
                          : 'bg-[#151719] border-white/10 hover:border-[#F59E0B]/40'
                      }`}
                    >
                      {/* RESPONSIVE LAYOUT: Vertical Card below 768px (md), horizontal row on desktop */}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
                        <div className="space-y-2 flex-1">
                          {/* Client Header & Statuses */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="text-sm sm:text-base font-bold text-[#F3F4F6]">{appt.clientName}</strong>
                              <span className="text-[11px] font-mono text-[#9CA3AF] bg-[#0C0D0E] px-2 py-0.5 rounded border border-white/5">
                                {appt.clientPhone}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <span
                                className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-sm flex items-center gap-1 ${
                                  appt.status === 'cancelled'
                                    ? 'bg-[#ffb4ab]/10 text-[#ffb4ab] border border-[#ffb4ab]/20'
                                    : appt.status === 'completed'
                                    ? 'bg-[#86efac]/10 text-[#86efac] border border-[#86efac]/20'
                                    : appt.status === 'in_progress'
                                    ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                                    : isPendingApproval
                                    ? 'bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/50'
                                    : 'bg-[#25D366]/15 text-[#86efac] border border-[#25D366]/35'
                                }`}
                              >
                                {appt.status === 'in_progress' && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-ping" />
                                )}
                                {isPendingApproval && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] animate-pulse" />
                                )}
                                <span>
                                  {isPendingApproval
                                    ? 'Aguardando Liberação'
                                    : appt.status === 'confirmed'
                                    ? 'Confirmado'
                                    : appt.status === 'in_progress'
                                    ? 'Em Andamento'
                                    : appt.status === 'completed'
                                    ? 'Concluído'
                                    : appt.status === 'cancelled'
                                    ? 'Cancelado'
                                    : appt.status}
                                </span>
                              </span>
                              <span
                                className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-sm border ${
                                  isFullPaid
                                    ? 'bg-[#86efac]/15 text-[#86efac] border-[#86efac]/30'
                                    : isPartialPaid
                                    ? 'bg-[#F59E0B]/15 text-[#FDE68A] border-[#F59E0B]/40'
                                    : 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30'
                                }`}
                              >
                                {isFullPaid
                                  ? 'Pago Tudo ✓'
                                  : isPartialPaid
                                  ? `Taxa ${formatCurrencyBRL(paySummary.paidAmount)} Paga · Falta ${formatCurrencyBRL(paySummary.remainingAmount)}`
                                  : 'Pendente'}
                              </span>
                            </div>
                          </div>

                          {/* Service Details Grid on Mobile / Flex Row on Desktop */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:items-center gap-2 text-xs text-[#9CA3AF] bg-[#0C0D0E]/60 p-2.5 rounded-lg border border-white/[0.04]">
                            <div className="flex items-center gap-1.5">
                              <Scissors className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                              <span className="text-[#FBBF24] font-semibold">{appt.serviceName}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                              <span>Barbeiro: <strong className="text-[#F3F4F6]">{appt.barberName}</strong></span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                              <span className="font-mono text-[#F3F4F6] tabular-nums">
                                {appt.dateFormatted || appt.date} às {appt.time}
                              </span>
                            </div>
                          </div>

                          {/* Visual VIP Plan Validation */}
                          <VipValidationBadge validation={vipValidation} />

                          {isUnconfirmedPaid && appt.clientPaymentChoice === 'paid_with_receipt' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#142318] border border-[#25D366]/40 text-[#86efac] text-[10px] font-bold">
                              ⚡ Cliente informou Pix PAGO ({appt.paymentType === 'sinal' ? `Taxa ${formatCurrencyBRL(feeAmt)}` : 'Todo o Serviço'}) · Conferir comprovante no WhatsApp
                            </span>
                          )}
                          {isUnconfirmedPaid && appt.clientPaymentChoice === 'not_paid' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#221A10] border border-[#F59E0B]/35 text-[#FDE68A] text-[10px] font-bold">
                              ⏳ Cliente informou: Serviço Ainda Não Pago
                            </span>
                          )}

                          {/* 3-Way Explicit Payment Control: Pendente | Taxa | Pago Tudo */}
                          {appt.status !== 'cancelled' && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                                Confirmar Recebido:
                              </span>
                              <div className="inline-flex flex-wrap items-center rounded-lg bg-[#0C0D0E] p-0.5 border border-white/10 gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleSetAdminPaymentMode(appt.id, 'pending')}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1 ${
                                    isUnconfirmedPaid
                                      ? 'bg-[#F59E0B] text-[#0C0D0E] font-black shadow-sm'
                                      : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                                  }`}
                                >
                                  <Clock className="w-3 h-3" />
                                  <span>Pendente</span>
                                </button>
                                {hasSplitFeeOption && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetAdminPaymentMode(appt.id, 'partial')}
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1 ${
                                      isPartialPaid
                                        ? 'bg-[#FBBF24] text-[#0C0D0E] font-black shadow-sm'
                                        : 'text-[#FDE68A] hover:bg-white/5'
                                    }`}
                                    title={`Confirma apenas a taxa de ${formatCurrencyBRL(feeAmt)} e mantém o serviço à parte para pagar`}
                                  >
                                    <DollarSign className="w-3 h-3" />
                                    <span>Taxa ({formatCurrencyBRL(feeAmt)})</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleSetAdminPaymentMode(appt.id, 'paid')}
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1 ${
                                    isFullPaid
                                      ? 'bg-[#25D366] text-[#0C0D0E] font-black shadow-sm'
                                      : 'text-[#86efac] hover:bg-white/5'
                                  }`}
                                  title="Confirma que pagou 100% de todo o serviço"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Pago Tudo ({formatCurrencyBRL(appt.price)})</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {appt.clientNotes && (
                            <p className="text-[11px] text-[#d8c3ad] bg-[#0C0D0E] px-2.5 py-1.5 rounded-lg border border-white/5 inline-block w-full">
                              <strong className="text-[#F59E0B]">Nota do Cliente:</strong> {appt.clientNotes}
                            </p>
                          )}
                        </div>

                        {/* Price & Actions (Below 768px: full-width card footer with distinct touch buttons) */}
                        <div className="flex flex-col sm:flex-row md:flex-row items-stretch sm:items-center justify-between md:justify-end gap-3 pt-2 md:pt-0 border-t md:border-t-0 border-white/[0.06] shrink-0">
                          <div className="flex items-center justify-between md:block md:text-right md:mr-2">
                            <span className="text-[10px] uppercase font-bold text-[#9CA3AF] md:hidden">Valor:</span>
                            <div>
                              <span className="text-lg font-black font-mono text-[#FBBF24] block leading-tight tabular-nums">
                                {formatCurrencyBRL(appt.price)}
                              </span>
                              {!paySummary.isVipFree && isPartialPaid && (
                                <span className="text-[10px] text-[#86efac] font-bold block tabular-nums">
                                  Taxa paga: {formatCurrencyBRL(paySummary.paidAmount)} · Falta {formatCurrencyBRL(paySummary.remainingAmount)}
                                </span>
                              )}
                              {appt.specialDateFee && appt.specialDateFee > 0 && (
                                <span className="text-[10px] text-[#F59E0B] font-semibold block">
                                  Inclui +{formatCurrencyBRL(appt.specialDateFee)} taxa p/ marcar a vez (à parte)
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:flex flex-wrap items-center gap-2 w-full md:w-auto">
                            {isPendingApproval && (
                              <>
                                {hasSplitFeeOption && (
                                  <button
                                    type="button"
                                    onClick={() => handleApproveWithPaymentMode(appt.id, 'fee')}
                                    className="h-11 md:h-9 px-3 rounded-xl md:rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] text-xs font-black flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-md col-span-2 sm:col-span-1"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Pago Taxa ({formatCurrencyBRL(feeAmt)}) + Liberar</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleApproveWithPaymentMode(appt.id, 'full')}
                                  className="h-11 md:h-9 px-3 rounded-xl md:rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#052e16] text-xs font-black flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-md col-span-2 sm:col-span-1"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>
                                    {hasSplitFeeOption
                                      ? `Pago Tudo (${formatCurrencyBRL(appt.price)}) + Liberar`
                                      : 'Pago ✓ + Liberar'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveWithPaymentMode(appt.id, 'none')}
                                  className="h-11 md:h-9 px-3 rounded-xl md:rounded-lg bg-[#1D2125] hover:bg-[#272c32] text-[#F3F4F6] border border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-sm col-span-2 sm:col-span-1"
                                >
                                  <Unlock className="w-3.5 h-3.5 text-[#F59E0B]" />
                                  <span>Só Liberar (Local)</span>
                                </button>
                              </>
                            )}

                            {appt.status === 'confirmed' && clientApprovalWaUrl && (
                              <a
                                href={clientApprovalWaUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="h-11 md:h-9 px-3.5 rounded-xl md:rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#052e16] text-xs font-black flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-md col-span-2 sm:col-span-1"
                              >
                                <MessageCircle className="w-3.5 h-3.5 fill-current" />
                                <span>Confirmar Cliente (Zap)</span>
                              </a>
                            )}

                            {appt.status === 'confirmed' && (
                              <button
                                onClick={() => handleToggleAppointmentStatus(appt.id, 'in_progress')}
                                className="h-11 md:h-9 px-3 rounded-xl md:rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/40 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-sm col-span-2 sm:col-span-1"
                              >
                                <Scissors className="w-3.5 h-3.5" />
                                <span>Em Andamento</span>
                              </button>
                            )}

                            {appt.status !== 'completed' && appt.status !== 'cancelled' && !isPendingApproval && (
                              <button
                                onClick={() => handleToggleAppointmentStatus(appt.id, 'completed')}
                                className="h-11 md:h-9 px-3.5 rounded-xl md:rounded-lg bg-[#1D2125] hover:bg-[#86efac]/20 text-[#86efac] border border-[#86efac]/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-sm"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Concluir</span>
                              </button>
                            )}

                            {appt.status !== 'cancelled' && (
                              <button
                                onClick={() => handleToggleAppointmentStatus(appt.id, 'cancelled')}
                                className="h-11 md:h-9 px-3 rounded-xl md:rounded-lg bg-[#1D2125] hover:bg-[#ffb4ab]/20 text-[#ffb4ab] border border-[#ffb4ab]/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>{isPendingApproval ? 'Cancelar e Liberar Vaga' : 'Cancelar'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: HORÁRIOS & ESCALA                                                  */}
        {/* ========================================================================= */}
        {activeTab === 'horarios' && (
          <div className="space-y-6">
            <div className="bg-[#151719] p-3.5 sm:p-5 rounded-2xl border border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#F59E0B]" />
                  <span>Gerenciamento de Disponibilidade e Bloqueios</span>
                </h3>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Os horários reservados por clientes ficam travados automaticamente. Você pode bloquear horários específicos para folga ou manutenção.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 w-full md:w-auto shrink-0 pt-1 md:pt-0">
                <button
                  type="button"
                  onClick={handleBlockAllSlotsForDay}
                  className="h-10 md:h-9 px-3.5 rounded-xl md:rounded-lg bg-[#1D2125] hover:bg-[#25282c] border border-white/10 text-xs font-bold text-[#ffb4ab] flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <Lock className="w-3.5 h-3.5 text-[#ffb4ab]" />
                  <span>Bloquear Dia Todo</span>
                </button>
                <button
                  type="button"
                  onClick={handleUnblockAllSlotsForDay}
                  className="h-10 md:h-9 px-3.5 rounded-xl md:rounded-lg bg-[#1D2125] hover:bg-[#25282c] border border-white/10 text-xs font-bold text-[#86efac] flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <Unlock className="w-3.5 h-3.5 text-[#86efac]" />
                  <span>Liberar Dia</span>
                </button>
              </div>
            </div>

            {/* Date and Barber Selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                  1. Data para Inspecionar
                </label>
                <select
                  value={selectedScheduleDate}
                  onChange={(e) => setSelectedScheduleDate(e.target.value)}
                  className="w-full h-11 md:h-10 px-3.5 bg-[#151719] border border-white/10 rounded-xl text-[#F3F4F6] text-base md:text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                >
                  {datesList.map((d) => {
                    const dayBookingsCount = appointments.filter(
                      (a) =>
                        a.date === d.dateStr &&
                        (a.status === 'pending_approval' || a.status === 'confirmed' || a.status === 'in_progress') &&
                        (selectedScheduleBarberId === 'all' ||
                          a.barberId === selectedScheduleBarberId ||
                          a.barberId === 'any-master' ||
                          a.barberId === 'any-barber')
                    ).length;
                    return (
                      <option key={d.dateStr} value={d.dateStr}>
                        {d.label} ({d.dateStr}){dayBookingsCount > 0 ? ` — ${dayBookingsCount} marcado(s)` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                  2. Filtrar por Profissional
                </label>
                <select
                  value={selectedScheduleBarberId}
                  onChange={(e) => setSelectedScheduleBarberId(e.target.value)}
                  className="w-full h-11 md:h-10 px-3.5 bg-[#151719] border border-white/10 rounded-xl text-[#F3F4F6] text-base md:text-xs focus:border-[#F59E0B] focus:outline-none"
                >
                  <option value="all">Todos os Barbeiros (Visão Geral)</option>
                  {barbers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.nickname})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Slot Grid (ADM-only: shows client initials + name on each booked slot) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F3F4F6]">
                  Grade de Horários ({selectedScheduleDate}):
                </span>
                <span className="text-[10px] font-semibold text-[#FBBF24]">
                  Visão exclusiva ADM: iniciais de quem fechou cada horário
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {currentSlotAvailabilities.map((slot) => {
                  const isAvailable = slot.status === 'available';
                  const isBooked = slot.status === 'booked';
                  const isInProgress = slot.status === 'in_progress';
                  const isBlocked = slot.status === 'blocked';

                  const matchedAppt =
                    (slot.appointmentId
                      ? appointments.find((a) => a.id === slot.appointmentId)
                      : undefined) ||
                    appointments.find(
                      (a) =>
                        (a.status === 'pending_approval' ||
                          a.status === 'confirmed' ||
                          a.status === 'in_progress') &&
                        a.date === selectedScheduleDate &&
                        a.time === slot.time &&
                        (selectedScheduleBarberId === 'all' ||
                          a.barberId === selectedScheduleBarberId ||
                          a.barberId === 'any-master' ||
                          a.barberId === 'any-barber')
                    );

                  const clientFullName = (
                    matchedAppt?.clientName ||
                    slot.bookedBy ||
                    ''
                  ).trim();

                  const clientInitials = (() => {
                    if (!clientFullName || clientFullName === 'Cliente Agendado') return '?';
                    const parts = clientFullName.split(/\s+/).filter(Boolean);
                    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
                    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
                  })();

                  const isPendingSlot = matchedAppt?.status === 'pending_approval';

                  return (
                    <div
                      key={slot.time}
                      onClick={() => {
                        if (isBooked || isInProgress) {
                          notify(
                            `Horário ${slot.time} fechado por ${clientFullName || 'Cliente'} (${isInProgress ? 'Em Andamento' : isPendingSlot ? 'Aguardando Liberação' : 'Confirmado'}). Use a aba "Agendamentos" para gerenciar.`
                          );
                        } else {
                          handleToggleBlockSlot(slot.time, isBlocked);
                        }
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden group ${
                        isAvailable
                          ? 'bg-[#151719] hover:bg-[#1a1d20] border-white/10 hover:border-[#86efac]/50'
                          : isInProgress
                          ? 'bg-[#111922] border-sky-400/60'
                          : isBooked
                          ? isPendingSlot
                            ? 'bg-[#2A1D0D] border-[#F59E0B]/70'
                            : 'bg-[#142318] border-[#25D366]/55'
                          : 'bg-[#201515] border-[#ffb4ab]/30 opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <strong className="text-base font-black font-mono text-[#F3F4F6]">
                            {slot.time}
                          </strong>
                          {(isBooked || isInProgress) && (
                            <span
                              title={`Fechado por ${clientFullName || 'Cliente'}`}
                              className={`w-7 h-7 rounded-lg font-black text-xs flex items-center justify-center shrink-0 shadow-sm border ${
                                isInProgress
                                  ? 'bg-sky-400 text-[#0C0D0E] border-sky-200/60'
                                  : isPendingSlot
                                  ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#FDE68A]/70'
                                  : 'bg-[#25D366] text-[#052e16] border-[#86efac]/70'
                              }`}
                            >
                              {clientInitials}
                            </span>
                          )}
                        </div>

                        {isAvailable && (
                          <span className="text-[9px] font-bold uppercase text-[#86efac] bg-[#86efac]/10 px-1.5 py-0.5 rounded flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            Livre
                          </span>
                        )}

                        {isInProgress && (
                          <span className="text-[9px] font-bold uppercase text-sky-300 bg-sky-500/20 px-1.5 py-0.5 rounded flex items-center gap-1 border border-sky-400/40 shrink-0">
                            <Scissors className="w-2.5 h-2.5 animate-pulse" />
                            Atendendo
                          </span>
                        )}

                        {isBooked && (
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded flex items-center gap-1 border shrink-0 ${
                              isPendingSlot
                                ? 'text-[#FBBF24] bg-[#F59E0B]/20 border-[#F59E0B]/40'
                                : 'text-[#86efac] bg-[#25D366]/15 border-[#25D366]/40'
                            }`}
                          >
                            <UserCheck className="w-2.5 h-2.5" />
                            {isPendingSlot ? 'Pendente' : 'Fechado'}
                          </span>
                        )}

                        {isBlocked && (
                          <span className="text-[9px] font-bold uppercase text-[#ffb4ab] bg-[#ffb4ab]/10 px-1.5 py-0.5 rounded flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" />
                            Não Trabalha
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-[#9CA3AF] truncate">
                        {(isBooked || isInProgress) && (
                          <span className={isInProgress ? 'text-sky-300 font-bold' : isPendingSlot ? 'text-[#FBBF24] font-bold' : 'text-[#86efac] font-bold'}>
                            {clientFullName || 'Cliente Agendado'} · {matchedAppt?.serviceName || slot.serviceName}
                          </span>
                        )}
                        {isBlocked && <span className="text-[#ffb4ab]/80 text-[10px]">Bloqueado (clique p/ liberar)</span>}
                        {isAvailable && <span className="text-[#9CA3AF] text-[10px] group-hover:text-[#F3F4F6]">Clique para bloquear</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Custom Time Slots Base Editor */}
            <div className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                Adicionar Novo Horário Permanente na Grade Base
              </h4>
              <div className="flex items-center gap-2 max-w-sm">
                <input
                  type="text"
                  placeholder="Ex: 19:15"
                  value={newCustomTimeSlot}
                  onChange={(e) => setNewCustomTimeSlot(e.target.value)}
                  className="h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none flex-1"
                />
                <button
                  type="button"
                  onClick={handleAddCustomBaseSlot}
                  className="h-9 px-4 rounded-lg bg-[#F59E0B] text-[#0C0D0E] font-bold text-xs uppercase flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-[#9CA3AF] mr-1">Grade atual:</span>
                {baseTimeSlots.map((time) => (
                  <span
                    key={time}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0C0D0E] border border-white/10 text-xs font-mono text-[#F3F4F6]"
                  >
                    <span>{time}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveBaseSlot(time)}
                      className="text-[#9CA3AF] hover:text-[#ffb4ab]"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: SERVIÇOS & PREÇOS                                                  */}
        {/* ========================================================================= */}
        {activeTab === 'servicos' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#F3F4F6]">Catálogo de Serviços & Rituais</h3>
                <p className="text-xs text-[#9CA3AF]">
                  Edite nomes, preços em R$, fotos e durações exibidas aos clientes no site.
                </p>
              </div>
              <button
                onClick={handleAddNewService}
                className="h-9 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Novo Serviço</span>
              </button>
            </div>

            <div className="space-y-3">
              {localServices.map((svc) => {
                const isEditing = editingServiceId === svc.id;
                return (
                  <div
                    key={svc.id}
                    className={`p-4 rounded-xl border transition-all ${
                      isEditing ? 'bg-[#1A1D20] border-[#F59E0B]' : 'bg-[#151719] border-white/[0.08]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              Nome do Serviço
                            </label>
                            <input
                              type="text"
                              value={svc.name}
                              onChange={(e) => handleServiceChange(svc.id, 'name', e.target.value)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                              Preço (R$) *
                            </label>
                            <input
                              type="number"
                              step="5"
                              value={svc.price}
                              onChange={(e) => handleServiceChange(svc.id, 'price', parseFloat(e.target.value) || 0)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-[#F59E0B]/50 rounded-lg text-[#FBBF24] font-mono text-base sm:text-sm font-black focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Photo edit with Fit & Frame Controls */}
                        <div className="p-3.5 rounded-xl bg-[#0C0D0E] border border-white/10 space-y-3">
                          <label className="text-[10px] font-bold uppercase text-[#F59E0B] block">
                            Foto Demonstrativa do Serviço
                          </label>
                          <div className="flex flex-col sm:flex-row items-center gap-3">
                            <div className="w-16 h-16 rounded-xl bg-black overflow-hidden border border-white/10 shrink-0 relative">
                              {svc.imageFit === 'contain' && (
                                <img src={svc.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover scale-125 blur-md opacity-30" />
                              )}
                              <img
                                src={svc.imageUrl}
                                alt={svc.name}
                                className={`relative z-10 w-full h-full ${
                                  svc.imageFit === 'contain'
                                    ? 'object-contain'
                                    : 'object-cover'
                                } ${
                                  svc.imagePosition === 'top'
                                    ? 'object-top'
                                    : svc.imagePosition === 'bottom'
                                    ? 'object-bottom'
                                    : 'object-center'
                                }`}
                              />
                            </div>
                            <div className="flex-1 w-full space-y-1.5">
                              <div className="flex items-center gap-2">
                                <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#1D2125] hover:bg-[#25282c] border border-white/10 text-[11px] font-bold text-[#F3F4F6] flex items-center gap-1.5 active:scale-95">
                                  <Upload className="w-3.5 h-3.5 text-[#F59E0B]" />
                                  <span>Carregar Foto do Aparelho</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) =>
                                      handleImageFileUpload(e, (dataUrl) => {
                                        const updated = localServices.map((s) =>
                                          s.id === svc.id ? { ...s, imageUrl: dataUrl } : s
                                        );
                                        setLocalServices(updated);
                                        onUpdateServices(updated);
                                        notify('Foto do serviço atualizada e salva na nuvem!');
                                      })
                                    }
                                  />
                                </label>
                                <span className="text-[10px] text-[#9CA3AF]">ou cole o link</span>
                              </div>
                              <input
                                type="text"
                                value={svc.imageUrl}
                                onChange={(e) => handleServiceChange(svc.id, 'imageUrl', e.target.value)}
                                className="w-full h-9 sm:h-8 px-2.5 bg-[#151719] border border-white/10 rounded text-[#F3F4F6] text-base sm:text-[11px] font-mono focus:border-[#F59E0B] focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Image Fit & Position Controls */}
                          <ImageFitControl
                            label="Ajustar Encaixe da Foto (Evitar Cortes)"
                            imageUrl={svc.imageUrl}
                            fit={svc.imageFit || 'cover'}
                            position={svc.imagePosition || 'top'}
                            onChangeFit={(newFit) => handleServiceChange(svc.id, 'imageFit', newFit)}
                            onChangePosition={(newPos) => handleServiceChange(svc.id, 'imagePosition', newPos)}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              Duração (Minutos)
                            </label>
                            <input
                              type="number"
                              value={svc.durationMinutes}
                              onChange={(e) => handleServiceChange(svc.id, 'durationMinutes', parseInt(e.target.value) || 30)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              Categoria
                            </label>
                            <select
                              value={svc.category}
                              onChange={(e) => handleServiceChange(svc.id, 'category', e.target.value)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                            >
                              <option value="Cortes">Cortes</option>
                              <option value="Barba">Barba</option>
                              <option value="Combos">Combos</option>
                              <option value="Tratamentos">Tratamentos</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                            Descrição Completa
                          </label>
                          <textarea
                            rows={2}
                            value={svc.description}
                            onChange={(e) => handleServiceChange(svc.id, 'description', e.target.value)}
                            className="w-full p-2.5 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none resize-none"
                          />
                        </div>

                        <div className="pt-2 flex items-center justify-between border-t border-white/[0.05]">
                          <button
                            type="button"
                            onClick={() => handleDeleteService(svc.id)}
                            className="text-xs text-[#ffb4ab] hover:underline flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Excluir</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingServiceId(null)}
                              className="px-3 py-1.5 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveServices}
                              className="px-4 py-1.5 bg-[#F59E0B] text-[#0C0D0E] font-bold text-xs uppercase rounded-lg flex items-center gap-1 shadow-md"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Salvar Serviço</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                        <div className="flex items-start md:items-center gap-3">
                          <div className="w-14 h-14 md:w-12 md:h-12 rounded-xl bg-black overflow-hidden border border-white/10 shrink-0 relative">
                            {svc.imageFit === 'contain' && (
                              <img src={svc.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover scale-125 blur-md opacity-30" />
                            )}
                            <img
                              src={svc.imageUrl}
                              alt={svc.name}
                              className={`relative z-10 w-full h-full ${
                                svc.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                              } ${
                                svc.imagePosition === 'top' ? 'object-top' : svc.imagePosition === 'bottom' ? 'object-bottom' : 'object-center'
                              }`}
                            />
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <strong className="text-sm font-bold text-[#F3F4F6]">{svc.name}</strong>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0C0D0E] text-[#9CA3AF] border border-white/10 font-mono">
                                {svc.category}
                              </span>
                              <span className="text-[10px] text-[#F59E0B] font-mono">
                                {svc.durationMinutes} min
                              </span>
                            </div>
                            <span className="text-[#9CA3AF] text-xs line-clamp-2 md:line-clamp-1 block">{svc.description}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between md:justify-end gap-3 sm:gap-4 shrink-0 pt-2.5 md:pt-0 border-t md:border-t-0 border-white/[0.06]">
                          <div className="text-left md:text-right">
                            <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block md:hidden">Preço:</span>
                            <span className="text-base md:text-sm font-black font-mono text-[#FBBF24] block">
                              {formatCurrencyBRL(svc.price)}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setEditingServiceId(svc.id)}
                            className="h-10 md:h-8 px-4 md:px-3 rounded-xl md:rounded-lg bg-[#0C0D0E] hover:bg-[#1D2125] border border-white/10 text-xs font-bold text-[#F3F4F6] flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#F59E0B]" />
                            <span>Editar Serviço</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: CURSOS & WORKSHOPS (O QUE O USUÁRIO PEDIU)                        */}
        {/* ========================================================================= */}
        {activeTab === 'cursos' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#F3F4F6] flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-[#F59E0B]" />
                  <span>Gerenciador de Cursos & Workshops de Barbearia</span>
                </h3>
                <p className="text-xs text-[#9CA3AF]">
                  Crie e edite cursos da sua academia, defina vagas, valores em R$, instrutores e conteúdo programático.
                </p>
              </div>
              <button
                onClick={handleAddNewCourse}
                className="h-9 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Novo Curso</span>
              </button>
            </div>

            <div className="space-y-3">
              {localCourses.map((course) => {
                const isEditing = editingCourseId === course.id;
                return (
                  <div
                    key={course.id}
                    className={`p-4 rounded-xl border transition-all ${
                      isEditing ? 'bg-[#1A1D20] border-[#F59E0B]' : 'bg-[#151719] border-white/[0.08]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              Título do Curso *
                            </label>
                            <input
                              type="text"
                              value={course.title}
                              onChange={(e) => handleCourseChange(course.id, 'title', e.target.value)}
                              className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                              Valor da Matrícula (R$) *
                            </label>
                            <input
                              type="number"
                              step="50"
                              value={course.price}
                              onChange={(e) => handleCourseChange(course.id, 'price', parseFloat(e.target.value) || 0)}
                              className="w-full h-9 px-3 bg-[#0C0D0E] border border-[#F59E0B]/50 rounded-lg text-[#FBBF24] font-mono text-sm font-black focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Photo edit */}
                        <div className="p-3 rounded-lg bg-[#0C0D0E] border border-white/10 space-y-3">
                          <label className="text-[10px] font-bold uppercase text-[#F59E0B] block">
                            Foto Demonstrativa do Curso
                          </label>
                          <div className="flex flex-col sm:flex-row items-center gap-3">
                            <div className="w-16 h-16 rounded-lg bg-black overflow-hidden border border-white/10 shrink-0 relative">
                              {course.imageFit === 'contain' && (
                                <img
                                  src={course.imageUrl}
                                  alt=""
                                  aria-hidden="true"
                                  className="absolute inset-0 w-full h-full object-cover blur-sm opacity-25 scale-125"
                                />
                              )}
                              <img
                                src={course.imageUrl}
                                alt={course.title}
                                className={`relative z-10 w-full h-full ${
                                  course.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                                } ${
                                  course.imagePosition === 'top' ? 'object-top' : course.imagePosition === 'bottom' ? 'object-bottom' : 'object-center'
                                }`}
                              />
                            </div>
                            <div className="flex-1 w-full space-y-1.5">
                              <div className="flex items-center gap-2">
                                <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#1D2125] hover:bg-[#25282c] border border-white/10 text-[11px] font-bold text-[#F3F4F6] flex items-center gap-1.5">
                                  <Upload className="w-3.5 h-3.5 text-[#F59E0B]" />
                                  <span>Carregar Foto do Aparelho</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) =>
                                      handleImageFileUpload(e, (dataUrl) => {
                                        const updated = localCourses.map((c) =>
                                          c.id === course.id ? { ...c, imageUrl: dataUrl } : c
                                        );
                                        setLocalCourses(updated);
                                        onUpdateCourses(updated);
                                        notify('Foto do curso atualizada e salva na nuvem!');
                                      })
                                    }
                                  />
                                </label>
                                <span className="text-[10px] text-[#9CA3AF]">ou cole o link</span>
                              </div>
                              <input
                                type="text"
                                value={course.imageUrl}
                                onChange={(e) => handleCourseChange(course.id, 'imageUrl', e.target.value)}
                                className="w-full h-8 px-2.5 bg-[#151719] border border-white/10 rounded text-[#F3F4F6] text-[11px] font-mono focus:border-[#F59E0B] focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Ajuste de Enquadramento */}
                          <ImageFitControl
                            fit={course.imageFit || 'cover'}
                            position={course.imagePosition || 'center'}
                            imageUrl={course.imageUrl}
                            onChangeFit={(fit) => handleCourseChange(course.id, 'imageFit', fit)}
                            onChangePosition={(pos) => handleCourseChange(course.id, 'imagePosition', pos)}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              Instrutor / Barbeiro Responsável
                            </label>
                            <input
                              type="text"
                              value={course.instructor}
                              onChange={(e) => handleCourseChange(course.id, 'instructor', e.target.value)}
                              className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              Carga Horária (Horas)
                            </label>
                            <input
                              type="number"
                              value={course.durationHours}
                              onChange={(e) => handleCourseChange(course.id, 'durationHours', parseInt(e.target.value) || 12)}
                              className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              Vagas Disponíveis
                            </label>
                            <input
                              type="number"
                              value={course.availableSpots}
                              onChange={(e) => handleCourseChange(course.id, 'availableSpots', parseInt(e.target.value) || 5)}
                              className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              Início da Turma
                            </label>
                            <input
                              type="text"
                              value={course.startDate}
                              onChange={(e) => handleCourseChange(course.id, 'startDate', e.target.value)}
                              className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                            Descrição do Curso
                          </label>
                          <textarea
                            rows={2}
                            value={course.description}
                            onChange={(e) => handleCourseChange(course.id, 'description', e.target.value)}
                            className="w-full p-2.5 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none resize-none"
                          />
                        </div>

                        <div className="pt-2 flex items-center justify-between border-t border-white/[0.05]">
                          <button
                            type="button"
                            onClick={() => handleDeleteCourse(course.id)}
                            className="text-xs text-[#ffb4ab] hover:underline flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Excluir Curso</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCourseId(null)}
                              className="px-3 py-1.5 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveCourses}
                              className="px-4 py-1.5 bg-[#F59E0B] text-[#0C0D0E] font-bold text-xs uppercase rounded-lg flex items-center gap-1 shadow-md"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Salvar Curso</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 text-xs">
                        <div className="flex items-start md:items-center gap-3">
                          <div className="w-16 h-16 md:w-14 md:h-14 rounded-xl overflow-hidden bg-black border border-white/10 shrink-0 relative">
                            {course.imageFit === 'contain' && (
                              <img
                                src={course.imageUrl}
                                alt=""
                                aria-hidden="true"
                                className="absolute inset-0 w-full h-full object-cover blur-sm opacity-25 scale-125"
                              />
                            )}
                            <img
                              src={course.imageUrl}
                              alt={course.title}
                              className={`relative z-10 w-full h-full ${
                                course.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                              } ${
                                course.imagePosition === 'top' ? 'object-top' : course.imagePosition === 'bottom' ? 'object-bottom' : 'object-center'
                              }`}
                            />
                          </div>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="text-sm font-bold text-[#F3F4F6]">{course.title}</strong>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0C0D0E] text-[#86efac] border border-[#86efac]/30 font-bold">
                                {course.availableSpots} vagas
                              </span>
                            </div>
                            <span className="text-[#9CA3AF] text-xs block">
                              Instrutor: <strong className="text-[#F3F4F6]">{course.instructor}</strong> · {course.durationHours}h
                            </span>
                            <span className="text-[11px] text-[#FBBF24] block font-mono">
                              Início da turma: {course.startDate}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between md:justify-end gap-3 pt-2 md:pt-0 border-t md:border-t-0 border-white/[0.06]">
                          <div className="text-left md:text-right">
                            <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block md:hidden">Matrícula:</span>
                            <span className="text-base md:text-sm font-black font-mono text-[#FBBF24]">
                              {formatCurrencyBRL(course.price)}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setEditingCourseId(course.id)}
                            className="h-10 md:h-8 px-4 md:px-3 rounded-xl md:rounded-lg bg-[#0C0D0E] hover:bg-[#1D2125] border border-white/10 text-xs font-bold text-[#F3F4F6] flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#F59E0B]" />
                            <span>Editar Curso</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5: TEMAS & FOTO DA HOME (O QUE O USUÁRIO PEDIU)                      */}
        {/* ========================================================================= */}
        {activeTab === 'temas' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateAtelierConfig(localConfig);
              notify('Foto e layout da Home salvos com sucesso!');
            }}
            className="space-y-6 text-xs"
          >
            <div className="bg-[#151719] p-4 rounded-2xl border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#F3F4F6] flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#F59E0B]" />
                  <span>Foto de Entrada & Identidade Visual da Home</span>
                </h3>
                <p className="text-xs text-[#9CA3AF]">
                  Modifique a foto principal de fundo do site, títulos e comodidades que os clientes visualizam na chegada.
                </p>
              </div>

              <button
                type="submit"
                className="h-9 px-5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Salvar Foto e Layout</span>
              </button>
            </div>

            {/* LIVE PREVIEW BANNER */}
            <div className="space-y-3">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B] block">
                Foto Atual de Entrada da Barbearia
              </label>

              <div className="relative w-full h-56 sm:h-64 rounded-2xl overflow-hidden border-2 border-white/10 shadow-2xl bg-black">
                {localConfig.heroImageFit === 'contain' && (
                  <img
                    src={localConfig.heroImageUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover blur-md opacity-30 scale-125"
                  />
                )}
                <img
                  src={localConfig.heroImageUrl}
                  alt="Entrada do Atelier"
                  className={`relative z-10 w-full h-full ${
                    localConfig.heroImageFit === 'contain' ? 'object-contain' : 'object-cover'
                  } ${
                    localConfig.heroImagePosition === 'top' ? 'object-top' : localConfig.heroImagePosition === 'bottom' ? 'object-bottom' : 'object-center'
                  }`}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1600&q=80';
                  }}
                />
                <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#0C0D0E] via-[#0C0D0E]/60 to-transparent flex flex-col justify-end p-5">
                  <span className="text-[10px] font-bold uppercase text-[#F59E0B] bg-[#0C0D0E]/80 backdrop-blur-md px-2.5 py-1 rounded w-fit border border-[#F59E0B]/30 mb-1">
                    Como o cliente vê na página inicial
                  </span>
                  <h4 className="text-xl sm:text-2xl font-black text-[#F3F4F6]">
                    {localConfig.heroTitle} <span className="text-[#F59E0B]">{localConfig.heroTitleAccent}</span>
                  </h4>
                  <p className="text-xs text-[#9CA3AF] line-clamp-1 max-w-xl">
                    {localConfig.heroDescription}
                  </p>
                </div>
              </div>

              {/* Upload Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <input
                    type="file"
                    ref={heroFileInputRef}
                    accept="image/*"
                    onChange={(e) =>
                      handleImageFileUpload(e, (dataUrl) => {
                        const updatedCfg = { ...localConfig, heroImageUrl: dataUrl };
                        setLocalConfig(updatedCfg);
                        onUpdateAtelierConfig(updatedCfg);
                        notify('Foto da entrada salva na nuvem!');
                      })
                    }
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => heroFileInputRef.current?.click()}
                    className="w-full h-10 rounded-xl bg-[#1D2125] hover:bg-[#25282c] border border-[#F59E0B]/40 text-[#F3F4F6] text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4 text-[#F59E0B]" />
                    <span>Carregar Foto do Aparelho</span>
                  </button>
                  <span className="text-[10px] text-[#9CA3AF] block mt-1 text-center">
                    JPG, PNG ou WEBP (Até 5MB)
                  </span>
                </div>

                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={localConfig.heroImageUrl}
                    onChange={(e) => setLocalConfig({ ...localConfig, heroImageUrl: e.target.value })}
                    placeholder="Ou cole uma URL direta da imagem (https://...)"
                    className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-xl text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                  />
                  <span className="text-[10px] text-[#9CA3AF] block mt-1">
                    Cole o link de qualquer foto na internet ou clique em um tema pronto abaixo.
                  </span>
                </div>
              </div>

              {/* Ajuste de Enquadramento da Foto de Entrada */}
              <div className="p-3 bg-[#0C0D0E] rounded-xl border border-white/10">
                <ImageFitControl
                  fit={localConfig.heroImageFit || 'cover'}
                  position={localConfig.heroImagePosition || 'center'}
                  imageUrl={localConfig.heroImageUrl}
                  onChangeFit={(fit) => setLocalConfig({ ...localConfig, heroImageFit: fit })}
                  onChangePosition={(pos) => setLocalConfig({ ...localConfig, heroImagePosition: pos })}
                />
              </div>

              {/* Presets */}
              <div className="pt-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-2">
                  Temas Fotográficos Prontos para Barbearia de Luxo (Clique para Aplicar)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {HERO_PRESETS.map((preset, idx) => {
                    const isCurrent = localConfig.heroImageUrl === preset.url;
                    return (
                      <div
                        key={idx}
                        onClick={() => {
                          setLocalConfig({ ...localConfig, heroImageUrl: preset.url });
                          notify(`Foto aplicada: "${preset.name}".`);
                        }}
                        className={`cursor-pointer rounded-xl overflow-hidden border p-1.5 transition-all ${
                          isCurrent
                            ? 'bg-[#1D2125] border-[#F59E0B] shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                            : 'bg-[#151719] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="h-16 w-full rounded-lg overflow-hidden mb-1.5 bg-black relative">
                          <img src={preset.url} alt={preset.name} className="w-full h-full object-cover" />
                          {isCurrent && (
                            <div className="absolute inset-0 bg-[#F59E0B]/30 flex items-center justify-center">
                              <Check className="w-4 h-4 text-white stroke-[3]" />
                            </div>
                          )}
                        </div>
                        <strong className="text-[11px] font-bold text-[#F3F4F6] block truncate">{preset.name}</strong>
                        <span className="text-[9px] text-[#9CA3AF] line-clamp-1">{preset.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* TEXT HEADLINES */}
            <div className="space-y-4 pt-4 border-t border-white/[0.08]">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                Textos em Destaque na Fachada
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Título Principal da Entrada *
                  </label>
                  <input
                    type="text"
                    required
                    value={localConfig.heroTitle}
                    onChange={(e) => setLocalConfig({ ...localConfig, heroTitle: e.target.value })}
                    className="w-full h-9 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                    Palavra / Frase em Destaque Dourado *
                  </label>
                  <input
                    type="text"
                    required
                    value={localConfig.heroTitleAccent}
                    onChange={(e) => setLocalConfig({ ...localConfig, heroTitleAccent: e.target.value })}
                    className="w-full h-9 px-3 bg-[#151719] border border-[#F59E0B]/40 rounded-lg text-[#FBBF24] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                  Texto de Boas-Vindas da Home *
                </label>
                <textarea
                  rows={2}
                  required
                  value={localConfig.heroDescription}
                  onChange={(e) => setLocalConfig({ ...localConfig, heroDescription: e.target.value })}
                  className="w-full p-2.5 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none resize-none leading-relaxed"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                  Ano de Início / Slogan no Topo da Home (Ex: Desde 2012)
                </label>
                <input
                  type="text"
                  value={localConfig.establishedYear || 'Desde 2012'}
                  onChange={(e) => setLocalConfig({ ...localConfig, establishedYear: e.target.value })}
                  placeholder="Desde 2012"
                  className="w-full h-9 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Comodidade 1</label>
                  <input
                    type="text"
                    value={localConfig.amenity1}
                    onChange={(e) => setLocalConfig({ ...localConfig, amenity1: e.target.value })}
                    className="w-full h-9 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Comodidade 2</label>
                  <input
                    type="text"
                    value={localConfig.amenity2}
                    onChange={(e) => setLocalConfig({ ...localConfig, amenity2: e.target.value })}
                    className="w-full h-9 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Comodidade 3</label>
                  <input
                    type="text"
                    value={localConfig.amenity3}
                    onChange={(e) => setLocalConfig({ ...localConfig, amenity3: e.target.value })}
                    className="w-full h-9 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </form>
        )}

        {/* ========================================================================= */}
        {/* TAB 6: GALERIA & PORTFÓLIO (EDITOR COMPLETO + ANTES/DEPOIS)               */}
        {/* ========================================================================= */}
        {activeTab === 'galeria' && (() => {
          const galleryCategories = [
            { id: 'todos', label: 'Todos' },
            { id: 'fade', label: 'Fade & Degradê' },
            { id: 'barba', label: 'Barba & Rituais' },
            { id: 'classico', label: 'Clássico' },
            { id: 'freestyle', label: 'Freestyle & Riscos' },
            { id: 'produtos', label: 'Produtos' }
          ];

          const categoryLabelMap: Record<string, string> = {
            fade: 'Fade & Degradê',
            barba: 'Barba & Rituais',
            classico: 'Clássico',
            freestyle: 'Freestyle & Riscos',
            produtos: 'Produtos'
          };

          const filteredGallery = localGallery.filter((item) => {
            const matchesCat = galleryCategoryFilter === 'todos' || item.category === galleryCategoryFilter;
            const q = gallerySearch.trim().toLowerCase();
            if (!q) return matchesCat;
            return (
              matchesCat &&
              (item.title.toLowerCase().includes(q) ||
                item.technique.toLowerCase().includes(q) ||
                item.barberName.toLowerCase().includes(q) ||
                item.description.toLowerCase().includes(q) ||
                (item.tags || []).some((t) => t.toLowerCase().includes(q)))
            );
          });

          const beforeAfterCount = localGallery.filter((g) => !!g.beforeImageUrl).length;
          const highlightItem = localGallery.find((g) => g.isWeekHighlight);
          const editingItem = editingGalleryId
            ? localGallery.find((g) => g.id === editingGalleryId) || null
            : null;

          return (
            <div className="space-y-5">
              {/* Top Action Header */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#151719] via-[#1f1a12] to-[#151719] border border-[#F59E0B]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                <div className="space-y-1">
                  <h3 className="text-base sm:text-lg font-black text-[#F3F4F6] flex items-center gap-2">
                    <Camera className="w-5 h-5 text-[#F59E0B]" />
                    <span>Portfólio de Trabalhos & Antes/Depois</span>
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    Adicione fotos reais, ative o comparador Antes & Depois, escolha o Corte da Semana e organize a ordem exibida para os clientes.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-[#9CA3AF]">
                    <span className="text-[#F3F4F6] font-bold">{localGallery.length} trabalho(s)</span>
                    <span>·</span>
                    <span className="text-[#FBBF24]">{beforeAfterCount} com Antes & Depois</span>
                    {highlightItem && (
                      <>
                        <span>·</span>
                        <span className="text-[#86efac]">Destaque: {highlightItem.title}</span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddGalleryWork}
                  className="h-10 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] active:scale-[0.98] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_4px_18px_rgba(245,158,11,0.3)] shrink-0 transition-all"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Novo Trabalho</span>
                </button>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {galleryCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setGalleryCategoryFilter(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                        galleryCategoryFilter === cat.id
                          ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md'
                          : 'bg-[#151719] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/[0.06]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-64 shrink-0">
                  <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={gallerySearch}
                    onChange={(e) => setGallerySearch(e.target.value)}
                    placeholder="Buscar corte, técnica ou barbeiro..."
                    className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#151719] border border-white/10 text-xs text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
              </div>

              {/* Inline Delete Confirmation Banner */}
              {galleryItemToDelete && (
                <div className="p-4 rounded-xl bg-red-950/50 border border-red-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                    <div className="text-xs">
                      <strong className="text-red-200 block">
                        Excluir "{galleryItemToDelete.title}" do portfólio?
                      </strong>
                      <span className="text-red-300/80">
                        Esta foto deixará de aparecer na Galeria pública dos clientes.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setGalleryItemToDelete(null)}
                      className="h-9 px-3 rounded-lg bg-[#151719] border border-white/10 text-xs font-semibold text-[#9CA3AF] hover:text-white"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmDeleteGalleryItem(galleryItemToDelete.id)}
                      className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Confirmar Exclusão</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Portfolio Cards Grid */}
              {filteredGallery.length === 0 ? (
                <div className="p-10 text-center rounded-2xl bg-[#151719] border border-white/[0.06] space-y-3">
                  <ImageIcon className="w-10 h-10 text-[#F59E0B]/40 mx-auto" />
                  <p className="text-sm font-bold text-[#F3F4F6]">Nenhum trabalho encontrado neste filtro.</p>
                  <button
                    type="button"
                    onClick={handleAddGalleryWork}
                    className="h-9 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar Primeiro Trabalho</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredGallery.map((item) => {
                    const globalIdx = localGallery.findIndex((g) => g.id === item.id);
                    const isShowingBefore = !!galleryPreviewBefore[item.id] && !!item.beforeImageUrl;

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-2xl bg-[#151719] border transition-all flex flex-col justify-between gap-3 ${
                          item.isWeekHighlight
                            ? 'border-[#F59E0B]/60 shadow-[0_8px_24px_rgba(245,158,11,0.12)]'
                            : 'border-white/[0.08] hover:border-white/20'
                        }`}
                      >
                        <div className="space-y-2.5">
                          {/* Photo Container */}
                          <div className="relative h-48 rounded-xl overflow-hidden bg-black border border-white/[0.06]">
                            {item.imageFit === 'contain' && (
                              <img
                                src={isShowingBefore ? item.beforeImageUrl : item.imageUrl}
                                alt=""
                                aria-hidden="true"
                                className="absolute inset-0 w-full h-full object-cover blur-md opacity-25 scale-125"
                              />
                            )}
                            <img
                              src={isShowingBefore ? item.beforeImageUrl : item.imageUrl}
                              alt={item.title}
                              className={`relative z-10 w-full h-full ${
                                item.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                              } ${
                                item.imagePosition === 'top'
                                  ? 'object-top'
                                  : item.imagePosition === 'bottom'
                                  ? 'object-bottom'
                                  : 'object-center'
                              }`}
                            />
                            <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/75 via-transparent to-black/30 pointer-events-none" />

                            {/* Top Left Category & Highlight Badges */}
                            <div className="absolute top-2 left-2 z-30 flex flex-wrap items-center gap-1.5">
                              <span className="text-[9px] font-bold uppercase tracking-wider bg-black/80 text-[#F3F4F6] px-2 py-0.5 rounded border border-white/15">
                                {categoryLabelMap[item.category] || item.category}
                              </span>
                              {item.isWeekHighlight && (
                                <span className="text-[9px] font-black uppercase tracking-wider bg-[#F59E0B] text-[#0C0D0E] px-2 py-0.5 rounded flex items-center gap-1 shadow">
                                  <Flame className="w-3 h-3 fill-current" />
                                  Corte da Semana
                                </span>
                              )}
                              {item.isTrending && (
                                <span className="text-[9px] font-bold uppercase bg-[#142318]/90 text-[#86efac] px-2 py-0.5 rounded border border-[#25D366]/40">
                                  Em Alta
                                </span>
                              )}
                            </div>

                            {/* Order Reorder Arrows Top Right */}
                            <div className="absolute top-2 right-2 z-30 flex items-center gap-1">
                              <button
                                type="button"
                                disabled={globalIdx <= 0}
                                onClick={() => handleMoveGalleryItem(item.id, 'left')}
                                title="Mover para antes"
                                className="w-7 h-7 rounded-md bg-black/75 hover:bg-black text-[#F3F4F6] disabled:opacity-30 border border-white/15 flex items-center justify-center transition-colors"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={globalIdx === -1 || globalIdx >= localGallery.length - 1}
                                onClick={() => handleMoveGalleryItem(item.id, 'right')}
                                title="Mover para depois"
                                className="w-7 h-7 rounded-md bg-black/75 hover:bg-black text-[#F3F4F6] disabled:opacity-30 border border-white/15 flex items-center justify-center transition-colors"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Interactive Before/After Switch Button */}
                            {item.beforeImageUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setGalleryPreviewBefore((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id]
                                  }))
                                }
                                className={`absolute bottom-2 left-2 z-30 text-[10px] font-bold uppercase px-2.5 py-1 rounded-md flex items-center gap-1.5 border transition-all ${
                                  isShowingBefore
                                    ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#F59E0B]'
                                    : 'bg-black/80 text-[#F59E0B] border-[#F59E0B]/40 hover:bg-black'
                                }`}
                              >
                                <ArrowLeftRight className="w-3 h-3" />
                                <span>{isShowingBefore ? 'Vendo: ANTES (voltar)' : 'Antes & Depois'}</span>
                              </button>
                            )}

                            {item.price && item.price > 0 && (
                              <span className="absolute bottom-2 right-2 z-30 text-[10px] font-mono font-bold bg-black/80 text-[#FBBF24] px-2 py-0.5 rounded border border-[#F59E0B]/30">
                                {formatCurrencyBRL(item.price)}
                              </span>
                            )}
                          </div>

                          {/* Card Info */}
                          <div className="space-y-1">
                            <strong className="text-sm font-bold text-[#F3F4F6] block leading-snug">
                              {item.title}
                            </strong>
                            <span className="text-[11px] text-[#F59E0B] font-medium block">
                              {item.barberName} · {item.technique}
                            </span>
                            <p className="text-[11px] text-[#9CA3AF] line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        {/* Quick Feature Toggles & Actions */}
                        <div className="pt-2.5 border-t border-white/[0.06] space-y-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSetWeekHighlight(item.id)}
                              className={`flex-1 h-8 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 border transition-colors ${
                                item.isWeekHighlight
                                  ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FBBF24]'
                                  : 'bg-[#0C0D0E] border-white/10 text-[#9CA3AF] hover:text-[#FBBF24] hover:border-[#F59E0B]/40'
                              }`}
                            >
                              <Star className={`w-3 h-3 ${item.isWeekHighlight ? 'fill-current' : ''}`} />
                              <span>{item.isWeekHighlight ? 'Destaque Ativo' : 'Corte Semana'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleGalleryTrending(item.id)}
                              className={`h-8 px-2.5 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 border transition-colors ${
                                item.isTrending
                                  ? 'bg-[#142318] border-[#25D366]/50 text-[#86efac]'
                                  : 'bg-[#0C0D0E] border-white/10 text-[#9CA3AF] hover:text-[#86efac]'
                              }`}
                              title="Ativar ou desativar selo Em Alta"
                            >
                              <Flame className="w-3 h-3" />
                              <span>Em Alta</span>
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenGalleryEditor(item)}
                              className="h-9 px-3 rounded-lg bg-[#1D2125] hover:bg-[#262b30] border border-white/10 text-xs font-bold text-[#F3F4F6] flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#F59E0B]" />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setGalleryItemToDelete(item)}
                              className="h-9 px-3 rounded-lg bg-red-950/35 hover:bg-red-900/50 border border-red-500/25 text-xs font-bold text-red-400 hover:text-red-300 flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Excluir</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* FULL GALLERY WORK EDITOR MODAL */}
              {editingItem && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
                  <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#151719] border border-[#F59E0B]/50 p-4 sm:p-6 shadow-2xl space-y-5">
                    {/* Modal Header */}
                    <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B]">
                          <Camera className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-widest text-[#F59E0B] block">
                            Editor de Portfólio & Antes/Depois
                          </span>
                          <h4 className="text-base font-black text-[#F3F4F6]">
                            {editingItem.title || 'Editar Trabalho'}
                          </h4>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingGalleryId(null)}
                        aria-label="Fechar editor de trabalho"
                        className="w-9 h-9 rounded-lg bg-[#0C0D0E] border border-white/10 text-[#9CA3AF] hover:text-white flex items-center justify-center shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Photos Section: Main (Depois) + Optional (Antes) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      {/* Main Result Photo */}
                      <div className="p-3.5 rounded-xl bg-[#0C0D0E] border border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-bold uppercase text-[#F59E0B]">
                            Foto Principal (Depois / Resultado) *
                          </label>
                          <label className="cursor-pointer px-2.5 py-1 rounded-md bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/40 text-[#FBBF24] text-[10px] font-bold flex items-center gap-1">
                            <Upload className="w-3 h-3" />
                            <span>Enviar Foto</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                handleGalleryImageUpload(e, (url) => {
                                  const updated = localGallery.map((g) =>
                                    g.id === editingItem.id ? { ...g, imageUrl: url } : g
                                  );
                                  setLocalGallery(updated);
                                  onUpdateGallery(updated);
                                  notify('Foto principal salva na nuvem!');
                                })
                              }
                            />
                          </label>
                        </div>

                        <div className="h-36 rounded-lg overflow-hidden bg-black border border-white/10 relative">
                          {editingItem.imageUrl ? (
                            <img
                              src={editingItem.imageUrl}
                              alt="Resultado"
                              className={`w-full h-full ${
                                editingItem.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                              } ${
                                editingItem.imagePosition === 'top'
                                  ? 'object-top'
                                  : editingItem.imagePosition === 'bottom'
                                  ? 'object-bottom'
                                  : 'object-center'
                              }`}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#6B7280] text-xs">
                              Sem foto principal
                            </div>
                          )}
                        </div>

                        <input
                          type="url"
                          value={editingItem.imageUrl}
                          onChange={(e) => handleGalleryFieldChange(editingItem.id, 'imageUrl', e.target.value)}
                          placeholder="Ou cole a URL da foto principal..."
                          className="w-full h-8 px-2.5 bg-[#151719] border border-white/10 rounded text-[11px] text-[#F3F4F6] font-mono focus:border-[#F59E0B] focus:outline-none"
                        />
                      </div>

                      {/* Optional Before Photo */}
                      <div className="p-3.5 rounded-xl bg-[#0C0D0E] border border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[10px] font-bold uppercase text-[#9CA3AF]">
                            Foto "Antes" (Opcional)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <label className="cursor-pointer px-2.5 py-1 rounded-md bg-[#1D2125] hover:bg-[#262b30] border border-white/15 text-[#F3F4F6] text-[10px] font-bold flex items-center gap-1">
                              <Upload className="w-3 h-3 text-[#F59E0B]" />
                              <span>Foto Antes</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) =>
                                  handleGalleryImageUpload(e, (url) => {
                                    const updated = localGallery.map((g) =>
                                      g.id === editingItem.id ? { ...g, beforeImageUrl: url } : g
                                    );
                                    setLocalGallery(updated);
                                    onUpdateGallery(updated);
                                    notify('Foto Antes salva na nuvem!');
                                  })
                                }
                              />
                            </label>
                            {editingItem.beforeImageUrl && (
                              <button
                                type="button"
                                onClick={() => handleGalleryFieldChange(editingItem.id, 'beforeImageUrl', undefined)}
                                title="Remover foto Antes"
                                className="px-2 py-1 rounded-md bg-red-950/60 hover:bg-red-900/70 border border-red-500/30 text-red-300 text-[10px] font-bold"
                              >
                                Remover
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="h-36 rounded-lg overflow-hidden bg-black border border-white/10 relative">
                          {editingItem.beforeImageUrl ? (
                            <img
                              src={editingItem.beforeImageUrl}
                              alt="Antes"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-[#6B7280] text-[11px] gap-1 px-4 text-center">
                              <ArrowLeftRight className="w-5 h-5 text-[#F59E0B]/40" />
                              <span>Adicione uma foto "Antes" para ativar o botão de comparação na Galeria.</span>
                            </div>
                          )}
                        </div>

                        <input
                          type="url"
                          value={editingItem.beforeImageUrl || ''}
                          onChange={(e) =>
                            handleGalleryFieldChange(
                              editingItem.id,
                              'beforeImageUrl',
                              e.target.value.trim() ? e.target.value : undefined
                            )
                          }
                          placeholder="Ou cole a URL da foto Antes (opcional)..."
                          className="w-full h-8 px-2.5 bg-[#151719] border border-white/10 rounded text-[11px] text-[#F3F4F6] font-mono focus:border-[#F59E0B] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Image Fit & Framing Control */}
                    <ImageFitControl
                      label="Ajustar Enquadramento da Foto Principal"
                      imageUrl={editingItem.imageUrl}
                      fit={editingItem.imageFit || 'cover'}
                      position={editingItem.imagePosition || 'center'}
                      onChangeFit={(newFit) => handleGalleryFieldChange(editingItem.id, 'imageFit', newFit)}
                      onChangePosition={(newPos) => handleGalleryFieldChange(editingItem.id, 'imagePosition', newPos)}
                    />

                    {/* Fields Grid */}
                    <div className="space-y-3.5 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                            Título do Corte / Trabalho *
                          </label>
                          <input
                            type="text"
                            value={editingItem.title}
                            onChange={(e) => handleGalleryFieldChange(editingItem.id, 'title', e.target.value)}
                            placeholder="Ex: Skin Fade Taper & Texturizado"
                            className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                            Barbeiro Responsável
                          </label>
                          <select
                            value={editingItem.barberName}
                            onChange={(e) => handleGalleryFieldChange(editingItem.id, 'barberName', e.target.value)}
                            className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                          >
                            {localBarbers.map((b) => (
                              <option key={b.id} value={b.name}>
                                {b.name}
                              </option>
                            ))}
                            {!localBarbers.some((b) => b.name === editingItem.barberName) && (
                              <option value={editingItem.barberName}>{editingItem.barberName}</option>
                            )}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                            Categoria
                          </label>
                          <select
                            value={editingItem.category}
                            onChange={(e) => handleGalleryFieldChange(editingItem.id, 'category', e.target.value)}
                            className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                          >
                            <option value="fade">Fade & Degradê</option>
                            <option value="barba">Barba & Rituais</option>
                            <option value="classico">Pompadour Clássico</option>
                            <option value="freestyle">Freestyle & Riscos</option>
                            <option value="produtos">Linha de Produtos</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                            Técnica Utilizada
                          </label>
                          <input
                            type="text"
                            value={editingItem.technique}
                            onChange={(e) => handleGalleryFieldChange(editingItem.id, 'technique', e.target.value)}
                            placeholder="Ex: Mid Fade + Navalha"
                            className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                            Valor de Referência (R$, opcional)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={editingItem.price ?? ''}
                            onChange={(e) =>
                              handleGalleryFieldChange(
                                editingItem.id,
                                'price',
                                e.target.value ? Number(e.target.value) : undefined
                              )
                            }
                            placeholder="Ex: 50"
                            className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#FBBF24] font-mono text-xs focus:border-[#F59E0B] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                          Descrição do Trabalho
                        </label>
                        <textarea
                          rows={2}
                          value={editingItem.description}
                          onChange={(e) => handleGalleryFieldChange(editingItem.id, 'description', e.target.value)}
                          placeholder="Descreva o acabamento, produtos usados e detalhes do corte..."
                          className="w-full p-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none resize-none"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                          Tags / Hashtags (separadas por vírgula)
                        </label>
                        <input
                          type="text"
                          value={galleryTagsDraft}
                          onChange={(e) => setGalleryTagsDraft(e.target.value)}
                          placeholder="Skin Fade, Na Régua, Degradê"
                          className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                        />
                      </div>

                      {/* Visibility & Feature Toggles */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <label className="flex items-center justify-between p-3 rounded-xl bg-[#0C0D0E] border border-white/10 cursor-pointer hover:border-[#F59E0B]/40">
                          <div>
                            <strong className="text-xs text-[#F3F4F6] block">Corte da Semana (Destaque)</strong>
                            <span className="text-[10px] text-[#9CA3AF]">Exibe em destaque grande no topo da Galeria</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={!!editingItem.isWeekHighlight}
                            onChange={(e) =>
                              handleGalleryFieldChange(editingItem.id, 'isWeekHighlight', e.target.checked)
                            }
                            className="w-4 h-4 accent-[#F59E0B]"
                          />
                        </label>

                        <label className="flex items-center justify-between p-3 rounded-xl bg-[#0C0D0E] border border-white/10 cursor-pointer hover:border-[#25D366]/40">
                          <div>
                            <strong className="text-xs text-[#F3F4F6] block">Selo "Em Alta / Alta Demanda"</strong>
                            <span className="text-[10px] text-[#9CA3AF]">Mostra selo de destaque nos cards da Galeria</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={!!editingItem.isTrending}
                            onChange={(e) =>
                              handleGalleryFieldChange(editingItem.id, 'isTrending', e.target.checked)
                            }
                            className="w-4 h-4 accent-[#25D366]"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Modal Footer Actions */}
                    <div className="pt-3 border-t border-white/[0.08] flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setGalleryItemToDelete(editingItem);
                          setEditingGalleryId(null);
                        }}
                        className="w-full sm:w-auto h-10 px-3.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 border border-red-500/30 text-red-400 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Excluir Trabalho</span>
                      </button>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => setEditingGalleryId(null)}
                          className="flex-1 sm:flex-initial h-10 px-4 rounded-lg bg-[#0C0D0E] border border-white/10 text-xs font-semibold text-[#9CA3AF] hover:text-white"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveGalleryItem}
                          className="flex-1 sm:flex-initial h-10 px-5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Salvar Trabalho</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* ========================================================================= */}
        {/* TAB: BARBEIROS & EQUIPE (WHATSAPP & ACESSO)                               */}
        {/* ========================================================================= */}
        {activeTab === 'barbeiros' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-[#151719] via-[#1a2e22] to-[#151719] border border-[#25D366]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-[#F3F4F6] flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#25D366]" />
                    <span>Barbeiros & Equipe — Cadastro de WhatsApp & Acesso</span>
                  </h3>
                  <span className="text-[10px] uppercase font-bold bg-[#25D366]/20 text-[#25D366] border border-[#25D366]/40 px-2 py-0.5 rounded-full">
                    Notificações Ativas
                  </span>
                </div>
                <p className="text-xs text-[#9CA3AF] mt-1">
                  Configure o WhatsApp de cada barbeiro (onde chegam os alertas automáticos de novos agendamentos), fotos de perfil, especialidades e PIN de acesso.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#86efac] font-mono text-[11px] bg-black/40 px-3 py-1.5 rounded-lg border border-[#25D366]/30 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>{localBarbers.length} Barbeiros com Notificação</span>
                </span>
                <button
                  type="button"
                  onClick={handleAddNewBarber}
                  className="h-8 px-3.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md transition-all active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>+ Novo Barbeiro</span>
                </button>
              </div>
            </div>

            {/* WHATSAPP OFFICIAL BOOKING DISPATCH CENTER */}
            <div className="p-3.5 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#121f15] via-[#151719] to-[#0d1610] border-2 border-[#25D366] shadow-[0_10px_35px_rgba(37,211,102,0.18)] space-y-4 sm:space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 border-b border-[#25D366]/20 pb-3 sm:pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 sm:p-2 rounded-xl bg-[#25D366]/20 border border-[#25D366]/40 text-[#25D366] shrink-0">
                      <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                    </span>
                    <div>
                      <h4 className="text-sm sm:text-lg font-black text-[#F3F4F6] flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <span>Central de Conexão do WhatsApp</span>
                        <span className="text-[9px] sm:text-[10px] uppercase font-mono font-bold bg-[#25D366] text-[#0C0D0E] px-2 py-0.5 rounded-full">
                          Oficial
                        </span>
                      </h4>
                      <p className="text-[11px] sm:text-xs text-[#A7F3D0]/80 mt-0.5">
                        Defina o WhatsApp onde você recebe todos os agendamentos da barbearia.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto shrink-0 pt-1 sm:pt-0">
                  <button
                    type="button"
                    onClick={handleTestWhatsApp}
                    className="h-10 sm:h-9 px-3.5 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] border border-[#25D366]/40 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm"
                    title="Abre o WhatsApp com mensagem de teste para certificar que está funcionando"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Testar no Meu WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveWhatsAppConfig}
                    className="h-10 sm:h-9 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-md"
                  >
                    <Save className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Salvar Configuração</span>
                  </button>
                </div>
              </div>

              {/* Form Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {/* 1. Main WhatsApp Phone */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#A7F3D0] flex items-center gap-1.5">
                    <PhoneCall className="w-3.5 h-3.5 text-[#25D366]" />
                    <span>Seu WhatsApp Principal (Dono / Recepção) *</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={localConfig.mainWhatsApp || localConfig.phone || ''}
                    onChange={(e) => setLocalConfig({ ...localConfig, mainWhatsApp: e.target.value, phone: e.target.value })}
                    placeholder="(21) 97425-6339"
                    className="w-full h-11 px-3.5 bg-[#0C0D0E] border-2 border-[#25D366]/50 rounded-xl text-base sm:text-sm font-mono font-bold text-[#86efac] focus:border-[#25D366] focus:outline-none focus:ring-2 focus:ring-[#25D366]/30 transition-all placeholder-[#9CA3AF]/40"
                  />
                  <p className="text-[10px] sm:text-[11px] text-[#9CA3AF]">
                    Ex: <code className="text-[#86efac] font-bold font-mono">(21) 97425-6339</code>. O link do WhatsApp é gerado automaticamente com o código do país (+55).
                  </p>
                </div>

                {/* 2. Destination mode */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#A7F3D0] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#25D366]" />
                    <span>Destino dos Agendamentos</span>
                  </label>
                  <select
                    value={localConfig.whatsappDestination || 'barber'}
                    onChange={(e) => setLocalConfig({ ...localConfig, whatsappDestination: e.target.value as any })}
                    className="w-full h-11 px-3.5 bg-[#0C0D0E] border border-white/10 rounded-xl text-base sm:text-xs font-bold text-[#F3F4F6] focus:border-[#25D366] focus:outline-none"
                  >
                    <option value="barber">Para o WhatsApp do Barbeiro Selecionado (Padrão)</option>
                    <option value="owner">Sempre para o Meu WhatsApp (Dono / Central)</option>
                    <option value="both">Exibir opções para Ambos (Dono e Barbeiro)</option>
                  </select>
                  <p className="text-[10px] sm:text-[11px] text-[#9CA3AF]">
                    {localConfig.whatsappDestination === 'barber'
                      ? 'Cada agendamento será enviado para o WhatsApp cadastrado no perfil de cada barbeiro.'
                      : 'Todos os agendamentos de todos os barbeiros cairão diretamente no seu WhatsApp principal.'}
                  </p>
                </div>

                {/* 3. Auto-open Toggle */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#A7F3D0] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>Abertura Automática</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setLocalConfig({ ...localConfig, autoOpenWhatsAppOnBooking: localConfig.autoOpenWhatsAppOnBooking === false ? true : false })}
                    className={`w-full h-11 px-3.5 rounded-xl border flex items-center justify-between transition-all ${
                      localConfig.autoOpenWhatsAppOnBooking !== false
                        ? 'bg-[#25D366]/10 border-[#25D366] text-[#86efac]'
                        : 'bg-[#0C0D0E] border-white/10 text-[#9CA3AF]'
                    }`}
                  >
                    <span className="text-[11px] sm:text-xs font-bold truncate">
                      {localConfig.autoOpenWhatsAppOnBooking !== false ? 'Abrir Automaticamente' : 'Apenas exibir botão'}
                    </span>
                    <span className={`w-8 h-4.5 rounded-full p-0.5 transition-colors relative flex items-center shrink-0 ${
                      localConfig.autoOpenWhatsAppOnBooking !== false ? 'bg-[#25D366]' : 'bg-[#374151]'
                    }`}>
                      <span className={`w-3.5 h-3.5 rounded-full bg-black transition-transform ${
                        localConfig.autoOpenWhatsAppOnBooking !== false ? 'translate-x-3.5' : 'translate-x-0'
                      }`} />
                    </span>
                  </button>
                  <p className="text-[10px] sm:text-[11px] text-[#9CA3AF]">
                    Ao ativar, a tela final de agendamento já abre o WhatsApp na conversa com você.
                  </p>
                </div>
              </div>

              {/* Real-time Status Callout */}
              <div className="p-3 rounded-xl bg-black/40 border border-[#25D366]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#25D366] animate-pulse"></span>
                  <span className="text-[#9CA3AF] text-[11px]">WhatsApp Ativo Atual:</span>
                  <strong className="text-[#86efac] font-mono text-xs sm:text-sm">
                    {localConfig.mainWhatsApp || localConfig.phone || '(21) 97425-6339'}
                  </strong>
                </div>
                <div className="text-[10px] sm:text-[11px] text-[#A7F3D0]/70">
                  <span>📱 Mensagem já formatada com nome, corte, data e hora</span>
                </div>
              </div>
            </div>

            {/* SPECIALTIES / CATEGORIES FILTER EDITOR - EDIT ALL 5 BUTTONS */}
            <div className="p-3.5 sm:p-5 rounded-xl sm:rounded-2xl bg-[#151719] border border-[#F59E0B]/40 shadow-xl space-y-3.5 sm:space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/[0.08] pb-3 sm:pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-[#F59E0B] shrink-0">
                      <Layers className="w-4 h-4" />
                    </span>
                    <h4 className="text-sm sm:text-base font-black text-[#F3F4F6]">
                      Edição de TODOS os 5 Botões de Filtros (Tela de Barbeiros)
                    </h4>
                  </div>
                  <p className="text-[11px] sm:text-xs text-[#9CA3AF] max-w-2xl leading-relaxed">
                    Você tem controle total sobre <strong>TODOS os 5 botões</strong> que aparecem na tela de barbeiros: 
                    <span className="text-white font-medium"> "Todos os Barbeiros"</span>, 
                    <span className="text-white font-medium"> "Navalha Tradicional"</span>, 
                    <span className="text-white font-medium"> "Degradê & Fade"</span>, 
                    <span className="text-white font-medium"> "Visagismo & Consultoria"</span> e 
                    <span className="text-white font-medium"> "Terapias & Grisalhos"</span>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0 pt-1 lg:pt-0">
                  <button
                    type="button"
                    onClick={handleResetSpecialties}
                    className="flex-1 sm:flex-none px-2.5 py-2 bg-[#0C0D0E] hover:bg-[#1f2327] text-[#9CA3AF] hover:text-white border border-white/10 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95"
                    title="Restaurar a lista padrão com os 5 botões originais"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Restaurar 5</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddSpecialty}
                    className="flex-1 sm:flex-none px-2.5 py-2 bg-[#0C0D0E] hover:bg-[#1f2327] text-[#F59E0B] hover:text-[#fbbf24] border border-[#F59E0B]/30 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Adicionar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveSpecialties}
                    className="w-full sm:w-auto px-4 py-2 bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-lg shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Salvar 5 Abas</span>
                  </button>
                </div>
              </div>

              {/* Live Preview of Buttons */}
              <div className="space-y-2 p-3.5 rounded-xl bg-[#0C0D0E] border border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B] flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Pré-visualização em tempo real (como o cliente vê no site):</span>
                  </span>
                  <span className="text-[10px] text-[#6B7280] font-mono">
                    {localSpecialties.length} botões ativos
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {localSpecialties.map((spec, i) => (
                    <span
                      key={spec.id}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                        i === 0
                          ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-sm'
                          : 'bg-[#151719] text-[#E5E7EB] border border-white/10'
                      }`}
                    >
                      {spec.label || '(Sem nome)'}
                    </span>
                  ))}
                </div>
              </div>

              {/* Editable Fields for ALL Specialty Filter Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
                {localSpecialties.map((spec, index) => (
                  <div
                    key={spec.id}
                    className="p-3.5 rounded-xl bg-[#0C0D0E] border border-white/10 hover:border-[#F59E0B]/40 transition-colors space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] text-[10px] font-mono font-black flex items-center justify-center">
                            {index + 1}
                          </span>
                          <span className="text-xs font-bold text-white">
                            Botão #{index + 1} de {localSpecialties.length}
                          </span>
                        </div>
                        {localSpecialties.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSpecialty(spec.id)}
                            className="p-1 rounded text-[#9CA3AF] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                            title={`Excluir botão "${spec.label}"`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                          Nome Exibido no Botão (Texto do Cliente) *
                        </label>
                        <input
                          type="text"
                          value={spec.label}
                          onChange={(e) => handleSpecialtyChange(spec.id, 'label', e.target.value)}
                          placeholder="Ex: Navalha Clássica, Fade..."
                          className="w-full h-9 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none focus:ring-1 focus:ring-[#F59E0B]"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                          Filtro nos Barbeiros (Palavra-chave)
                        </label>
                        <input
                          type="text"
                          value={spec.filterKeyword || ''}
                          onChange={(e) => handleSpecialtyChange(spec.id, 'filterKeyword', e.target.value)}
                          placeholder="Ex: navalha, fade, barba (ou vazio p/ todos)"
                          className="w-full h-8 px-2.5 bg-[#151719] border border-white/10 rounded-lg text-[#9CA3AF] text-[11px] font-mono focus:border-[#F59E0B] focus:outline-none"
                        />
                        <span className="text-[9px] text-[#6B7280] block mt-0.5">
                          {spec.id === 'todos' || !spec.filterKeyword 
                            ? 'Filtro desativado: mostra todos os barbeiros.' 
                            : `Filtra barbeiros que contêm "${spec.filterKeyword}".`}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {localBarbers.map((b) => {
                const isEditing = editingBarberId === b.id;
                return (
                  <div
                    key={b.id}
                    className={`p-4 rounded-xl border transition-all ${
                      isEditing ? 'bg-[#1A1D20] border-[#F59E0B]' : 'bg-[#151719] border-white/[0.08]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Nome Completo</label>
                            <input
                              type="text"
                              value={b.name}
                              onChange={(e) => handleBarberChange(b.id, 'name', e.target.value)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Apelido / Nome Curto</label>
                            <input
                              type="text"
                              value={b.nickname}
                              onChange={(e) => handleBarberChange(b.id, 'nickname', e.target.value)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F59E0B] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Cargo / Subtítulo Profissional</label>
                            <input
                              type="text"
                              value={b.title || ''}
                              onChange={(e) => handleBarberChange(b.id, 'title', e.target.value)}
                              placeholder="Ex: Mestre Barbeiro & Visagismo"
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Corte / Serviço Assinatura</label>
                            <input
                              type="text"
                              value={b.signatureService || ''}
                              onChange={(e) => handleBarberChange(b.id, 'signatureService', e.target.value)}
                              placeholder="Ex: Corte Degradê Navalhado + Barba"
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                            Legenda / Apresentação do Barbeiro (Exibida aos Clientes)
                          </label>
                          <textarea
                            rows={3}
                            value={b.bio || ''}
                            onChange={(e) => handleBarberChange(b.id, 'bio', e.target.value)}
                            placeholder="Escreva a legenda que aparece abaixo da foto deste barbeiro no site..."
                            className="w-full p-3 bg-[#0C0D0E] border border-[#F59E0B]/40 rounded-lg text-[#F3F4F6] text-base sm:text-xs leading-relaxed focus:border-[#F59E0B] focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div className="sm:col-span-2">
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              Especialidades (separadas por vírgula)
                            </label>
                            <input
                              type="text"
                              value={
                                barberSpecialtiesDraft[b.id] !== undefined
                                  ? barberSpecialtiesDraft[b.id]
                                  : (b.specialties || []).join(', ')
                              }
                              onChange={(e) =>
                                setBarberSpecialtiesDraft((prev) => ({
                                  ...prev,
                                  [b.id]: e.target.value
                                }))
                              }
                              placeholder="Ex: Degradê & Fade, Navalha Tradicional, Barba Terapia"
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Anos de Experiência</label>
                            <input
                              type="number"
                              min="0"
                              max="60"
                              value={b.experienceYears ?? 0}
                              onChange={(e) => handleBarberChange(b.id, 'experienceYears', Number(e.target.value) || 0)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Comissão (%)</label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={b.commissionRate ?? 50}
                              onChange={(e) => handleBarberChange(b.id, 'commissionRate', Number(e.target.value) || 0)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Photo edit with Fit & Frame Controls */}
                        <div className="p-3.5 rounded-xl bg-[#0C0D0E] border border-white/10 space-y-3">
                          <label className="text-[10px] font-bold uppercase text-[#F59E0B] block">Foto de Perfil do Barbeiro</label>
                          <div className="flex flex-col sm:flex-row items-center gap-3">
                            <div className="w-16 h-16 rounded-full bg-black overflow-hidden border-2 border-[#F59E0B]/40 shrink-0 relative">
                              {b.imageFit === 'contain' && (
                                <img src={b.photoUrl} alt="" className="absolute inset-0 w-full h-full object-cover scale-125 blur-md opacity-30" />
                              )}
                              <img
                                src={b.photoUrl}
                                alt={b.name}
                                className={`relative z-10 w-full h-full ${
                                  b.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                                } ${
                                  b.imagePosition === 'top' ? 'object-top' : b.imagePosition === 'bottom' ? 'object-bottom' : 'object-center'
                                }`}
                              />
                            </div>
                            <div className="flex-1 w-full space-y-1.5">
                              <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#1D2125] hover:bg-[#25282c] border border-white/10 text-[11px] font-bold text-[#F3F4F6] inline-flex items-center gap-1.5 active:scale-95">
                                <Upload className="w-3.5 h-3.5 text-[#F59E0B]" />
                                <span>Carregar Foto do Aparelho</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) =>
                                    handleImageFileUpload(e, (dataUrl) => {
                                      const updated = localBarbers.map((barberItem) =>
                                        barberItem.id === b.id ? { ...barberItem, photoUrl: dataUrl } : barberItem
                                      );
                                      setLocalBarbers(updated);
                                      onUpdateBarbers(updated);
                                      notify('Foto do barbeiro salva na nuvem!');
                                    })
                                  }
                                />
                              </label>
                              <input
                                type="text"
                                value={b.photoUrl}
                                onChange={(e) => handleBarberChange(b.id, 'photoUrl', e.target.value)}
                                className="w-full h-9 sm:h-8 px-2.5 bg-[#151719] border border-white/10 rounded text-[#F3F4F6] text-base sm:text-[11px] font-mono focus:border-[#F59E0B] focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Image Fit & Position Controls */}
                          <ImageFitControl
                            label="Ajustar Encaixe da Foto do Barbeiro (Evitar Cortes)"
                            imageUrl={b.photoUrl}
                            fit={b.imageFit || 'cover'}
                            position={b.imagePosition || 'top'}
                            isCircle={true}
                            onChangeFit={(newFit) => handleBarberChange(b.id, 'imageFit', newFit)}
                            onChangePosition={(newPos) => handleBarberChange(b.id, 'imagePosition', newPos)}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#25D366] block mb-1">
                              WhatsApp Cadastrado (Para Receber Notificações) *
                            </label>
                            <input
                              type="text"
                              value={b.phone || ''}
                              onChange={(e) => handleBarberChange(b.id, 'phone', e.target.value)}
                              placeholder="(21) 97425-6339"
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-[#25D366]/40 rounded-lg text-[#86efac] text-base sm:text-xs font-mono font-bold focus:border-[#25D366] focus:outline-none"
                            />
                            <span className="text-[9px] text-[#9CA3AF] mt-0.5 block">
                              Número oficial onde chegam as chamadas de novos agendamentos.
                            </span>
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#FBBF24] block mb-1">
                              E-mail Google do Barbeiro (P/ Celular)
                            </label>
                            <input
                              type="email"
                              value={b.email || ''}
                              onChange={(e) => handleBarberChange(b.id, 'email', e.target.value)}
                              placeholder="barbeiro@gmail.com"
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-[#F59E0B]/30 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                            />
                            <span className="text-[9px] text-[#9CA3AF] mt-0.5 block">
                              Libera acesso ao painel e fotos no celular do barbeiro via Google.
                            </span>
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                              PIN de Acesso do Barbeiro
                            </label>
                            <input
                              type="text"
                              value={b.pin || '1234'}
                              onChange={(e) => handleBarberChange(b.id, 'pin', e.target.value)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Instagram</label>
                            <input
                              type="text"
                              value={b.instagram}
                              onChange={(e) => handleBarberChange(b.id, 'instagram', e.target.value)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Próximo Horário</label>
                            <input
                              type="text"
                              value={b.availableNext}
                              onChange={(e) => handleBarberChange(b.id, 'availableNext', e.target.value)}
                              className="w-full h-10 sm:h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="pt-2 flex items-center justify-between border-t border-white/[0.05]">
                          <button
                            type="button"
                            onClick={() => setBarberToDelete(b)}
                            className="px-3 py-1.5 text-xs text-red-400 hover:text-red-300 flex items-center gap-1.5 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Excluir Barbeiro</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingBarberId(null)}
                              className="px-3 py-1.5 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveBarbers}
                              className="px-4 py-1.5 bg-[#F59E0B] text-[#0C0D0E] font-bold text-xs uppercase rounded-lg flex items-center gap-1 shadow-md"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Salvar Barbeiro</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 text-xs">
                        <div className="flex items-start md:items-center gap-3">
                          <div className="w-14 h-14 md:w-12 md:h-12 rounded-full overflow-hidden bg-black border-2 border-[#F59E0B]/40 shadow-sm shrink-0 relative">
                            {b.imageFit === 'contain' && (
                              <img
                                src={b.photoUrl}
                                alt=""
                                aria-hidden="true"
                                className="absolute inset-0 w-full h-full object-cover blur-sm opacity-25 scale-125"
                              />
                            )}
                            <img
                              src={b.photoUrl}
                              alt={b.name}
                              className={`relative z-10 w-full h-full ${
                                b.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                              } ${
                                b.imagePosition === 'top' ? 'object-top' : b.imagePosition === 'bottom' ? 'object-bottom' : 'object-center'
                              }`}
                            />
                          </div>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="text-sm font-bold text-[#F3F4F6]">{b.name}</strong>
                              <span className="text-xs text-[#F59E0B] font-semibold">"{b.nickname}"</span>
                            </div>
                            <span className="text-[11px] text-[#9CA3AF] block">{b.title}</span>
                            {b.bio && (
                              <p className="text-[11px] text-[#D1D5DB]/90 italic line-clamp-2 max-w-2xl">
                                "{b.bio}"
                              </p>
                            )}
                            <span className="text-[10px] text-[#25D366] font-mono font-bold flex items-center gap-1.5 bg-[#25D366]/10 px-2 py-0.5 rounded border border-[#25D366]/20 w-fit">
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>WhatsApp: {b.phone || '(21) 97425-6339'}</span>
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:flex items-center gap-2 w-full md:w-auto pt-2 md:pt-0 border-t md:border-t-0 border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => {
                              setBarberSpecialtiesDraft((prev) => ({
                                ...prev,
                                [b.id]: (b.specialties || []).join(', ')
                              }));
                              setEditingBarberId(b.id);
                            }}
                            className="h-10 md:h-8 px-3.5 rounded-xl md:rounded-lg bg-[#0C0D0E] hover:bg-[#1D2125] border border-white/10 text-xs font-bold text-[#F3F4F6] flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#F59E0B]" />
                            <span>Editar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setBarberToDelete(b)}
                            className="h-10 md:h-8 px-3 rounded-xl md:rounded-lg bg-red-950/40 hover:bg-red-900/60 border border-red-500/30 text-xs font-bold text-red-400 hover:text-red-300 flex items-center justify-center gap-1 transition-colors active:scale-95"
                            title="Excluir este barbeiro da equipe"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Excluir</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Modal de Confirmação de Exclusão de Barbeiro */}
            {barberToDelete && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
                <div className="relative w-full max-w-md rounded-2xl bg-[#151719] border border-red-500/50 p-6 shadow-2xl space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-red-950/80 border border-red-500/40 flex items-center justify-center text-red-400">
                      <Trash2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#F3F4F6]">Excluir Barbeiro da Equipe</h3>
                      <span className="text-xs text-[#9CA3AF]">Ação de exclusão pelo administrador</span>
                    </div>
                  </div>

                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Tem certeza de que deseja excluir o barbeiro <strong className="text-[#F3F4F6]">{barberToDelete.name}</strong> ({barberToDelete.nickname})? Ele deixará de constar na lista pública de agendamentos e na equipe da barbearia.
                  </p>

                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setBarberToDelete(null)}
                      className="px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBarber(barberToDelete.id, barberToDelete.name)}
                      className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-wider rounded-lg flex items-center gap-1.5 shadow-md shadow-red-950"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Confirmar Exclusão</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 8: DADOS DA BARBEARIA (CONFIGURAÇÕES)                                 */}
        {/* ========================================================================= */}
        {activeTab === 'atelier' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateAtelierConfig(localConfig);
              notify('Dados da barbearia salvos!');
            }}
            className="space-y-4 text-xs"
          >
            <div className="bg-[#151719] p-4 rounded-2xl border border-white/[0.08] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#F3F4F6]">Informações Cadastrais do Atelier</h3>
                <p className="text-xs text-[#9CA3AF]">Nome do estabelecimento, contato e horários de atendimento.</p>
              </div>
              <button
                type="submit"
                className="h-9 px-5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Salvar Dados</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Nome da Barbearia *</label>
                <input
                  type="text"
                  required
                  value={localConfig.name}
                  onChange={(e) => setLocalConfig({ ...localConfig, name: e.target.value })}
                  className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#A7F3D0] block mb-1">Telefone / WhatsApp Principal de Agendamentos *</label>
                <input
                  type="text"
                  required
                  value={localConfig.mainWhatsApp || localConfig.phone}
                  onChange={(e) => setLocalConfig({ ...localConfig, phone: e.target.value, mainWhatsApp: e.target.value })}
                  className="w-full h-10 px-3 bg-[#151719] border border-[#25D366]/40 rounded-lg text-[#86efac] text-xs font-mono font-bold focus:border-[#25D366] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Endereço / Local</label>
                <input
                  type="text"
                  value={localConfig.address}
                  onChange={(e) => setLocalConfig({ ...localConfig, address: e.target.value })}
                  className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Cidade / Estado</label>
                <input
                  type="text"
                  value={localConfig.city}
                  onChange={(e) => setLocalConfig({ ...localConfig, city: e.target.value })}
                  className="w-full h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">Instagram Oficial</label>
                <input
                  type="text"
                  placeholder="@imperador.corte11"
                  value={localConfig.instagram || ''}
                  onChange={(e) => setLocalConfig({ ...localConfig, instagram: e.target.value })}
                  className="w-full h-10 px-3 bg-[#151719] border border-[#F59E0B]/30 rounded-lg text-[#FBBF24] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Horário Terça - Sexta</label>
                <input
                  type="text"
                  value={localConfig.hoursWeek}
                  onChange={(e) => setLocalConfig({ ...localConfig, hoursWeek: e.target.value })}
                  className="w-full h-9 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Horário Sábados</label>
                <input
                  type="text"
                  value={localConfig.hoursSaturday}
                  onChange={(e) => setLocalConfig({ ...localConfig, hoursSaturday: e.target.value })}
                  className="w-full h-9 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">Horário Domingos</label>
                <input
                  type="text"
                  value={localConfig.hoursSunday}
                  onChange={(e) => setLocalConfig({ ...localConfig, hoursSunday: e.target.value })}
                  className="w-full h-9 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                />
              </div>
            </div>
          </form>
        )}

        {/* ========================================================================= */}
        {/* TAB: PIX & PAGAMENTOS                                                      */}
        {/* ========================================================================= */}
        {activeTab === 'pix' && (
          <div className="space-y-5">
            {/* Header Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#151719] via-[#221c13] to-[#151719] border border-[#F59E0B]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
              <div>
                <h3 className="text-base sm:text-lg font-black text-[#F3F4F6] flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-[#F59E0B]" />
                  <span>Configuração Oficial do Pix (Foto JPG do Banco & Chave)</span>
                </h3>
                <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl leading-relaxed">
                  Defina sua Chave Pix ou envie a foto JPG/PNG oficial do QR Code do seu banco (Nubank, Itaú, Inter, Bradesco, etc.) para os clientes pagarem o sinal ou valor total diretamente na sua conta.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSavePixConfig}
                className="px-5 py-2.5 bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-xl shadow-[0_0_15px_rgba(245,158,11,0.3)] flex items-center gap-2 self-start sm:self-auto shrink-0 active:scale-95 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>Salvar Configuração Pix</span>
              </button>
            </div>

            {/* SECTION: BOOKING PAYMENT REQUIREMENT POLICY */}
            <div className="p-5 rounded-2xl bg-[#151719] border border-[#F59E0B]/35 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                <div>
                  <h4 className="text-sm sm:text-base font-black text-[#F3F4F6] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#F59E0B]" />
                    <span>Regra de Pagamento para Marcar Horário</span>
                  </h4>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    Escolha se o cliente pode agendar livremente para pagar na barbearia ou se só consegue confirmar o horário mediante pagamento antecipado via Pix.
                  </p>
                </div>
                <span className="text-[10px] font-mono text-[#86efac] bg-[#142318] border border-[#25D366]/30 px-2.5 py-1 rounded-full shrink-0 self-start sm:self-auto">
                  Aplicação Imediata no Site
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Mode 1: Free / Optional */}
                <button
                  type="button"
                  onClick={() => handleToggleBookingPaymentPolicy('free_or_optional')}
                  className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 ${
                    (localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'free_or_optional'
                      ? 'bg-[#142318] border-[#25D366] ring-1 ring-[#25D366]/40 shadow-lg'
                      : 'bg-[#0C0D0E] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-black uppercase tracking-wider text-[#86efac] flex items-center gap-1.5">
                      <Unlock className="w-4 h-4" />
                      Liberar Sem Pagar Antes
                    </span>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      (localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'free_or_optional'
                        ? 'bg-[#25D366] text-[#052e16]'
                        : 'bg-white/5 text-[#9CA3AF]'
                    }`}>
                      {(localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'free_or_optional' ? 'Ativo Agora' : 'Selecionar'}
                    </span>
                  </div>
                  <p className="text-xs text-[#d1fae5]/90 leading-relaxed">
                    O cliente marca o horário normalmente e escolhe se quer pagar presencialmente após o corte ou adiantar pelo Pix.
                  </p>
                </button>

                {/* Mode 2: Require Payment */}
                <button
                  type="button"
                  onClick={() => handleToggleBookingPaymentPolicy('require_payment')}
                  className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 ${
                    (localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'require_payment'
                      ? 'bg-[#221A10] border-[#F59E0B] ring-1 ring-[#F59E0B]/40 shadow-lg'
                      : 'bg-[#0C0D0E] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-black uppercase tracking-wider text-[#FBBF24] flex items-center gap-1.5">
                      <Lock className="w-4 h-4" />
                      Só Marcar Mediante Pagamento
                    </span>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      (localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'require_payment'
                        ? 'bg-[#F59E0B] text-[#0C0D0E]'
                        : 'bg-white/5 text-[#9CA3AF]'
                    }`}>
                      {(localPixConfig.bookingPaymentPolicy || 'free_or_optional') === 'require_payment' ? 'Ativo Agora' : 'Selecionar'}
                    </span>
                  </div>
                  <p className="text-xs text-[#FDE68A]/90 leading-relaxed">
                    Bloqueia o pagamento na recepção e exige confirmação do Pix ({localPixConfig.depositPercentage}% do valor) para liberar o botão de confirmar horário.
                  </p>
                </button>
              </div>

              <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                <span>
                  Assinantes VIP ativos (Bronze, Prata ou Ouro) com corte incluso na cota semanal continuam liberados automaticamente sem cobrança extra.
                </span>
              </p>
            </div>

            {/* SECTION: SPECIAL BOOKING FEE (COBRADA À PARTE PARA MARCAR A VEZ) */}
            <div className="p-5 rounded-2xl bg-[#151719] border border-[#F59E0B]/40 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/35 flex items-center justify-center text-[#F59E0B] shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-black text-[#F3F4F6] flex flex-wrap items-center gap-2">
                      <span>Taxa p/ Marcar a Vez (Cobrada À Parte do Serviço)</span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                          localPixConfig.specialFeeEnabled
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            : 'bg-white/5 text-[#9CA3AF] border-white/10'
                        }`}
                      >
                        {localPixConfig.specialFeeEnabled ? 'Ativa no Site' : 'Desativada'}
                      </span>
                    </h4>
                    <p className="text-xs text-[#9CA3AF] mt-0.5 leading-relaxed">
                      Cobrada <strong className="text-white">à parte</strong> apenas para marcar a vez e garantir a vaga —{' '}
                      <strong className="text-white">NÃO paga nem desconta</strong> o valor do corte/serviço. Edite livremente para o valor que desejar (R$ 10, R$ 15, R$ 20, R$ 30, etc.).
                    </p>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer bg-[#0C0D0E] px-3.5 py-2 rounded-xl border border-white/10 shrink-0 self-start sm:self-auto">
                  <input
                    type="checkbox"
                    checked={Boolean(localPixConfig.specialFeeEnabled)}
                    onChange={(e) =>
                      setLocalPixConfig({
                        ...localPixConfig,
                        specialFeeEnabled: e.target.checked
                      })
                    }
                    className="w-4 h-4 rounded accent-[#F59E0B]"
                  />
                  <span className="text-xs font-black text-[#F3F4F6]">Ativar Taxa de Reserva</span>
                </label>
              </div>

              {/* Quick Value Shortcuts + Mode Selector */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#0C0D0E] p-3 rounded-xl border border-white/[0.06]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-[#9CA3AF] mr-1">Valores rápidos:</span>
                  {[10, 15, 20, 25, 30, 50].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setSpecialFeeAmountDraft(String(preset));
                        setLocalPixConfig((prev) => ({ ...prev, specialFeeAmount: preset }));
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-all ${
                        Number(localPixConfig.specialFeeAmount) === preset
                          ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#F59E0B]'
                          : 'bg-[#151719] text-[#F3F4F6] border-white/10 hover:border-[#F59E0B]/50'
                      }`}
                    >
                      R$ {preset}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setLocalPixConfig((prev) => ({
                        ...prev,
                        specialFeeStartDate: '',
                        specialFeeEndDate: ''
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg font-bold border transition-all ${
                      !localPixConfig.specialFeeStartDate && !localPixConfig.specialFeeEndDate
                        ? 'bg-[#F59E0B]/20 text-[#FBBF24] border-[#F59E0B]'
                        : 'bg-[#151719] text-[#9CA3AF] border-white/10 hover:text-white'
                    }`}
                  >
                    Cobrar em Todas as Datas
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLocalPixConfig((prev) => ({
                        ...prev,
                        specialFeeStartDate: prev.specialFeeStartDate || '2026-12-20',
                        specialFeeEndDate: prev.specialFeeEndDate || '2026-12-30'
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg font-bold border transition-all ${
                      Boolean(localPixConfig.specialFeeStartDate || localPixConfig.specialFeeEndDate)
                        ? 'bg-[#F59E0B]/20 text-[#FBBF24] border-[#F59E0B]'
                        : 'bg-[#151719] text-[#9CA3AF] border-white/10 hover:text-white'
                    }`}
                  >
                    Por Período Específico
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Data Início (opcional)
                  </label>
                  <input
                    type="date"
                    value={localPixConfig.specialFeeStartDate || ''}
                    onChange={(e) =>
                      setLocalPixConfig({
                        ...localPixConfig,
                        specialFeeStartDate: e.target.value
                      })
                    }
                    className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono font-bold focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Data Fim (opcional)
                  </label>
                  <input
                    type="date"
                    value={localPixConfig.specialFeeEndDate || ''}
                    onChange={(e) =>
                      setLocalPixConfig({
                        ...localPixConfig,
                        specialFeeEndDate: e.target.value
                      })
                    }
                    className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono font-bold focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                    Valor da Taxa p/ Marcar a Vez (R$) *
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={specialFeeAmountDraft}
                    onChange={(e) => handleSpecialFeeDraftChange(e.target.value)}
                    placeholder="Ex: 20 ou 15,00"
                    className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-[#F59E0B]/50 rounded-lg text-[#FBBF24] text-base sm:text-xs font-mono font-black focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Nome / Descrição da Taxa
                  </label>
                  <input
                    type="text"
                    value={localPixConfig.specialFeeLabel || ''}
                    onChange={(e) =>
                      setLocalPixConfig({
                        ...localPixConfig,
                        specialFeeLabel: e.target.value
                      })
                    }
                    placeholder="Ex: Taxa p/ Marcar a Vez (À Parte do Serviço)"
                    className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="space-y-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer text-[#F3F4F6]">
                    <input
                      type="checkbox"
                      checked={localPixConfig.specialFeeRequireUpfrontPix ?? true}
                      onChange={(e) =>
                        setLocalPixConfig({
                          ...localPixConfig,
                          specialFeeRequireUpfrontPix: e.target.checked
                        })
                      }
                      className="w-4 h-4 rounded accent-[#F59E0B]"
                    />
                    <span>Exigir pagamento antecipado desta taxa via Pix para liberar a vaga</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-[#9CA3AF]">
                    <input
                      type="checkbox"
                      checked={Boolean(localPixConfig.specialFeeExemptVip)}
                      onChange={(e) =>
                        setLocalPixConfig({
                          ...localPixConfig,
                          specialFeeExemptVip: e.target.checked
                        })
                      }
                      className="w-4 h-4 rounded accent-[#F59E0B]"
                    />
                    <span>Isentar assinantes do Clube VIP desta taxa</span>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleQuickSaveSpecialFee}
                  className="h-10 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md shrink-0 active:scale-95 transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>Salvar Valor e Regras</span>
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#0C0D0E] border border-[#F59E0B]/25 text-[11px] text-[#d8c3ad] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>
                  Simulação para o cliente: Corte de <strong className="text-white">R$ 35,00</strong> + Taxa p/ marcar a vez (à parte){' '}
                  <strong className="text-[#FBBF24]">{formatCurrencyBRL(localPixConfig.specialFeeAmount || 0)}</strong> ={' '}
                  <strong className="text-white">{formatCurrencyBRL(35 + (localPixConfig.specialFeeAmount || 0))}</strong>{' '}
                  (a taxa NÃO desconta do corte: cliente paga {formatCurrencyBRL(localPixConfig.specialFeeAmount || 0)} só para marcar a vez e R$ 35,00 pelo corte, ou tudo junto no Pix).
                </span>
              </div>
            </div>

            {/* SECTION: UPLOAD YOUR OWN REAL QR CODE PHOTO (JPG / PNG) */}
            <div className="p-5 rounded-2xl bg-[#151719] border border-[#F59E0B]/30 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B]">
                    <Camera className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-[#F3F4F6] flex items-center gap-2">
                      <span>Enviar sua Foto / Imagem do QR Code Oficial do Banco (JPG ou PNG)</span>
                      {localPixConfig.customQrImageUrl && (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded-full font-bold">
                          Foto Ativa
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-[#9CA3AF]">
                      Coloque a imagem do QR Code exportada do seu aplicativo bancário ou cole o código Copia e Cola.
                    </p>
                  </div>
                </div>

                {localPixConfig.customQrImageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalPixConfig((prev) => ({
                        ...prev,
                        customQrImageUrl: '',
                        useCustomImage: false
                      }));
                      notify('Foto personalizada removida. O sistema agora usará o gerador padrão.');
                    }}
                    className="text-xs text-red-400 hover:text-red-300 font-bold flex items-center gap-1 self-start sm:self-auto px-2.5 py-1 rounded-md bg-red-500/10 border border-red-500/20 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover Foto</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-8 space-y-3 text-xs">
                  {/* File Upload Button + Hidden Input */}
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="file"
                      ref={qrFileInputRef}
                      accept="image/jpeg,image/png,image/webp,image/jpg"
                      onChange={handleQrImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => qrFileInputRef.current?.click()}
                      className="px-4 py-2.5 bg-[#1F2429] hover:bg-[#2A3138] text-white border border-[#F59E0B]/40 hover:border-[#F59E0B] rounded-xl font-bold flex items-center gap-2 active:scale-95 transition-all shadow-md"
                    >
                      <Upload className="w-4 h-4 text-[#F59E0B]" />
                      <span>{localPixConfig.customQrImageUrl ? 'Trocar Foto do QR Code (JPG/PNG)' : 'Carregar Foto do QR Code (JPG ou PNG)'}</span>
                    </button>

                    <label className="flex items-center gap-2 cursor-pointer text-xs text-[#E5E7EB]">
                      <input
                        type="checkbox"
                        checked={localPixConfig.useCustomImage || false}
                        onChange={(e) =>
                          setLocalPixConfig({
                            ...localPixConfig,
                            useCustomImage: e.target.checked
                          })
                        }
                        disabled={!localPixConfig.customQrImageUrl}
                        className="w-4 h-4 rounded border-white/20 accent-[#F59E0B]"
                      />
                      <span className={!localPixConfig.customQrImageUrl ? 'text-[#6B7280]' : 'font-bold'}>
                        Exibir minha foto no checkout
                      </span>
                    </label>
                  </div>

                  {/* Or Image URL fallback */}
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                      Ou cole o link direto da foto do QR Code (URL):
                    </label>
                    <input
                      type="url"
                      value={localPixConfig.customQrImageUrl || ''}
                      onChange={(e) =>
                        setLocalPixConfig({
                          ...localPixConfig,
                          customQrImageUrl: e.target.value,
                          useCustomImage: !!e.target.value
                        })
                      }
                      placeholder="https://sua-foto-pix.com/qrcode.jpg"
                      className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>

                  {/* Official Copia e Cola Code from Bank App */}
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B] block mb-1">
                      Código Pix Copia e Cola Oficial do App do seu Banco (Opcional):
                    </label>
                    <textarea
                      rows={2}
                      value={localPixConfig.customPayload || ''}
                      onChange={(e) =>
                        setLocalPixConfig({
                          ...localPixConfig,
                          customPayload: e.target.value
                        })
                      }
                      placeholder="Cole aqui o código Copia e Cola gerado no Nubank, Inter, Itaú, etc. (começa com 000201...)"
                      className="w-full p-2.5 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#9CA3AF] text-[11px] font-mono focus:border-[#F59E0B] focus:outline-none"
                    />
                    <span className="text-[10px] text-[#9CA3AF] block mt-0.5">
                      Quando preenchido, os clientes copiarão exatamente este código oficial do seu banco.
                    </span>
                  </div>
                </div>

                {/* Thumbnail Preview of Uploaded Photo */}
                <div className="md:col-span-4 flex flex-col items-center justify-center p-3 rounded-xl bg-[#0C0D0E] border border-white/10 text-center">
                  <span className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-2">
                    Foto Carregada:
                  </span>
                  {localPixConfig.customQrImageUrl ? (
                    <div className="relative p-1.5 rounded-lg bg-white border-2 border-emerald-500 shadow-md">
                      <img
                        src={localPixConfig.customQrImageUrl}
                        alt="QR Code Oficial"
                        className="w-32 h-32 object-contain rounded"
                      />
                      <span className="absolute -top-2 -right-2 bg-emerald-500 text-white p-1 rounded-full shadow">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    </div>
                  ) : (
                    <div className="w-32 h-32 rounded-lg border border-dashed border-white/20 flex flex-col items-center justify-center text-[#6B7280] text-[11px] p-2">
                      <Camera className="w-6 h-6 mb-1 opacity-50" />
                      <span>Nenhuma foto enviada ainda</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Form Settings */}
              <div className="lg:col-span-7 bg-[#151719] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xl">
                <h4 className="text-sm font-black text-[#F3F4F6] uppercase tracking-wider flex items-center gap-2 border-b border-white/[0.08] pb-3">
                  <Settings className="w-4 h-4 text-[#F59E0B]" />
                  <span>Dados Bancários & Chave Pix</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                      Tipo de Chave Pix *
                    </label>
                    <select
                      value={localPixConfig.keyType}
                      onChange={(e) =>
                        setLocalPixConfig({
                          ...localPixConfig,
                          keyType: e.target.value as any
                        })
                      }
                      className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                    >
                      <option value="phone">Telefone / Celular (WhatsApp)</option>
                      <option value="cnpj">CNPJ da Empresa</option>
                      <option value="cpf">CPF do Titular</option>
                      <option value="email">E-mail Cadastrado</option>
                      <option value="random">Chave Aleatória (EVP)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                      Chave Pix Cadastrada *
                    </label>
                    <input
                      type="text"
                      value={localPixConfig.key}
                      onChange={(e) =>
                        setLocalPixConfig({
                          ...localPixConfig,
                          key: e.target.value
                        })
                      }
                      placeholder="Ex: 21974256339 ou pix@barbearia.com"
                      className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-[#F59E0B]/50 rounded-lg text-[#FBBF24] font-mono text-base sm:text-xs font-black focus:border-[#F59E0B] focus:outline-none"
                    />
                    <span className="text-[9px] text-[#9CA3AF] block mt-1">
                      {localPixConfig.keyType === 'phone'
                        ? 'O sistema aplica o padrão BACEN internacional (+55) automaticamente ao gerar o código.'
                        : 'Digite a chave exatamente como registrada no seu banco.'}
                    </span>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                      Nome do Titular / Beneficiário *
                    </label>
                    <input
                      type="text"
                      value={localPixConfig.merchantName}
                      onChange={(e) =>
                        setLocalPixConfig({
                          ...localPixConfig,
                          merchantName: e.target.value
                        })
                      }
                      placeholder="JACKSON DO CARMO CAETANO"
                      className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-bold uppercase focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                      Cidade do Titular *
                    </label>
                    <input
                      type="text"
                      value={localPixConfig.merchantCity}
                      onChange={(e) =>
                        setLocalPixConfig({
                          ...localPixConfig,
                          merchantCity: e.target.value
                        })
                      }
                      placeholder="RIO DE JANEIRO"
                      className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-bold uppercase focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                      Percentual Padrão do Sinal (%) *
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="100"
                      step="5"
                      value={localPixConfig.depositPercentage}
                      onChange={(e) =>
                        setLocalPixConfig({
                          ...localPixConfig,
                          depositPercentage: parseInt(e.target.value) || 100
                        })
                      }
                      className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-[#F59E0B]/40 rounded-lg text-[#FBBF24] text-base sm:text-xs font-mono font-black focus:border-[#F59E0B] focus:outline-none"
                    />
                    <span className="text-[10px] text-[#9CA3AF] mt-1 block">
                      100% = valor total antecipado; 50% = metade no agendamento e restante no local.
                    </span>
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-[#F3F4F6]">
                      <input
                        type="checkbox"
                        checked={localPixConfig.requireDeposit}
                        onChange={(e) =>
                          setLocalPixConfig({
                            ...localPixConfig,
                            requireDeposit: e.target.checked
                          })
                        }
                        className="w-4 h-4 rounded border-white/20 accent-[#F59E0B]"
                      />
                      <span>Exibir QR Code Pix em destaque no checkout</span>
                    </label>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-end">
                  <button
                    type="button"
                    onClick={handleSavePixConfig}
                    className="h-10 px-5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Salvar Alterações do Pix</span>
                  </button>
                </div>
              </div>

              {/* Live QR Code Simulator Preview */}
              <div className="lg:col-span-5 bg-[#151719] border border-white/[0.08] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xl flex flex-col items-center text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B] bg-[#F59E0B]/10 px-3 py-1 rounded-full border border-[#F59E0B]/30">
                  {localPixConfig.useCustomImage && localPixConfig.customQrImageUrl
                    ? 'Foto do QR Code do Banco (Ativa)'
                    : 'Prévia do QR Code Gerado'}
                </span>

                <div className="p-3 bg-white rounded-2xl border-4 border-[#F59E0B] shadow-2xl">
                  {adminQrPreview ? (
                    <img
                      src={adminQrPreview}
                      alt="QR Code Pix"
                      className="w-48 h-48 object-contain rounded-lg"
                    />
                  ) : (
                    <div className="w-48 h-48 flex items-center justify-center text-xs text-neutral-500 font-mono">
                      Gerando QR Code...
                    </div>
                  )}
                </div>

                <div className="w-full space-y-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#0C0D0E] border border-white/10 text-left">
                    <span className="text-[10px] text-[#9CA3AF] uppercase block font-bold">Titular da Chave</span>
                    <strong className="text-[#F3F4F6] block uppercase">{localPixConfig.merchantName}</strong>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-[11px] text-[#FBBF24] font-mono">Chave: {localPixConfig.key}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(localPixConfig.key);
                          setCopiedAdminKey(true);
                          setTimeout(() => setCopiedAdminKey(false), 2000);
                        }}
                        className="text-[10px] text-[#9CA3AF] hover:text-white px-2 py-0.5 rounded bg-white/5 border border-white/10"
                      >
                        {copiedAdminKey ? 'Chave copiada!' : 'Copiar Chave'}
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      readOnly
                      value={adminPixPayload}
                      className="w-full h-9 pl-2.5 pr-20 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#9CA3AF] text-[10px] font-mono truncate"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(adminPixPayload);
                        setCopiedAdminPix(true);
                        setTimeout(() => setCopiedAdminPix(false), 2500);
                      }}
                      className="absolute right-1 top-1 bottom-1 px-2.5 bg-[#F59E0B] text-[#0C0D0E] text-[10px] font-bold rounded flex items-center gap-1 active:scale-95 transition-all"
                    >
                      {copiedAdminPix ? <Check className="w-3 h-3 stroke-[3]" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedAdminPix ? 'Copiado!' : 'Copiar'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                  {localPixConfig.useCustomImage && localPixConfig.customQrImageUrl
                    ? 'Esta é a sua foto oficial do banco que os clientes verão ao confirmar o agendamento.'
                    : 'Código gerado conforme as normas oficiais do Banco Central do Brasil.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ADMIN FIXED MOBILE BOTTOM NAVIGATION BAR (MIRRORS CLIENT NAVIGATION AT BOTTOM) */}
      <nav
        aria-label="Navegação Rápida ADM Mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 w-full max-w-full z-40 bg-[#0C0D0E]/95 backdrop-blur-xl border-t border-[#F59E0B]/25 px-1.5 py-1.5 shadow-[0_-10px_28px_rgba(0,0,0,0.8)]"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          {[
            {
              id: 'agendamentos',
              label: 'Agenda',
              icon: Calendar,
              badge: pendingApprovalCount > 0 ? pendingApprovalCount : appointments.length,
              isRedBadge: pendingApprovalCount > 0,
            },
            { id: 'servicos', label: 'Serviços', icon: Scissors },
            { id: 'galeria', label: 'Fotos', icon: Camera },
            { id: 'barbeiros', label: 'Barbeiros', icon: Users },
            { id: 'pix', label: 'Pix', icon: QrCode },
            { id: 'clientes', label: 'Clientes', icon: UserCheck, badge: blockedClients.length > 0 ? blockedClients.length : undefined, isRedBadge: blockedClients.length > 0 },
            { id: 'vip', label: 'VIP', icon: Crown },
            { id: 'horarios', label: 'Horários', icon: Clock },
            { id: 'metricas', label: 'Métricas', icon: BarChart3 },
            { id: 'cursos', label: 'Cursos', icon: GraduationCap },
            { id: 'temas', label: 'Temas', icon: Sparkles },
            { id: 'atelier', label: 'Dados', icon: Settings }
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  bottomNavItemRefs.current[item.id] = el;
                }}
                type="button"
                onClick={() => selectAdminTab(item.id)}
                className={`relative min-w-[62px] py-1 px-1 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all select-none active:scale-95 shrink-0 ${
                  isActive
                    ? 'text-[#F59E0B]'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`absolute top-0.5 right-2 text-[8px] font-black px-1 rounded-full leading-tight ${
                      item.isRedBadge
                        ? 'bg-red-500 text-white'
                        : isActive
                        ? 'bg-[#F59E0B] text-[#0C0D0E]'
                        : 'bg-white/15 text-[#F3F4F6]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                    isActive
                      ? 'bg-[#F59E0B]/15 border border-[#F59E0B]/40 shadow-[0_0_12px_rgba(245,158,11,0.25)] text-[#F59E0B]'
                      : 'text-[#9CA3AF]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                </div>
                <span
                  className={`text-[9px] tracking-tight leading-none truncate w-full text-center ${
                    isActive ? 'font-black text-[#F59E0B]' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
