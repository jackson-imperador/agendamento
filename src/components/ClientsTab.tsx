import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  ShieldAlert,
  ShieldCheck,
  Ban,
  CheckCircle2,
  Calendar,
  MessageCircle,
  AlertTriangle,
  History,
  X,
  PlusCircle,
  DollarSign,
  AlertOctagon,
  Clock,
  UserX,
  CreditCard,
  ChevronRight,
  Crown,
  Camera,
  Star,
  Sparkles,
  Gift,
  KeyRound,
  Eye,
  EyeOff,
  Mail,
  RefreshCw
} from 'lucide-react';
import { Appointment, BlockedClient, BlockReason, ClientUser, GalleryItem, VipSubscriber, VipSubscriptionPlan } from '../types';
import { formatCurrencyBRL } from '../utils/formatters';
import { DEFAULT_VIP_PLANS } from '../data/barberData';
import { findClientVipSubscription, phonesMatch, validateAppointmentVipCoverage } from '../utils/vipValidation';
import { compressImageFileToDataUrl } from '../utils/imageCompress';

interface ClientsTabProps {
  appointments: Appointment[];
  blockedClients: BlockedClient[];
  onUpdateBlockedClients: (blocked: BlockedClient[]) => void;
  currentOperatorName: string;
  userRole: 'admin' | 'barber';
  vipSubscribers?: VipSubscriber[];
  onUpdateVipSubscribers?: (subs: VipSubscriber[]) => void;
  vipPlans?: VipSubscriptionPlan[];
  registeredClients?: ClientUser[];
  galleryItems?: GalleryItem[];
  onAddGalleryItem?: (item: GalleryItem) => void;
  onUpdateAppointments?: (appointments: Appointment[]) => void;
  onSendClientPhoto?: (photo: {
    id: string;
    ownerUid: string;
    clientName: string;
    clientPhone: string;
    barberName: string;
    title: string;
    imageUrl: string;
  }) => void;
  onUpdateClientPassword?: (
    client: { id?: string; name: string; phone: string; email?: string },
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string } | void;
}

interface ClientPhotoSummary {
  id: string;
  imageUrl: string;
  title: string;
  source: string;
}

interface CustomerRecord {
  id: string;
  rawClientId?: string;
  name: string;
  phone: string;
  cleanPhone: string;
  email?: string;
  hasPassword?: boolean;
  isRegistered?: boolean;
  memberCode?: string;
  points: number;
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  totalSpent: number;
  lastService?: string;
  lastDateFormatted?: string;
  lastBarber?: string;
  isBlocked: boolean;
  blockInfo?: BlockedClient;
  history: Appointment[];
  photos: ClientPhotoSummary[];
}

export const ClientsTab: React.FC<ClientsTabProps> = ({
  appointments,
  blockedClients,
  onUpdateBlockedClients,
  currentOperatorName,
  userRole,
  vipSubscribers = [],
  onUpdateVipSubscribers,
  vipPlans = DEFAULT_VIP_PLANS,
  registeredClients = [],
  galleryItems = [],
  onAddGalleryItem,
  onUpdateAppointments,
  onSendClientPhoto,
  onUpdateClientPassword
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'all' | 'vip' | 'active' | 'blocked'>('all');

  // Modal states
  const [clientToBlock, setClientToBlock] = useState<{ name: string; phone: string; email?: string } | null>(null);
  const [blockReason, setBlockReason] = useState<BlockReason>('falta_pagamento');
  const [blockDetails, setBlockDetails] = useState('');

  // Manual block modal state
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');

  // Manual VIP grant modal state (dinheiro / espécie / pix / cortesia)
  const [isManualVipModalOpen, setIsManualVipModalOpen] = useState(false);
  const [manualVipName, setManualVipName] = useState('');
  const [manualVipPhone, setManualVipPhone] = useState('');
  const [manualVipEmail, setManualVipEmail] = useState('');
  const [manualVipPlanId, setManualVipPlanId] = useState<string>(vipPlans[0]?.id || 'bronze');
  const [manualVipPayment, setManualVipPayment] = useState<'dinheiro' | 'pix' | 'cartao' | 'cortesia'>('dinheiro');
  const [manualVipNotes, setManualVipNotes] = useState('');

  // History modal state
  const [viewingHistoryCustomer, setViewingHistoryCustomer] = useState<CustomerRecord | null>(null);

  // Admin password reset modal state
  const [passwordResetTarget, setPasswordResetTarget] = useState<CustomerRecord | null>(null);
  const [newClientPassword, setNewClientPassword] = useState('');
  const [showNewClientPassword, setShowNewClientPassword] = useState(true);
  const [passwordResetBusy, setPasswordResetBusy] = useState(false);
  const [passwordResetResult, setPasswordResetResult] = useState<{
    ok: boolean;
    message: string;
    savedPass?: string;
  } | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Compile all unique customers from appointments + registered clients + blocked clients + VIP subscribers
  const customersList: CustomerRecord[] = useMemo(() => {
    const customerMap = new Map<string, CustomerRecord>();

    const makeKey = (name?: string, phone?: string, email?: string) => {
      const digits = (phone || '').replace(/\D/g, '');
      if (digits.length >= 8) return digits.length >= 12 && digits.startsWith('55') ? digits.slice(2) : digits;
      const cleanEmail = (email || '').trim().toLowerCase();
      if (cleanEmail.includes('@')) return `email-${cleanEmail}`;
      return `name-${(name || 'cliente').trim().toLowerCase().replace(/\s+/g, '-')}`;
    };

    const findExistingRecord = (name?: string, phone?: string, email?: string): CustomerRecord | undefined => {
      const direct = customerMap.get(makeKey(name, phone, email));
      if (direct) return direct;
      const cleanEmail = (email || '').trim().toLowerCase();
      for (const rec of customerMap.values()) {
        if (phone && rec.phone && phonesMatch(rec.phone, phone)) return rec;
        if (cleanEmail && rec.email && rec.email.trim().toLowerCase() === cleanEmail) return rec;
      }
      return undefined;
    };

    // 1. Process all appointments
    appointments.forEach((appt) => {
      const cleanPhone = makeKey(appt.clientName, appt.clientPhone);
      const existing = findExistingRecord(appt.clientName, appt.clientPhone);
      const isCompleted = appt.status === 'completed';
      const isCancelled = appt.status === 'cancelled';
      const apptSpent = isCompleted ? appt.price : 0;

      if (!existing) {
        customerMap.set(cleanPhone, {
          id: `cust-${cleanPhone}`,
          name: appt.clientName || 'Cliente',
          phone: appt.clientPhone || '',
          cleanPhone,
          points: 0,
          totalAppointments: 1,
          completedAppointments: isCompleted ? 1 : 0,
          cancelledAppointments: isCancelled ? 1 : 0,
          totalSpent: apptSpent,
          lastService: appt.serviceName,
          lastDateFormatted: appt.dateFormatted,
          lastBarber: appt.barberName,
          isBlocked: false,
          history: [appt],
          photos: []
        });
      } else {
        existing.totalAppointments += 1;
        if (isCompleted) existing.completedAppointments += 1;
        if (isCancelled) existing.cancelledAppointments += 1;
        existing.totalSpent += apptSpent;
        existing.history.push(appt);
      }
    });

    // 2. Incorporate registered clients (even before their first appointment)
    registeredClients.forEach((client) => {
      const cleanPhone = makeKey(client.name, client.phone, client.email);
      const existing = findExistingRecord(client.name, client.phone, client.email);

      if (existing) {
        existing.rawClientId = client.id;
        existing.isRegistered = true;
        existing.memberCode = client.memberCode;
        existing.email = existing.email || client.email;
        existing.hasPassword = Boolean(client.password);
        existing.points = Math.max(existing.points || 0, client.points || 0);
      } else {
        customerMap.set(cleanPhone, {
          id: `cust-reg-${client.id}`,
          rawClientId: client.id,
          name: client.name,
          phone: client.phone,
          cleanPhone,
          email: client.email,
          hasPassword: Boolean(client.password),
          isRegistered: true,
          memberCode: client.memberCode,
          points: client.points || 0,
          totalAppointments: 0,
          completedAppointments: 0,
          cancelledAppointments: 0,
          totalSpent: 0,
          isBlocked: false,
          history: [],
          photos: []
        });
      }
    });

    // 3. Incorporate blocked clients (even if they don't have appointments recorded)
    blockedClients.forEach((blocked) => {
      const cleanPhone = makeKey(blocked.name, blocked.phone, blocked.email);
      const existing = findExistingRecord(blocked.name, blocked.phone, blocked.email);

      if (existing) {
        existing.isBlocked = true;
        existing.blockInfo = blocked;
      } else {
        customerMap.set(cleanPhone, {
          id: `cust-blocked-${blocked.id}`,
          name: blocked.name,
          phone: blocked.phone,
          cleanPhone,
          email: blocked.email,
          points: 0,
          totalAppointments: 0,
          completedAppointments: 0,
          cancelledAppointments: 0,
          totalSpent: 0,
          isBlocked: true,
          blockInfo: blocked,
          history: [],
          photos: []
        });
      }
    });

    // 3b. Incorporate active manual/paid VIP subscribers even if no booking exists yet
    vipSubscribers.forEach((sub) => {
      if (sub.status !== 'active') return;
      const cleanPhone = makeKey(sub.clientName, sub.clientPhone, sub.clientEmail);
      const existing = findExistingRecord(sub.clientName, sub.clientPhone, sub.clientEmail);
      if (existing) {
        if (!existing.email && sub.clientEmail) existing.email = sub.clientEmail;
      } else {
        customerMap.set(cleanPhone, {
          id: `cust-vip-${sub.id}`,
          name: sub.clientName || 'Cliente VIP',
          phone: sub.clientPhone || '',
          cleanPhone,
          email: sub.clientEmail,
          points: 0,
          totalAppointments: 0,
          completedAppointments: 0,
          cancelledAppointments: 0,
          totalSpent: 0,
          isBlocked: false,
          history: [],
          photos: []
        });
      }
    });

    // 4. Aggregate service photos from appointment resultPhotos and tagged gallery items
    customerMap.forEach((cust) => {
      const collected: ClientPhotoSummary[] = [];
      cust.history.forEach((appt) => {
        (appt.resultPhotos || []).forEach((url, idx) => {
          collected.push({
            id: `appt-${appt.id}-${idx}`,
            imageUrl: url,
            title: appt.serviceName,
            source: appt.dateFormatted
          });
        });
      });

      galleryItems.forEach((item) => {
        const phoneOk = item.clientPhone && cust.phone && phonesMatch(item.clientPhone, cust.phone);
        const nameOk = item.clientName && item.clientName.trim().toLowerCase() === cust.name.trim().toLowerCase();
        if (phoneOk || nameOk) {
          collected.push({
            id: `gal-${item.id}`,
            imageUrl: item.imageUrl,
            title: item.title,
            source: 'Galeria / Perfil'
          });
        }
      });

      cust.photos = collected;
    });

    return Array.from(customerMap.values()).sort((a, b) => {
      // Sort blocked clients first, then by total appointments desc
      if (a.isBlocked && !b.isBlocked) return -1;
      if (!a.isBlocked && b.isBlocked) return 1;
      return b.totalAppointments - a.totalAppointments;
    });
  }, [appointments, blockedClients, registeredClients, galleryItems, vipSubscribers]);

  const findVipSubForCustomer = (c: CustomerRecord) => {
    const byPhoneOrName = findClientVipSubscription(c.name, c.phone, vipSubscribers);
    if (byPhoneOrName) return byPhoneOrName;
    const cleanEmail = (c.email || '').trim().toLowerCase();
    if (!cleanEmail) return undefined;
    return vipSubscribers.find(
      (s) =>
        s.status === 'active' &&
        Boolean(s.clientEmail && s.clientEmail.trim().toLowerCase() === cleanEmail)
    );
  };

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    return customersList.filter((c) => {
      // Search
      const search = searchTerm.toLowerCase();
      const matchesSearch =
        c.name.toLowerCase().includes(search) ||
        c.phone.includes(search) ||
        (c.email?.toLowerCase() || '').includes(search) ||
        (c.blockInfo?.reasonDetails?.toLowerCase() || '').includes(search);

      if (!matchesSearch) return false;

      // Status Filter
      if (filter === 'vip') return Boolean(findVipSubForCustomer(c));
      if (filter === 'active') return !c.isBlocked;
      if (filter === 'blocked') return c.isBlocked;
      return true;
    });
  }, [customersList, searchTerm, filter, vipSubscribers]);

  // Statistics
  const totalCount = customersList.length;
  const blockedCount = customersList.filter((c) => c.isBlocked).length;
  const activeCount = totalCount - blockedCount;
  const vipCount = customersList.filter((c) => Boolean(findVipSubForCustomer(c))).length;
  const totalRevenueAll = customersList.reduce((acc, c) => acc + c.totalSpent, 0);

  // Handlers
  const handleConfirmBlock = () => {
    if (!clientToBlock) return;

    const newBlocked: BlockedClient = {
      id: `blk-${Date.now()}`,
      name: clientToBlock.name,
      phone: clientToBlock.phone,
      email: clientToBlock.email,
      reason: blockReason,
      reasonDetails: blockDetails.trim() || undefined,
      blockedBy: currentOperatorName || (userRole === 'admin' ? 'Administrador' : 'Barbeiro'),
      blockedAt: new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date())
    };

    // Filter out any previous duplicate for this phone and add new
    const cleanTarget = clientToBlock.phone.replace(/\D/g, '');
    const updated = [
      newBlocked,
      ...blockedClients.filter((b) => b.phone.replace(/\D/g, '') !== cleanTarget)
    ];

    onUpdateBlockedClients(updated);
    setClientToBlock(null);
    setBlockDetails('');
    showToast(`Cliente ${clientToBlock.name} foi bloqueado no sistema.`);
  };

  const handleConfirmManualBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || !manualPhone.trim()) {
      showToast('Preencha o nome e telefone do contato.');
      return;
    }

    const newBlocked: BlockedClient = {
      id: `blk-${Date.now()}`,
      name: manualName.trim(),
      phone: manualPhone.trim(),
      reason: blockReason,
      reasonDetails: blockDetails.trim() || undefined,
      blockedBy: currentOperatorName || (userRole === 'admin' ? 'Administrador' : 'Barbeiro'),
      blockedAt: new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date())
    };

    const cleanTarget = manualPhone.replace(/\D/g, '');
    const updated = [
      newBlocked,
      ...blockedClients.filter((b) => b.phone.replace(/\D/g, '') !== cleanTarget)
    ];

    onUpdateBlockedClients(updated);
    setIsManualModalOpen(false);
    setManualName('');
    setManualPhone('');
    setBlockDetails('');
    showToast(`Contato ${newBlocked.name} adicionado à lista de bloqueados.`);
  };

  const handleUnblockClient = (phone: string, name: string) => {
    const cleanPhone = phone.replace(/\D/g, '');
    const updated = blockedClients.filter(
      (b) => b.phone.replace(/\D/g, '') !== cleanPhone && b.name.toLowerCase() !== name.toLowerCase()
    );
    onUpdateBlockedClients(updated);
    showToast(`Cliente ${name} foi desbloqueado com sucesso!`);
  };

  const openManualVipModal = (prefill?: { name?: string; phone?: string; email?: string; planId?: string }) => {
    setManualVipName(prefill?.name || '');
    setManualVipPhone(prefill?.phone || '');
    setManualVipEmail(prefill?.email || '');
    setManualVipPlanId(prefill?.planId || vipPlans[0]?.id || 'bronze');
    setManualVipPayment('dinheiro');
    setManualVipNotes('');
    setIsManualVipModalOpen(true);
  };

  const handleAssignVipPlan = (
    clientName: string,
    clientPhone: string,
    planId: string,
    options?: { email?: string; paymentMethod?: string; notes?: string }
  ) => {
    if (!onUpdateVipSubscribers) return;
    if (!clientName.trim() || clientPhone.replace(/\D/g, '').length < 8) {
      showToast('Informe nome e WhatsApp válido com DDD para gerenciar o VIP.');
      return;
    }
    const cleanPhone = (clientPhone || '').replace(/\D/g, '');
    const cleanEmail = (options?.email || '').trim().toLowerCase();
    const filtered = vipSubscribers.filter((sub) => {
      const subClean = (sub.clientPhone || '').replace(/\D/g, '');
      const samePhone = Boolean(cleanPhone && subClean && (subClean === cleanPhone || (subClean.length >= 8 && cleanPhone.length >= 8 && subClean.slice(-8) === cleanPhone.slice(-8))));
      const sameEmail = Boolean(cleanEmail && sub.clientEmail && sub.clientEmail.trim().toLowerCase() === cleanEmail);
      const sameNameNoPhone = !cleanPhone && sub.clientName.trim().toLowerCase() === clientName.trim().toLowerCase();
      return !(samePhone || sameEmail || sameNameNoPhone);
    });

    if (planId === 'none') {
      onUpdateVipSubscribers(filtered);
      showToast(`VIP de ${clientName} removido! Cliente voltou para Avulso.`);
      return;
    }

    const chosenPlan = vipPlans.find((p) => p.id === planId);
    const paymentMethod = options?.paymentMethod || 'dinheiro';
    const paymentLabel =
      paymentMethod === 'dinheiro'
        ? 'Pago em espécie (Dinheiro)'
        : paymentMethod === 'pix'
        ? 'Pago via Pix'
        : paymentMethod === 'cartao'
        ? 'Pago no Cartão'
        : 'Cortesia / Liberação ADM';
    const validUntilDate = new Date();
    validUntilDate.setDate(validUntilDate.getDate() + 30);

    const newSub: VipSubscriber = {
      id: `vip-sub-${Date.now()}`,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      ...(cleanEmail ? { clientEmail: cleanEmail } : {}),
      planId,
      status: 'active',
      startedAt: new Date().toISOString().split('T')[0],
      validUntil: validUntilDate.toISOString().split('T')[0],
      paymentMethod,
      notes: (options?.notes || '').trim() || `${paymentLabel} · ${chosenPlan?.headline || 'Assinatura Mensal VIP Ativa'}`
    };
    onUpdateVipSubscribers([newSub, ...filtered]);
    showToast(`${chosenPlan?.name || `VIP ${planId}`} liberado para ${clientName}!`);
  };

  const handleSubmitManualVip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualVipName.trim() || manualVipPhone.replace(/\D/g, '').length < 8) {
      showToast('Preencha o nome do cliente e um WhatsApp válido com DDD.');
      return;
    }
    handleAssignVipPlan(manualVipName, manualVipPhone, manualVipPlanId, {
      email: manualVipEmail,
      paymentMethod: manualVipPayment,
      notes: manualVipNotes
    });
    setIsManualVipModalOpen(false);
  };

  const handleUploadClientPhoto = async (cust: CustomerRecord, file: File) => {
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxWidth: 720, maxHeight: 720, quality: 0.68 });
      const latestAppt = cust.history.find((h) => h.status !== 'cancelled');

      if (latestAppt && onUpdateAppointments) {
        const updatedAppts = appointments.map((a) =>
          a.id === latestAppt.id
            ? { ...a, resultPhotos: [...(a.resultPhotos || []), dataUrl] }
            : a
        );
        onUpdateAppointments(updatedAppts);
        showToast(`Foto enviada para o perfil de ${cust.name} (${latestAppt.serviceName})!`);
        return;
      }

      if (onSendClientPhoto) {
        onSendClientPhoto({
          id: `cphoto_${Date.now()}`,
          ownerUid: cust.id,
          clientName: cust.name,
          clientPhone: cust.phone,
          barberName: currentOperatorName || 'NEM BARBEIRO',
          title: `Corte de ${cust.name}`,
          imageUrl: dataUrl,
        });
        showToast(`Foto enviada na nuvem para o perfil de ${cust.name}!`);
        return;
      }

      if (onAddGalleryItem) {
        const newPhotoItem: GalleryItem = {
          id: `gal-client-${Date.now()}`,
          title: `Corte de ${cust.name}`,
          category: 'fade',
          barberName: currentOperatorName || 'NEM BARBEIRO',
          technique: 'Registro direto do atendimento',
          description: `Foto do serviço realizada para ${cust.name}.`,
          imageUrl: dataUrl,
          likesCount: 1,
          userLiked: false,
          tags: ['Cliente', 'Atendimento'],
          clientName: cust.name,
          clientPhone: cust.phone
        };
        onAddGalleryItem(newPhotoItem);
        showToast(`Foto publicada e enviada para o perfil de ${cust.name}!`);
      }
    } catch {
      showToast('Erro ao processar a foto. Tente outra imagem.');
    }
  };

  const getReasonLabel = (reason: BlockReason) => {
    switch (reason) {
      case 'falta_pagamento':
        return 'Falta de Pagamento / Calote';
      case 'falta_respeito':
        return 'Falta de Respeito / Ofensas';
      case 'no_show':
        return 'No-Shows Frequentes';
      case 'outro':
      default:
        return 'Outro Motivo';
    }
  };

  const getReasonIcon = (reason: BlockReason) => {
    switch (reason) {
      case 'falta_pagamento':
        return CreditCard;
      case 'falta_respeito':
        return AlertTriangle;
      case 'no_show':
        return Clock;
      case 'outro':
      default:
        return AlertOctagon;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-[#F59E0B] text-[#0C0D0E] font-bold text-xs rounded-full shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-4">
          <ShieldAlert className="w-4 h-4 fill-current" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-[#151719] p-3.5 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-white/[0.08] shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Gestão de Clientes & Segurança
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#9CA3AF]">
              {userRole === 'admin' ? 'Visão ADM' : 'Visão Barbeiro'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl md:text-2xl font-black text-[#F3F4F6] mt-1 tracking-tight">
            Clientes da Barbearia
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-0.5">
            Acompanhe o histórico de agendamentos, contatos via WhatsApp e controle de bloqueios por falta de pagamento ou desrespeito.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          {onUpdateVipSubscribers && userRole === 'admin' && (
            <button
              type="button"
              onClick={() => openManualVipModal()}
              className="h-10 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all shadow-md active:scale-95"
            >
              <Crown className="w-4 h-4" />
              <span>+ Liberar VIP (Espécie / Pix)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setBlockReason('falta_pagamento');
              setBlockDetails('');
              setIsManualModalOpen(true);
            }}
            className="h-10 px-4 rounded-xl bg-red-950/60 hover:bg-red-900/80 text-red-200 border border-red-500/40 text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-md active:scale-95"
          >
            <UserX className="w-4 h-4 text-red-400" />
            <span>+ Bloquear Contato</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        <div className="p-3 sm:p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
          <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block truncate">Total Clientes</span>
          <strong className="text-xl sm:text-2xl font-black font-mono text-[#F3F4F6] block mt-0.5 sm:mt-1">
            {totalCount}
          </strong>
          <span className="text-[10px] text-[#9CA3AF] hidden sm:block">Registrados no histórico</span>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
          <span className="text-[10px] uppercase font-bold text-emerald-400 block truncate">Ativos</span>
          <strong className="text-xl sm:text-2xl font-black font-mono text-emerald-400 block mt-0.5 sm:mt-1">
            {activeCount}
          </strong>
          <span className="text-[10px] text-emerald-400/80 hidden sm:block">Liberados para agendar</span>
        </div>

        <div className={`p-3 sm:p-4 rounded-xl border shadow-md transition-all ${
          blockedCount > 0 ? 'bg-red-950/30 border-red-500/40' : 'bg-[#151719] border-white/[0.08]'
        }`}>
          <span className="text-[10px] uppercase font-bold text-red-400 flex items-center gap-1 truncate">
            <Ban className="w-3 h-3 shrink-0" />
            <span>Bloqueados</span>
          </span>
          <strong className="text-xl sm:text-2xl font-black font-mono text-red-400 block mt-0.5 sm:mt-1">
            {blockedCount}
          </strong>
          <span className="text-[10px] text-red-300/80 hidden sm:block">Restrição de agendamento</span>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
          <span className="text-[10px] uppercase font-bold text-[#F59E0B] block truncate">Faturamento</span>
          <strong className="text-xl sm:text-2xl font-black font-mono text-[#FBBF24] block mt-0.5 sm:mt-1">
            {formatCurrencyBRL(totalRevenueAll)}
          </strong>
          <span className="text-[10px] text-[#9CA3AF] hidden sm:block">Em serviços concluídos</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 bg-[#121314] p-2.5 sm:p-3.5 rounded-xl border border-white/[0.06]">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nome, WhatsApp ou motivo..."
            className="w-full h-10 pl-9 pr-8 bg-[#181a1c] border border-white/10 rounded-lg text-base sm:text-xs text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              filter === 'all'
                ? 'bg-[#F59E0B] text-[#0C0D0E]'
                : 'bg-[#181a1c] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/5'
            }`}
          >
            Todos ({totalCount})
          </button>
          <button
            onClick={() => setFilter('vip')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 ${
              filter === 'vip'
                ? 'bg-[#F59E0B] text-[#0C0D0E]'
                : 'bg-[#181a1c] text-[#FBBF24] hover:text-[#F59E0B] border border-[#F59E0B]/25'
            }`}
          >
            <Crown className="w-3 h-3" />
            <span>VIPs ({vipCount})</span>
          </button>
          <button
            onClick={() => setFilter('active')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              filter === 'active'
                ? 'bg-emerald-500 text-[#0C0D0E]'
                : 'bg-[#181a1c] text-emerald-400 hover:text-emerald-300 border border-white/5'
            }`}
          >
            Liberados ({activeCount})
          </button>
          <button
            onClick={() => setFilter('blocked')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              filter === 'blocked'
                ? 'bg-red-500 text-white shadow-[0_0_12px_rgba(239,68,68,0.4)]'
                : 'bg-[#181a1c] text-red-400 hover:text-red-300 border border-red-500/20'
            }`}
          >
            Bloqueados ({blockedCount})
          </button>
        </div>
      </div>

      {/* Customers List */}
      {filteredCustomers.length === 0 ? (
        <div className="p-12 text-center bg-[#151719] rounded-2xl border border-white/[0.06] text-[#9CA3AF] space-y-2">
          <Users className="w-10 h-10 mx-auto text-[#F59E0B]/40" />
          <p className="font-bold text-sm text-[#F3F4F6]">Nenhum cliente encontrado.</p>
          <p className="text-xs">
            {searchTerm ? 'Tente buscar com outro termo ou limpe o filtro de busca.' : 'Novos clientes aparecerão aqui automaticamente conforme realizarem agendamentos.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredCustomers.map((cust) => {
            const cleanPhoneDigits = cust.phone.replace(/\D/g, '');
            const fullWaPhone = cleanPhoneDigits.length <= 11 ? `55${cleanPhoneDigits}` : cleanPhoneDigits;
            const waLink = `https://wa.me/${fullWaPhone}?text=${encodeURIComponent(`Olá, ${cust.name}! Tudo bem? Entramos em contato da Barbearia IMPERADOR.`)}`;
            const ReasonIcon = cust.blockInfo ? getReasonIcon(cust.blockInfo.reason) : AlertOctagon;

            const activeVipSub = findVipSubForCustomer(cust);
            const activeVipPlan = activeVipSub
              ? vipPlans.find((p) => p.id.toLowerCase() === activeVipSub.planId.toLowerCase())
              : undefined;

            const todayStr = new Date().toISOString().split('T')[0];
            const vipCoverageToday = validateAppointmentVipCoverage(
              {
                id: 'cust-preview',
                clientName: cust.name,
                clientPhone: cust.phone,
                serviceName: 'Consulta VIP',
                date: todayStr,
                status: 'confirmed'
              },
              vipSubscribers,
              appointments,
              vipPlans
            );
            const ratedServices = cust.history.filter((h) => typeof h.clientRating === 'number' && h.clientRating > 0);
            const avgRating =
              ratedServices.length > 0
                ? (ratedServices.reduce((acc, h) => acc + (h.clientRating || 0), 0) / ratedServices.length).toFixed(1)
                : null;

            return (
              <div
                key={cust.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                  cust.isBlocked
                    ? 'bg-[#181213] border-red-500/50 shadow-[0_4px_20px_rgba(239,68,68,0.12)]'
                    : 'bg-[#151719] border-white/[0.07] hover:border-white/15 shadow-md'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Customer Info Left */}
                  <div className="flex items-start gap-3.5">
                    {/* Avatar / Initials */}
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 border ${
                      cust.isBlocked
                        ? 'bg-red-950/80 text-red-300 border-red-500/40 ring-2 ring-red-500/20'
                        : 'bg-[#1D2125] text-[#F59E0B] border-[#F59E0B]/30'
                    }`}>
                      {cust.isBlocked ? (
                        <Ban className="w-6 h-6 text-red-400" />
                      ) : (
                        cust.name.slice(0, 2).toUpperCase()
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-bold text-[#F3F4F6] tracking-tight">
                          {cust.name}
                        </h4>

                        {/* Status Badge */}
                        {cust.isBlocked ? (
                          <span className="text-[10px] font-black uppercase tracking-wider bg-red-500/20 text-red-400 border border-red-500/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Ban className="w-3 h-3 stroke-[2.5]" />
                            Bloqueado (Restrito)
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 stroke-[2.5]" />
                            Ativo / Liberado
                          </span>
                        )}

                        {cust.isRegistered && (
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-sky-500/15 text-sky-300 border border-sky-400/30 px-2 py-0.5 rounded-full">
                            Cadastrado {cust.memberCode ? `#${cust.memberCode}` : ''}
                          </span>
                        )}

                        {activeVipSub ? (
                          <span
                            className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded flex items-center gap-1 border ${
                              activeVipSub.planId === 'ouro'
                                ? 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/40'
                                : activeVipSub.planId === 'prata'
                                ? 'bg-[#E2E8F0]/15 text-[#F1F5F9] border-[#CBD5E1]/40'
                                : 'bg-[#D97706]/15 text-[#FDBA74] border-[#D97706]/40'
                            }`}
                          >
                            <Crown className="w-3 h-3" />
                            <span>{activeVipPlan?.name || `VIP ${activeVipSub.planId}`} Ativo</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-white/5 text-[#9CA3AF] border border-white/10">
                            Avulso (Sem VIP)
                          </span>
                        )}

                        {avgRating && (
                          <span className="text-[10px] font-bold text-[#FBBF24] bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-2 py-0.5 rounded flex items-center gap-1">
                            <Star className="w-3 h-3 fill-[#F59E0B]" />
                            <span>{avgRating} ({ratedServices.length})</span>
                          </span>
                        )}
                      </div>

                      {/* Phone + Email + WhatsApp button */}
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="font-mono text-[#9CA3AF] font-bold">
                          {cust.phone || 'Sem telefone informado'}
                        </span>
                        {cust.email && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#d8c3ad] bg-white/5 px-2 py-0.5 rounded border border-white/10">
                            <Mail className="w-3 h-3 text-[#F59E0B]" />
                            <span>{cust.email}</span>
                          </span>
                        )}
                        {cleanPhoneDigits && (
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#25D366] hover:text-[#20ba59] bg-[#25D366]/10 px-2 py-0.5 rounded border border-[#25D366]/20 transition-colors"
                          >
                            <MessageCircle className="w-3 h-3 fill-current" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#FBBF24] bg-[#F59E0B]/10 px-2 py-0.5 rounded border border-[#F59E0B]/20">
                          <Gift className="w-3 h-3 text-[#F59E0B]" />
                          <span>{cust.points} pts fidelidade</span>
                        </span>
                      </div>

                      {/* Benefits & Weekly VIP Usage Strip for Barbers */}
                      {activeVipSub && activeVipPlan && (
                        <div className="p-2.5 rounded-lg bg-[#111913] border border-[#25D366]/25 text-[11px] space-y-1 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2 text-[#86efac] font-bold">
                            <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                            <span>Benefícios ({activeVipPlan.name}): {activeVipPlan.headline}</span>
                            {vipCoverageToday.weeklyUsageLabel && (
                              <span className="text-[10px] font-mono bg-black/40 px-2 py-0.5 rounded text-[#FDE68A]">
                                Uso na semana: {vipCoverageToday.weeklyUsageLabel}
                              </span>
                            )}
                          </div>
                          {activeVipPlan.perks.length > 0 && (
                            <p className="text-[10px] text-[#A7F3D0]/80">
                              {activeVipPlan.perks.join(' · ')}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Customer summary strip */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9CA3AF] pt-0.5">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#F59E0B]" />
                          <strong className="text-[#F3F4F6]">{cust.totalAppointments}</strong> {cust.totalAppointments === 1 ? 'agendamento' : 'agendamentos'}
                        </span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <DollarSign className="w-3.5 h-3.5 text-[#86efac]" />
                          Gasto total: <strong className="text-[#86efac] font-mono">{formatCurrencyBRL(cust.totalSpent)}</strong>
                        </span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <Camera className="w-3.5 h-3.5 text-[#F59E0B]" />
                          <strong className="text-[#F3F4F6]">{cust.photos.length}</strong> foto(s) no perfil
                        </span>
                        {cust.lastService && (
                          <>
                            <span>·</span>
                            <span className="text-[11px]">
                              Último: <strong className="text-[#FBBF24]">{cust.lastService}</strong> ({cust.lastDateFormatted})
                            </span>
                          </>
                        )}
                      </div>

                      {/* Photos sent to this client's profile */}
                      {cust.photos.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {cust.photos.slice(0, 5).map((ph) => (
                            <img
                              key={ph.id}
                              src={ph.imageUrl}
                              alt={ph.title}
                              title={`${ph.title} (${ph.source})`}
                              className="w-10 h-10 rounded-lg object-cover border border-white/15"
                            />
                          ))}
                          {cust.photos.length > 5 && (
                            <span className="text-[10px] text-[#9CA3AF] font-mono pl-1">
                              +{cust.photos.length - 5} foto(s)
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/[0.06]">
                    {(onAddGalleryItem || onUpdateAppointments) && !cust.isBlocked && (
                      <label className="cursor-pointer h-9 px-3 rounded-lg bg-[#1D2125] hover:bg-[#262b30] border border-[#F59E0B]/35 text-[#FBBF24] text-xs font-bold flex items-center gap-1.5 transition-colors">
                        <Camera className="w-3.5 h-3.5 text-[#F59E0B]" />
                        <span>Enviar Foto p/ Perfil</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              handleUploadClientPhoto(cust, file);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                    )}

                    {onUpdateVipSubscribers && userRole === 'admin' && !cust.isBlocked && (
                      activeVipSub ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <div className="flex items-center gap-1.5 bg-[#0C0D0E] border border-[#F59E0B]/40 rounded-lg px-2.5 h-9">
                            <Crown className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                            <select
                              aria-label={`Plano VIP de ${cust.name}`}
                              value={activeVipSub.planId}
                              onChange={(e) =>
                                handleAssignVipPlan(cust.name, cust.phone, e.target.value, {
                                  email: cust.email || activeVipSub.clientEmail,
                                  paymentMethod: activeVipSub.paymentMethod || 'dinheiro',
                                })
                              }
                              className="bg-transparent text-xs font-bold text-[#FBBF24] focus:outline-none cursor-pointer"
                            >
                              {vipPlans.map((p) => (
                                <option key={p.id} value={p.id} className="bg-[#151719] text-[#FBBF24]">
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleAssignVipPlan(cust.name, cust.phone, 'none', {
                                email: cust.email || activeVipSub.clientEmail,
                              })
                            }
                            className="h-9 px-3 rounded-lg bg-red-950/50 hover:bg-red-900/70 text-red-200 border border-red-500/40 text-xs font-bold flex items-center gap-1.5 transition-colors active:scale-95"
                          >
                            <X className="w-3.5 h-3.5 text-red-400" />
                            <span>Tirar VIP</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            openManualVipModal({
                              name: cust.name,
                              phone: cust.phone,
                              email: cust.email,
                            })
                          }
                          className="h-9 px-3 rounded-lg bg-[#F59E0B]/15 hover:bg-[#F59E0B] text-[#FBBF24] hover:text-[#0C0D0E] border border-[#F59E0B]/40 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                        >
                          <Crown className="w-3.5 h-3.5" />
                          <span>Liberar VIP</span>
                        </button>
                      )
                    )}

                    {cust.history.length > 0 && (
                      <button
                        onClick={() => setViewingHistoryCustomer(cust)}
                        className="h-9 px-3 rounded-lg bg-[#0C0D0E] hover:bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <History className="w-3.5 h-3.5 text-[#F59E0B]" />
                        <span>Histórico ({cust.history.length})</span>
                      </button>
                    )}

                    {userRole === 'admin' && onUpdateClientPassword && (
                      <button
                        type="button"
                        onClick={() => {
                          setPasswordResetTarget(cust);
                          setNewClientPassword('');
                          setShowNewClientPassword(true);
                          setPasswordResetResult(null);
                        }}
                        className="h-9 px-3 rounded-lg bg-[#1D2125] hover:bg-[#262b30] text-[#FBBF24] border border-[#F59E0B]/35 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                        title="Alterar ou recuperar a senha de acesso deste cliente"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#F59E0B]" />
                        <span>Alterar / Recuperar Senha</span>
                      </button>
                    )}

                    {cust.isBlocked ? (
                      <button
                        onClick={() => handleUnblockClient(cust.phone, cust.name)}
                        className="h-9 px-3.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-400 hover:text-[#0C0D0E] border border-emerald-500/40 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-md active:scale-95"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Desbloquear Cliente</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setClientToBlock({ name: cust.name, phone: cust.phone, email: cust.email });
                          setBlockReason('falta_pagamento');
                          setBlockDetails('');
                        }}
                        className="h-9 px-3.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-300 hover:text-red-100 border border-red-500/40 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95"
                      >
                        <Ban className="w-3.5 h-3.5 text-red-400" />
                        <span>Bloquear Cliente</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Block Details Box if Blocked */}
                {cust.isBlocked && cust.blockInfo && (
                  <div className="mt-3.5 pt-3 border-t border-red-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs bg-red-950/30 -mx-4 -mb-4 sm:-mx-5 sm:-mb-5 p-3.5 rounded-b-2xl">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider bg-red-500 text-white px-2 py-0.5 rounded flex items-center gap-1">
                          <ReasonIcon className="w-3 h-3" />
                          {getReasonLabel(cust.blockInfo.reason)}
                        </span>
                        <span className="text-[11px] text-red-300 font-medium">
                          Bloqueado por <strong>{cust.blockInfo.blockedBy}</strong> em {cust.blockInfo.blockedAt}
                        </span>
                      </div>
                      {cust.blockInfo.reasonDetails && (
                        <p className="text-xs text-red-200/90 italic pl-1">
                          "{cust.blockInfo.reasonDetails}"
                        </p>
                      )}
                    </div>

                    <span className="text-[10px] text-red-400/80 font-mono">
                      Bloqueio ativo no checkout online
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: BLOQUEAR CLIENTE EXISTENTE                                         */}
      {/* ========================================================================= */}
      {clientToBlock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-2xl bg-[#151719] border border-red-500/50 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-950/80 border border-red-500/50 flex items-center justify-center text-red-400">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6]">
                    Bloquear Agendamentos do Cliente
                  </h3>
                  <span className="text-xs text-[#9CA3AF]">
                    {clientToBlock.name} · {clientToBlock.phone}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setClientToBlock(null)}
                className="w-8 h-8 rounded-full bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Alert Warning */}
              <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-red-300 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Ao bloquear, este cliente <strong>não conseguirá mais concluir reservas</strong> pelo sistema online com este número de WhatsApp.
                </p>
              </div>

              {/* Select Reason */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-2">
                  Selecione o Motivo Principal do Bloqueio *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    {
                      id: 'falta_pagamento' as BlockReason,
                      label: 'Falta de Pagamento / Calote',
                      desc: 'Não pagou corte ou sinal presencial',
                      icon: CreditCard
                    },
                    {
                      id: 'falta_respeito' as BlockReason,
                      label: 'Falta de Respeito / Ofensas',
                      desc: 'Desrespeitou barbeiro ou equipe',
                      icon: AlertTriangle
                    },
                    {
                      id: 'no_show' as BlockReason,
                      label: 'No-Shows Frequentes',
                      desc: 'Agenda horários e não comparece',
                      icon: Clock
                    },
                    {
                      id: 'outro' as BlockReason,
                      label: 'Outro Motivo Específico',
                      desc: 'Comportamento inadequado no local',
                      icon: AlertOctagon
                    }
                  ].map((r) => {
                    const Icon = r.icon;
                    const isSelected = blockReason === r.id;
                    return (
                      <div
                        key={r.id}
                        onClick={() => setBlockReason(r.id)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-red-950/60 border-red-500 text-red-200 ring-1 ring-red-500/40'
                            : 'bg-[#0C0D0E] border-white/10 text-[#9CA3AF] hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-red-400' : 'text-[#9CA3AF]'}`} />
                          <strong className="text-xs text-[#F3F4F6] block">{r.label}</strong>
                        </div>
                        <span className="text-[10px] text-[#9CA3AF] block leading-tight">{r.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Observation text */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                  Detalhes / Observações Internas (Opcional)
                </label>
                <textarea
                  rows={3}
                  value={blockDetails}
                  onChange={(e) => setBlockDetails(e.target.value)}
                  placeholder="Ex: Saiu da barbearia sem efetuar o pagamento do corte de R$ 95,00 e bloqueou o WhatsApp..."
                  className="w-full p-3 bg-[#0C0D0E] border border-white/10 rounded-xl text-xs text-[#F3F4F6] focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-[#9CA3AF] mt-1 block">
                  Visível apenas para administradores e barbeiros no painel.
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setClientToBlock(null)}
                className="px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmBlock}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl flex items-center gap-1.5 shadow-lg shadow-red-950"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Confirmar Bloqueio</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: BLOQUEAR CONTATO MANUALMENTE                                       */}
      {/* ========================================================================= */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-2xl bg-[#151719] border border-red-500/50 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-950/80 border border-red-500/50 flex items-center justify-center text-red-400">
                  <UserX className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6]">
                    Bloquear Novo Contato / Telefone
                  </h3>
                  <span className="text-xs text-[#9CA3AF]">
                    Impeça agendamentos antes mesmo do primeiro corte
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmManualBlock} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                    Nome do Contato *
                  </label>
                  <input
                    type="text"
                    required
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Ex: Carlos Ferreira"
                    className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-xl text-xs text-[#F3F4F6] focus:border-red-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                    WhatsApp / Telefone *
                  </label>
                  <input
                    type="text"
                    required
                    value={manualPhone}
                    onChange={(e) => setManualPhone(e.target.value)}
                    placeholder="(11) 99999-0000"
                    className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-xl text-xs text-[#F3F4F6] font-mono focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-2">
                  Motivo do Bloqueio *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'falta_pagamento' as BlockReason, label: 'Falta de Pagamento' },
                    { id: 'falta_respeito' as BlockReason, label: 'Falta de Respeito' },
                    { id: 'no_show' as BlockReason, label: 'No-Shows / Faltas' },
                    { id: 'outro' as BlockReason, label: 'Outro Motivo' }
                  ].map((r) => (
                    <button
                      type="button"
                      key={r.id}
                      onClick={() => setBlockReason(r.id)}
                      className={`p-2.5 rounded-lg border text-xs font-bold text-left transition-all ${
                        blockReason === r.id
                          ? 'bg-red-950/60 border-red-500 text-red-200'
                          : 'bg-[#0C0D0E] border-white/10 text-[#9CA3AF]'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                  Observações / Justificativa
                </label>
                <textarea
                  rows={2}
                  value={blockDetails}
                  onChange={(e) => setBlockDetails(e.target.value)}
                  placeholder="Ex: Mandou mensagens agressivas no WhatsApp da recepção..."
                  className="w-full p-3 bg-[#0C0D0E] border border-white/10 rounded-xl text-xs text-[#F3F4F6] focus:border-red-500 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl flex items-center gap-1.5 shadow-lg shadow-red-950"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Salvar Bloqueio</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: HISTÓRICO DE AGENDAMENTOS DO CLIENTE                               */}
      {/* ========================================================================= */}
      {viewingHistoryCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-xl rounded-2xl bg-[#151719] border border-white/10 p-6 shadow-2xl max-h-[85vh] flex flex-col space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#F3F4F6]">
                  Histórico de {viewingHistoryCustomer.name}
                </h3>
                <span className="text-xs text-[#9CA3AF] font-mono">
                  {viewingHistoryCustomer.phone} · Total gasto: {formatCurrencyBRL(viewingHistoryCustomer.totalSpent)}
                </span>
              </div>
              <button
                onClick={() => setViewingHistoryCustomer(null)}
                className="w-8 h-8 rounded-full bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs">
              {viewingHistoryCustomer.history.map((h) => (
                <div
                  key={h.id}
                  className="p-3.5 rounded-xl bg-[#0C0D0E] border border-white/5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <strong className="text-sm text-[#F3F4F6] block">{h.serviceName}</strong>
                      <div className="text-[11px] text-[#9CA3AF] flex items-center gap-2">
                        <span>{h.dateFormatted} às {h.time}</span>
                        <span>·</span>
                        <span>Barbeiro: {h.barberName}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold font-mono text-[#FBBF24] block">
                        {h.coveredByVipPlan ? 'Incluso VIP' : formatCurrencyBRL(h.price)}
                      </span>
                      <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full inline-block mt-0.5 ${
                        h.status === 'completed'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : h.status === 'cancelled'
                          ? 'bg-red-500/10 text-red-400'
                          : h.status === 'in_progress'
                          ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
                          : 'bg-[#F59E0B]/10 text-[#F59E0B]'
                      }`}>
                        {h.status === 'completed' ? 'Concluído' : h.status === 'cancelled' ? 'Cancelado' : h.status === 'in_progress' ? 'Em Andamento' : 'Confirmado'}
                      </span>
                    </div>
                  </div>

                  {h.clientRating && (
                    <div className="p-2 rounded-lg bg-[#151719] border border-white/5 flex items-start gap-2">
                      <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-[#FBBF24]">Avaliação: {h.clientRating}/5</span>
                        {h.clientReview && (
                          <p className="text-[11px] text-[#9CA3AF] italic">&ldquo;{h.clientReview}&rdquo;</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/[0.08] flex justify-end">
              <button
                onClick={() => setViewingHistoryCustomer(null)}
                className="px-4 py-2 bg-[#1D2125] text-[#F3F4F6] text-xs font-bold rounded-lg hover:bg-[#25282c]"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ========================================================================= */}
      {/* MODAL: LIBERAR VIP MANUAL (PAGAMENTO EM ESPÉCIE / PIX / CORTESIA)         */}
      {/* ========================================================================= */}
      {isManualVipModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-2xl bg-[#151719] border border-[#F59E0B]/60 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B]">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6]">
                    Liberar VIP Manualmente
                  </h3>
                  <span className="text-xs text-[#9CA3AF]">
                    Ideal para clientes que pagaram em espécie (dinheiro) ou na maquininha
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsManualVipModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitManualVip} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Nome do Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    value={manualVipName}
                    onChange={(e) => setManualVipName(e.target.value)}
                    placeholder="Ex: João Silva"
                    className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    WhatsApp (Com DDD) *
                  </label>
                  <input
                    type="text"
                    required
                    value={manualVipPhone}
                    onChange={(e) => setManualVipPhone(e.target.value)}
                    placeholder="(21) 99999-9999"
                    className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                  E-mail do Cliente (Opcional)
                </label>
                <input
                  type="email"
                  value={manualVipEmail}
                  onChange={(e) => setManualVipEmail(e.target.value)}
                  placeholder="cliente@gmail.com"
                  className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#F59E0B] block mb-1">
                    Plano VIP a Liberar *
                  </label>
                  <select
                    value={manualVipPlanId}
                    onChange={(e) => setManualVipPlanId(e.target.value)}
                    className="w-full h-10 px-3 bg-[#0C0D0E] border border-[#F59E0B]/40 rounded-lg text-[#FBBF24] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                  >
                    {vipPlans.map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#151719]">
                        {p.name} ({formatCurrencyBRL(p.monthlyPrice)}/mês)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[#86efac] block mb-1">
                    Forma de Pagamento *
                  </label>
                  <select
                    value={manualVipPayment}
                    onChange={(e) => setManualVipPayment(e.target.value as 'dinheiro' | 'pix' | 'cartao' | 'cortesia')}
                    className="w-full h-10 px-3 bg-[#0C0D0E] border border-[#25D366]/40 rounded-lg text-[#86efac] text-xs font-bold focus:border-[#25D366] focus:outline-none"
                  >
                    <option value="dinheiro" className="bg-[#151719]">Dinheiro (Em Espécie)</option>
                    <option value="pix" className="bg-[#151719]">Pix Confirmado</option>
                    <option value="cartao" className="bg-[#151719]">Cartão / Maquininha</option>
                    <option value="cortesia" className="bg-[#151719]">Cortesia / VIP Manual</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                  Observação (Opcional)
                </label>
                <input
                  type="text"
                  value={manualVipNotes}
                  onChange={(e) => setManualVipNotes(e.target.value)}
                  placeholder="Ex: Pagou R$ 139,90 em dinheiro na barbearia"
                  className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsManualVipModalOpen(false)}
                  className="px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-xl flex items-center gap-1.5 shadow-lg"
                >
                  <Crown className="w-4 h-4" />
                  <span>Liberar VIP Agora</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ALTERAR / RECUPERAR SENHA DO CLIENTE (ADMIN)                       */}
      {/* ========================================================================= */}
      {passwordResetTarget && onUpdateClientPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-2xl bg-[#151719] border border-[#F59E0B]/50 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6]">
                    Alterar / Recuperar Senha
                  </h3>
                  <span className="text-xs text-[#9CA3AF] block">
                    {passwordResetTarget.name}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordResetTarget(null)}
                className="w-8 h-8 rounded-full bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#0C0D0E] border border-white/10 text-xs space-y-1">
              {passwordResetTarget.phone && (
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">Celular / WhatsApp:</span>
                  <strong className="font-mono text-[#F3F4F6]">{passwordResetTarget.phone}</strong>
                </div>
              )}
              {passwordResetTarget.email && (
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">E-mail:</span>
                  <strong className="font-mono text-[#d8c3ad]">{passwordResetTarget.email}</strong>
                </div>
              )}
              {passwordResetTarget.memberCode && (
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">Código:</span>
                  <strong className="font-mono text-[#FBBF24]">#{passwordResetTarget.memberCode}</strong>
                </div>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newClientPassword.trim().length < 4) {
                  setPasswordResetResult({
                    ok: false,
                    message: 'Digite uma nova senha com pelo menos 4 caracteres ou números.'
                  });
                  return;
                }
                setPasswordResetBusy(true);
                setPasswordResetResult(null);
                try {
                  const res = await onUpdateClientPassword(
                    {
                      id: passwordResetTarget.rawClientId,
                      name: passwordResetTarget.name,
                      phone: passwordResetTarget.phone,
                      email: passwordResetTarget.email
                    },
                    newClientPassword.trim()
                  );
                  if (res && res.ok === false) {
                    setPasswordResetResult({
                      ok: false,
                      message: res.error || 'Não foi possível salvar a nova senha.'
                    });
                  } else {
                    const saved = newClientPassword.trim();
                    setPasswordResetResult({
                      ok: true,
                      savedPass: saved,
                      message:
                        res && res.error
                          ? res.error
                          : `Nova senha salva e sincronizada! ${passwordResetTarget.name} já pode entrar em qualquer celular.`
                    });
                    showToast(`Senha de ${passwordResetTarget.name} atualizada!`);
                  }
                } finally {
                  setPasswordResetBusy(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
                    Nova Senha do Cliente *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const pin = String(Math.floor(1000 + Math.random() * 9000));
                      setNewClientPassword(pin);
                      setShowNewClientPassword(true);
                    }}
                    className="text-[10px] font-bold text-[#86efac] hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Gerar PIN 4 dígitos</span>
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showNewClientPassword ? 'text' : 'password'}
                    required
                    minLength={4}
                    value={newClientPassword}
                    onChange={(e) => setNewClientPassword(e.target.value)}
                    placeholder="Ex: 1234 ou senha nova"
                    className="w-full h-11 pl-3 pr-10 bg-[#0C0D0E] border border-white/15 rounded-xl text-sm font-mono text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewClientPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#F3F4F6]"
                  >
                    {showNewClientPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <span className="text-[10px] text-[#9CA3AF] block mt-1">
                  Ao salvar, o cliente consegue entrar imediatamente pelo Celular ou E-mail com esta nova senha.
                </span>
              </div>

              {passwordResetResult && (
                <div
                  className={`p-3 rounded-xl border text-xs space-y-2 ${
                    passwordResetResult.ok
                      ? 'bg-[#142318] border-[#25D366]/40 text-[#86efac]'
                      : 'bg-[#2A1715] border-[#EF4444]/40 text-[#ffb4ab]'
                  }`}
                >
                  <p className="font-bold leading-relaxed">{passwordResetResult.message}</p>
                  {passwordResetResult.ok &&
                    passwordResetResult.savedPass &&
                    passwordResetTarget.phone.replace(/\D/g, '').length >= 8 && (
                      <a
                        href={`https://wa.me/${(() => {
                          const d = passwordResetTarget.phone.replace(/\D/g, '');
                          return d.length <= 11 ? `55${d}` : d;
                        })()}?text=${encodeURIComponent(
                          `Olá ${passwordResetTarget.name}! Sua nova senha de acesso na Barbearia IMPERADOR foi definida como: ${passwordResetResult.savedPass}\n\nVocê já pode entrar usando seu celular (${passwordResetTarget.phone})${
                            passwordResetTarget.email ? ` ou e-mail (${passwordResetTarget.email})` : ''
                          } e essa nova senha.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2 px-3 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#0C0D0E] font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md"
                      >
                        <MessageCircle className="w-3.5 h-3.5 fill-current" />
                        <span>Enviar Nova Senha no WhatsApp</span>
                      </a>
                    )}
                </div>
              )}

              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPasswordResetTarget(null)}
                  className="px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  disabled={passwordResetBusy}
                  className="px-5 py-2.5 bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-60 text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-xl flex items-center gap-1.5 shadow-lg"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{passwordResetBusy ? 'Salvando...' : 'Salvar Nova Senha'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

