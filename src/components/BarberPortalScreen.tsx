import React, { useState, useMemo } from 'react';
import {
  Scissors,
  Calendar,
  Clock,
  CheckCircle2,
  Bell,
  MessageCircle,
  DollarSign,
  TrendingUp,
  UserCheck,
  Eye,
  LogOut,
  Sparkles,
  Phone,
  ShieldCheck,
  Lock,
  Unlock,
  AlertTriangle,
  Award,
  Crown,
  Users,
  Camera,
  RefreshCw,
  X
} from 'lucide-react';
import { Barber, Appointment, BarberNotification, BlockedSlot, BlockedClient, ClientUser, GalleryItem, VipSubscriber, VipClubConfig, PixConfig } from '../types';
import {
  formatCurrencyBRL,
  generateDatesList,
  playNotificationChime,
  formatBarberWhatsAppUrl,
  formatClientApprovalWhatsAppUrl,
  getWhatsAppPaymentSummaryLines,
  resolveAppointmentFeeAmount
} from '../utils/formatters';
import { DEFAULT_VIP_PLANS, INITIAL_VIP_SUBSCRIBERS } from '../data/barberData';
import { validateAppointmentVipCoverage } from '../utils/vipValidation';
import { VipValidationBadge } from './VipValidationBadge';
import { ClientsTab } from './ClientsTab';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import { signInWithGoogle } from '../firebase';

interface BarberPortalScreenProps {
  currentBarber: Barber;
  onExit: () => void;
  appointments: Appointment[];
  onUpdateAppointments: (appointments: Appointment[]) => void;
  notifications: BarberNotification[];
  onUpdateNotifications: (notifications: BarberNotification[]) => void;
  blockedSlots: BlockedSlot[];
  bookedSlotKeys?: string[];
  onUpdateBlockedSlots: (blocked: BlockedSlot[]) => void;
  baseTimeSlots: string[];
  blockedClients?: BlockedClient[];
  onUpdateBlockedClients?: (blocked: BlockedClient[]) => void;
  vipSubscribers?: VipSubscriber[];
  onUpdateVipSubscribers?: (subs: VipSubscriber[]) => void;
  vipConfig?: VipClubConfig;
  pixConfig?: PixConfig;
  registeredClients?: ClientUser[];
  galleryItems?: GalleryItem[];
  onAddGalleryItem?: (item: GalleryItem) => void;
  onSendClientPhoto?: (photo: {
    id: string;
    ownerUid: string;
    clientName: string;
    clientPhone: string;
    barberName: string;
    title: string;
    imageUrl: string;
  }) => void;
  onOpenShareModal?: () => void;
  isCloudConnected?: boolean;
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

export const BarberPortalScreen: React.FC<BarberPortalScreenProps> = ({
  currentBarber,
  onExit,
  appointments,
  onUpdateAppointments,
  notifications,
  onUpdateNotifications,
  blockedSlots,
  bookedSlotKeys = [],
  onUpdateBlockedSlots,
  baseTimeSlots,
  blockedClients = [],
  onUpdateBlockedClients,
  vipSubscribers = INITIAL_VIP_SUBSCRIBERS,
  onUpdateVipSubscribers,
  vipConfig,
  pixConfig,
  registeredClients = [],
  galleryItems = [],
  onAddGalleryItem,
  onSendClientPhoto,
  onOpenShareModal,
  isCloudConnected = false,
  onRefreshCloudData,
  isRefreshingCloud = false,
  lastCloudSyncAt = null
}) => {
  const vipPlans = vipConfig?.plans && vipConfig.plans.length > 0 ? vipConfig.plans : DEFAULT_VIP_PLANS;
  const [activeTab, setActiveTab] = useState<'agenda' | 'chamadas' | 'financeiro' | 'horarios' | 'clientes'>('chamadas');
  const [dateFilter, setDateFilter] = useState<'all' | 'pending_approval' | 'today' | 'upcoming'>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleManualCloudRefresh = async () => {
    if (!onRefreshCloudData) return;
    const res = await onRefreshCloudData();
    if (!res.ok) {
      notify(res.error || 'Não foi possível atualizar da nuvem agora.');
      return;
    }
    if (res.requiresGoogleAuth) {
      notify('Agenda atualizada! Para receber chamados particulares ao vivo, conecte "Ativar Tempo Real".');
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

  const todayLocalStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  // Filter appointments for this specific master barber
  const myAppointments = useMemo(() => {
    return appointments.filter((a) => {
      const matchBarber = a.barberId === currentBarber.id || a.barberName.toLowerCase().includes(currentBarber.name.toLowerCase().split(' ')[0]);
      return matchBarber;
    });
  }, [appointments, currentBarber]);

  const myPendingApprovalCount = useMemo(
    () => myAppointments.filter((a) => a.status === 'pending_approval').length,
    [myAppointments]
  );

  const filteredMyAppointments = useMemo(() => {
    if (dateFilter === 'pending_approval') {
      return myAppointments.filter((a) => a.status === 'pending_approval');
    }
    if (dateFilter === 'today') {
      return myAppointments.filter((a) => a.date === todayLocalStr);
    }
    if (dateFilter === 'upcoming') {
      return myAppointments.filter((a) => a.date >= todayLocalStr && a.status !== 'cancelled');
    }
    return myAppointments;
  }, [myAppointments, dateFilter, todayLocalStr]);

  // Notifications for this barber
  const myNotifications = useMemo(() => {
    return notifications.filter((n) => n.barberId === currentBarber.id || n.barberId === 'all');
  }, [notifications, currentBarber]);

  const unreadCount = myNotifications.filter((n) => !n.read).length;

  const handleMarkAsRead = (notifId: string) => {
    const updated = notifications.map((n) => (n.id === notifId ? { ...n, read: true } : n));
    onUpdateNotifications(updated);
    notify('Chamada marcada como lida.');
  };

  const handleMarkAllRead = () => {
    const updated = notifications.map((n) =>
      n.barberId === currentBarber.id ? { ...n, read: true } : n
    );
    onUpdateNotifications(updated);
    notify('Todas as chamadas foram marcadas como lidas.');
  };

  const handleToggleStatus = (
    appointmentId: string,
    newStatus: 'pending_approval' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled'
  ) => {
    const updated = appointments.map((a) => (a.id === appointmentId ? { ...a, status: newStatus } : a));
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

  const handleApproveWithPaymentMode = (appointmentId: string, mode: 'none' | 'fee' | 'full') => {
    const target = appointments.find((a) => a.id === appointmentId);
    const feeAmt = target ? resolveAppointmentFeeAmount(target, pixConfig) : 0;
    const updated = appointments.map((a) => {
      if (a.id !== appointmentId) return a;
      if (mode === 'fee') {
        const effectiveFee = resolveAppointmentFeeAmount(a, pixConfig);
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
    if (notifications.some((n) => n.appointmentId === appointmentId && !n.read)) {
      onUpdateNotifications(
        notifications.map((n) => (n.appointmentId === appointmentId ? { ...n, read: true } : n))
      );
    }
    if (mode === 'fee') {
      notify(
        `Taxa (${formatCurrencyBRL(feeAmt)}) confirmada e horário LIBERADO! Restante do serviço fica para pagar na barbearia.`
      );
    } else if (mode === 'full') {
      notify('Pago todo o serviço e horário LIBERADO! Envie a confirmação no WhatsApp do cliente.');
    } else {
      notify('Horário confirmado e LIBERADO! Envie a confirmação no WhatsApp do cliente.');
    }
  };

  const handleAttachServicePhoto = async (appointmentId: string, file: File) => {
    try {
      const dataUrl = await compressImageFileToDataUrl(file, { maxWidth: 720, maxHeight: 720, quality: 0.68 });
      const updated = appointments.map((a) =>
        a.id === appointmentId
          ? { ...a, resultPhotos: [...(a.resultPhotos || []), dataUrl] }
          : a
      );
      onUpdateAppointments(updated);
      notify('Foto do serviço enviada para o perfil do cliente!');
    } catch {
      notify('Não foi possível processar esta foto.');
    }
  };

  const handleRemoveServicePhoto = (appointmentId: string, photoIndex: number) => {
    const updated = appointments.map((a) =>
      a.id === appointmentId
        ? {
            ...a,
            resultPhotos: (a.resultPhotos || []).filter((_, i) => i !== photoIndex)
          }
        : a
    );
    onUpdateAppointments(updated);
    notify('Foto removida do atendimento.');
  };

  const handleSetPaymentMode = (appointmentId: string, mode: 'pending' | 'partial' | 'paid') => {
    const target = appointments.find((a) => a.id === appointmentId);
    const feeAmt = target ? resolveAppointmentFeeAmount(target, pixConfig) : 0;
    const updated = appointments.map((a) => {
      if (a.id !== appointmentId) return a;
      if (mode === 'partial') {
        const effectiveFee = resolveAppointmentFeeAmount(a, pixConfig);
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
      notify('Pagamento marcado como: PAGO TODO O SERVIÇO (Quitado)');
    } else {
      notify('Pagamento marcado como: PENDENTE (Aguardando)');
    }
  };

  // Commission calculations
  const commissionRate = (currentBarber.commissionRate || 50) / 100;
  const completedRevenue = myAppointments
    .filter((a) => a.status === 'completed')
    .reduce((sum, a) => sum + a.price, 0);
  const myEarnedCommission = completedRevenue * commissionRate;

  const confirmedRevenue = myAppointments
    .filter((a) => a.status === 'pending_approval' || a.status === 'confirmed' || a.status === 'in_progress')
    .reduce((sum, a) => sum + a.price, 0);
  const myProjectedCommission = confirmedRevenue * commissionRate;

  const paidRevenue = myAppointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((sum, a) => sum + getWhatsAppPaymentSummaryLines(a).paidAmount, 0);
  const pendingRevenue = myAppointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((sum, a) => sum + getWhatsAppPaymentSummaryLines(a).remainingAmount, 0);

  // Personal Slot Blocking
  const todayStr = todayLocalStr;
  const [selectedBlockDate, setSelectedBlockDate] = useState<string>(todayStr);

  const handleTogglePersonalBlock = (time: string, isBlocked: boolean) => {
    if (isBlocked) {
      const updated = blockedSlots.filter(
        (b) => !(b.date === selectedBlockDate && b.time === time && (b.barberId === currentBarber.id || b.barberId === 'all'))
      );
      onUpdateBlockedSlots(updated);
      notify(`Horário ${time} liberado na sua escala.`);
    } else {
      const newBlock: BlockedSlot = {
        id: `blk-${currentBarber.id}-${selectedBlockDate}-${time}`,
        date: selectedBlockDate,
        time,
        barberId: currentBarber.id,
        reason: `Pausa pessoal de ${currentBarber.nickname}`
      };
      onUpdateBlockedSlots([...blockedSlots, newBlock]);
      notify(`Horário ${time} bloqueado na sua escala.`);
    }
  };

  return (
    <div className="min-h-screen bg-[#0C0D0E] text-[#E3E2E3] pb-16 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 bg-[#F59E0B] text-[#0C0D0E] font-bold text-xs rounded-full shadow-2xl flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 stroke-[3]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* TOP BAR / MASTER CONCIERGE HEADER */}
      <header
        className="sticky top-0 z-40 bg-[#151719]/95 backdrop-blur-md border-b border-[#F59E0B]/30 px-4 md:px-8 pb-3.5 shadow-xl"
        style={{ paddingTop: 'calc(0.875rem + env(safe-area-inset-top))' }}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative">
              <img
                src={currentBarber.photoUrl}
                alt={currentBarber.name}
                className="w-11 h-11 rounded-full object-cover border-2 border-[#F59E0B] shadow-[0_0_15px_rgba(245,158,11,0.3)]"
              />
              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#86efac] border-2 border-[#151719]" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black uppercase text-[#F3F4F6] tracking-wide">
                  {currentBarber.name}
                </span>
                <span className="text-[10px] font-bold text-[#F59E0B] bg-[#F59E0B]/10 px-2 py-0.5 rounded border border-[#F59E0B]/30 font-mono">
                  {currentBarber.nickname}
                </span>
              </div>
              <span className="text-xs text-[#9CA3AF] block">
                {currentBarber.title} · Comissão: {currentBarber.commissionRate || 50}%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 self-end sm:self-auto">
            {!isCloudConnected && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await signInWithGoogle();
                    notify('Nuvem conectada! Chamadas em tempo real ativadas.');
                  } catch {
                    notify('Não foi possível conectar o Google agora.');
                  }
                }}
                className="h-9 px-3 rounded-lg bg-white hover:bg-gray-100 text-[#0C0D0E] text-xs font-black flex items-center gap-1.5 shadow-sm"
                title="Conecte seu Google cadastrado para receber chamadas ao vivo de outros celulares"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                <span>Ativar Tempo Real</span>
              </button>
            )}

            {onRefreshCloudData && (
              <button
                type="button"
                onClick={handleManualCloudRefresh}
                disabled={isRefreshingCloud}
                className="h-9 px-3 rounded-lg bg-[#1D2125] hover:bg-[#252A30] disabled:opacity-60 border border-[#F59E0B]/45 text-[#FBBF24] text-xs font-black flex items-center gap-1.5 transition-all active:scale-95"
                title={
                  lastCloudSyncAt
                    ? `Atualizar chamados e agendamentos da nuvem (última sync: ${lastCloudSyncAt})`
                    : 'Atualizar chamados e agendamentos direto da nuvem'
                }
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingCloud ? 'animate-spin' : ''}`} />
                <span>{isRefreshingCloud ? 'Atualizando...' : 'Atualizar Nuvem'}</span>
              </button>
            )}

            {onOpenShareModal && (
              <button
                type="button"
                onClick={onOpenShareModal}
                className="h-9 px-3 rounded-lg bg-[#0C0D0E] border border-white/10 hover:border-[#F59E0B] text-xs font-bold text-[#F3F4F6] flex items-center gap-1.5 transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-[#F59E0B] hidden" />
                <span>Abrir no Celular</span>
              </button>
            )}

            {/* Notification Badge Bell */}
            <button
              onClick={() => setActiveTab('chamadas')}
              className="relative p-2 rounded-lg bg-[#0C0D0E] border border-white/10 hover:border-[#F59E0B] transition-colors"
              title="Notificações de Chamadas"
            >
              <Bell className="w-4 h-4 text-[#F59E0B]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-[#EF4444] text-white animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={onExit}
              className="h-9 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg transition-all"
            >
              <Eye className="w-4 h-4" />
              <span>Ver Site como Cliente</span>
            </button>
          </div>
        </div>
      </header>

      {/* QUICK KPI STRIP */}
      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
            <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Chamadas de Clientes</span>
            <strong className="text-xl font-black font-mono text-[#FBBF24]">
              {myNotifications.length} chamadas
            </strong>
            <span className="text-[10px] text-[#86efac] block mt-0.5">
              {unreadCount} pendentes de resposta
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
            <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Minha Agenda Total</span>
            <strong className="text-xl font-black font-mono text-[#F3F4F6]">
              {myAppointments.filter((a) => a.status === 'pending_approval' || a.status === 'confirmed' || a.status === 'in_progress').length} ativos
            </strong>
            <span className="text-[10px] text-[#F59E0B] block mt-0.5">
              {myPendingApprovalCount > 0
                ? `${myPendingApprovalCount} aguardando liberação`
                : myAppointments.filter((a) => a.status === 'in_progress').length > 0
                ? `${myAppointments.filter((a) => a.status === 'in_progress').length} em andamento agora`
                : 'Confirmados no sistema'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
            <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Minha Comissão Prevista</span>
            <strong className="text-xl font-black font-mono text-[#86efac]">
              {formatCurrencyBRL(myProjectedCommission)}
            </strong>
            <span className="text-[10px] text-[#9CA3AF] block mt-0.5">
              Sobre {formatCurrencyBRL(confirmedRevenue)}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#151719] border border-white/[0.08] shadow-md">
            <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Comissão Já Realizada</span>
            <strong className="text-xl font-black font-mono text-[#FBBF24]">
              {formatCurrencyBRL(myEarnedCommission)}
            </strong>
            <span className="text-[10px] text-[#86efac] block mt-0.5">
              {myAppointments.filter((a) => a.status === 'completed').length} cortes concluídos
            </span>
          </div>
        </div>
      </div>

      {/* MASTER PORTAL TABS */}
      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-4 sm:pt-6">
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 border-b border-white/[0.08] pb-3">
          {[
            { id: 'chamadas', label: 'Chamadas de Clientes', icon: Bell, badge: unreadCount },
            { id: 'agenda', label: 'Minha Agenda', icon: Calendar, badge: myAppointments.length },
            { id: 'clientes', label: 'Clientes da Barbearia', icon: Users, badge: blockedClients.length > 0 ? `${blockedClients.length} bloq.` : undefined, isRedBadge: blockedClients.length > 0 },
            { id: 'horarios', label: 'Meus Horários', icon: Clock },
            { id: 'financeiro', label: 'Comissões & Ganhos', icon: DollarSign }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center sm:justify-start gap-2 transition-all active:scale-95 ${
                  isActive
                    ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                    : 'bg-[#151719] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/[0.06]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (typeof tab.badge === 'string' || tab.badge > 0) && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      (tab as any).isRedBadge
                        ? 'bg-red-500 text-white font-bold'
                        : isActive ? 'bg-[#0C0D0E] text-[#F59E0B]' : 'bg-[#EF4444] text-white'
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

      {/* TAB CONTENTS */}
      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6">
        {/* TAB 1: NOTIFICAÇÕES DE CHAMADA / CLIENTES QUE MARCARAM HORÁRIO */}
        {activeTab === 'chamadas' && (
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#151719] p-4 rounded-2xl border border-white/[0.08]">
              <div>
                <h3 className="text-sm font-bold text-[#F3F4F6] flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#F59E0B]" />
                  <span>Chamadas de Clientes & Horários Marcados</span>
                </h3>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Toda vez que um cliente agenda com você, o sistema toca o som de chamada e dispara a notificação para o seu WhatsApp cadastrado.
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[11px] font-mono text-[#86efac] bg-[#142318] border border-[#25D366]/40 px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-bold">
                    <span className="w-2 h-2 rounded-full bg-[#25D366] animate-pulse" />
                    WhatsApp Cadastrado: {currentBarber.phone || '(21) 97425-6339'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onRefreshCloudData && (
                  <button
                    type="button"
                    onClick={handleManualCloudRefresh}
                    disabled={isRefreshingCloud}
                    className="px-3.5 py-2 rounded-lg bg-[#1D2125] hover:bg-[#25282c] disabled:opacity-60 text-xs font-black text-[#FBBF24] border border-[#F59E0B]/40 flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingCloud ? 'animate-spin' : ''}`} />
                    <span>{isRefreshingCloud ? 'Buscando...' : 'Atualizar Chamados'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    playNotificationChime();
                    notify('Som de chamada testado com sucesso!');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#1D2125] hover:bg-[#25282c] text-xs font-bold text-[#FBBF24] border border-[#F59E0B]/30 flex items-center gap-1.5 transition-colors"
                >
                  <Bell className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Testar Som de Chamada</span>
                </button>

                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="px-3.5 py-2 rounded-lg bg-[#0C0D0E] hover:bg-[#1D2125] text-xs font-semibold text-[#86efac] border border-[#86efac]/30"
                  >
                    Marcar todas lidas
                  </button>
                )}
              </div>
            </div>

            {myNotifications.length === 0 ? (
              <div className="p-12 text-center bg-[#151719] rounded-2xl border border-white/[0.06] text-[#9CA3AF] space-y-2">
                <Bell className="w-10 h-10 mx-auto text-[#F59E0B]/40" />
                <p className="font-bold text-sm text-[#F3F4F6]">Nenhuma chamada recebida ainda.</p>
                <p className="text-xs">Assim que um cliente agendar com seu perfil, a notificação com link para o WhatsApp aparecerá aqui instantaneamente.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {myNotifications.map((notif) => {
                  const matchingAppt = appointments.find((a) => a.id === notif.appointmentId);
                  const notifPaySummary = getWhatsAppPaymentSummaryLines(
                    matchingAppt || {
                      id: notif.appointmentId,
                      clientName: notif.clientName,
                      clientPhone: notif.clientPhone,
                      serviceName: notif.serviceName,
                      dateFormatted: notif.dateFormatted,
                      time: notif.time,
                      price: notif.price,
                      clientPaymentChoice: notif.clientPaymentChoice,
                    }
                  );

                  const cleanPhone = notif.clientPhone.replace(/\D/g, '');
                  const fullPhone = cleanPhone.length <= 11 ? `55${cleanPhone}` : cleanPhone;
                  const isPendingMatching = matchingAppt?.status === 'pending_approval';
                  const isConfirmedMatching = matchingAppt?.status === 'confirmed';
                  const replyMsg =
                    `Olá, ${notif.clientName}! Aqui é o ${currentBarber.name} da Barbearia IMPERADOR. ` +
                    `Recebi sua pré-reserva para ${notif.dateFormatted} às ${notif.time} (${notif.serviceName}). ` +
                    `Situação do pagamento: ${notifPaySummary.statusLabel}.`;
                  const whatsappLink =
                    isConfirmedMatching && matchingAppt
                      ? formatClientApprovalWhatsAppUrl(matchingAppt.clientPhone, matchingAppt)
                      : `https://wa.me/${fullPhone}?text=${encodeURIComponent(replyMsg)}`;

                  const isPartialNotif = notifPaySummary.isPartialPaid;
                  const isFullPaidNotif = notifPaySummary.isPaidDeclaration && !isPartialNotif;
                  const isUnconfirmedNotif = Boolean(
                    matchingAppt && matchingAppt.paymentStatus === 'pending' && matchingAppt.pixStatus !== 'paid'
                  );
                  const notifFeeAmt = matchingAppt ? resolveAppointmentFeeAmount(matchingAppt, pixConfig) : 0;
                  const notifHasSplitFee = Boolean(
                    matchingAppt && notifFeeAmt > 0 && notifFeeAmt < matchingAppt.price - 0.01
                  );
                  const notifVipValidation = validateAppointmentVipCoverage(
                    matchingAppt || {
                      id: notif.appointmentId,
                      clientName: notif.clientName,
                      clientPhone: notif.clientPhone,
                      serviceName: notif.serviceName,
                      date: notif.date,
                      status: 'pending_approval'
                    },
                    vipSubscribers,
                    appointments,
                    vipPlans
                  );

                  return (
                    <div
                      key={notif.id}
                      className={`p-4 rounded-xl border transition-all ${
                        isPendingMatching
                          ? 'bg-[#221A0E] border-[#F59E0B]/55 shadow-lg'
                          : !notif.read
                          ? 'bg-[#181d19] border-[#25D366]/40 shadow-lg'
                          : 'bg-[#151719] border-white/[0.06] opacity-80'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {!notif.read && (
                              <span className="w-2 h-2 rounded-full bg-[#25D366] animate-ping" />
                            )}
                            <strong className="text-sm font-bold text-[#F3F4F6]">
                              {notif.clientName}
                            </strong>
                            <span className="text-[11px] font-mono text-[#F59E0B] bg-[#F59E0B]/10 px-2 py-0.5 rounded">
                              {notif.time} · {notif.dateFormatted}
                            </span>
                            {isPendingMatching && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/40">
                                Aguardando Liberação
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[#9CA3AF]">
                            Serviço: <strong className="text-[#E3E2E3]">{notif.serviceName}</strong> · Valor:{' '}
                            <strong className="text-[#86efac]">{formatCurrencyBRL(notif.price)}</strong>
                          </p>
                          <span className="text-[10px] text-[#9CA3AF] font-mono block">
                            WhatsApp: {notif.clientPhone} · Reserva: #{notif.appointmentId}
                          </span>

                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            <VipValidationBadge validation={notifVipValidation} compact />
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                                notifPaySummary.isPaidDeclaration
                                  ? notifPaySummary.isPartialPaid
                                    ? 'text-[#FDE68A] bg-[#221A10] border-[#F59E0B]/40'
                                    : 'text-[#86efac] bg-[#142318] border-[#25D366]/40'
                                  : 'text-[#ffb4ab] bg-[#241315] border-red-400/35'
                              }`}
                            >
                              {notifPaySummary.statusLabel}
                              {!notifPaySummary.isVipFree &&
                                ` · Pago: ${formatCurrencyBRL(notifPaySummary.paidAmount)} · Falta: ${formatCurrencyBRL(notifPaySummary.remainingAmount)}`}
                            </span>
                          </div>

                          {matchingAppt && (
                            <div className="flex flex-wrap items-center gap-2 pt-1.5 mt-1 border-t border-white/[0.05]">
                              <span className="text-[10px] font-bold uppercase text-[#9CA3AF]">Dar Baixa no Pagamento:</span>
                              <div className="inline-flex flex-wrap items-center rounded-lg bg-[#0C0D0E] p-0.5 border border-white/10 gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleSetPaymentMode(matchingAppt.id, 'pending')}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all flex items-center gap-1 ${
                                    isUnconfirmedNotif
                                      ? 'bg-[#F59E0B] text-[#0C0D0E] font-black'
                                      : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                                  }`}
                                >
                                  <Clock className="w-3 h-3" />
                                  <span>Pendente</span>
                                </button>
                                {notifHasSplitFee && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetPaymentMode(matchingAppt.id, 'partial')}
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all flex items-center gap-1 ${
                                      isPartialNotif
                                        ? 'bg-[#FBBF24] text-[#0C0D0E] font-black'
                                        : 'text-[#FDE68A] hover:bg-white/5'
                                    }`}
                                  >
                                    <DollarSign className="w-3 h-3" />
                                    <span>Taxa ({formatCurrencyBRL(notifFeeAmt)})</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleSetPaymentMode(matchingAppt.id, 'paid')}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all flex items-center gap-1 ${
                                    isFullPaidNotif
                                      ? 'bg-[#25D366] text-[#0C0D0E] font-black'
                                      : 'text-[#86efac] hover:bg-white/5'
                                  }`}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Pago Tudo ({formatCurrencyBRL(matchingAppt.price)})</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isPendingMatching && matchingAppt && (
                            <>
                              {notifHasSplitFee && (
                                <button
                                  type="button"
                                  onClick={() => handleApproveWithPaymentMode(matchingAppt.id, 'fee')}
                                  className="h-9 px-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs flex items-center gap-1.5 shadow-md transition-transform active:scale-[0.98]"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Pago Taxa ({formatCurrencyBRL(notifFeeAmt)}) + Liberar</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleApproveWithPaymentMode(matchingAppt.id, 'full')}
                                className="h-9 px-3 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#052e16] font-black text-xs flex items-center gap-1.5 shadow-md transition-transform active:scale-[0.98]"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {notifHasSplitFee
                                    ? `Pago Tudo (${formatCurrencyBRL(matchingAppt.price)}) + Liberar`
                                    : 'Pago ✓ + Liberar'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApproveWithPaymentMode(matchingAppt.id, 'none')}
                                className="h-9 px-3 rounded-lg bg-[#1D2125] hover:bg-[#272c32] text-[#F3F4F6] border border-white/15 font-bold text-xs flex items-center gap-1.5"
                              >
                                <Unlock className="w-3.5 h-3.5 text-[#F59E0B]" />
                                <span>Só Liberar</span>
                              </button>
                            </>
                          )}

                          {/* Direct WhatsApp Call to Client */}
                          <a
                            href={whatsappLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-9 px-3.5 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md transition-transform active:scale-[0.98]"
                          >
                            <MessageCircle className="w-4 h-4 fill-current" />
                            <span>{isConfirmedMatching ? 'Confirmar Cliente (Zap)' : 'Responder no WhatsApp'}</span>
                          </a>

                          {!notif.read && (
                            <button
                              onClick={() => handleMarkAsRead(notif.id)}
                              className="h-9 px-3 rounded-lg bg-[#0C0D0E] hover:bg-[#1D2125] text-xs font-semibold text-[#9CA3AF] border border-white/10"
                            >
                              Marcar como Lida
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MINHA AGENDA & CLIENTES */}
        {activeTab === 'agenda' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#151719] p-4 rounded-2xl border border-white/[0.08]">
              <div>
                <h3 className="text-sm font-bold text-[#F3F4F6] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#F59E0B]" />
                  <span>Agenda de Atendimentos de {currentBarber.name}</span>
                </h3>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Visualize horários marcados exclusivamente com seu perfil e gerencie o status de cada corte.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onRefreshCloudData && (
                  <button
                    type="button"
                    onClick={handleManualCloudRefresh}
                    disabled={isRefreshingCloud}
                    className="h-8 px-3 rounded-lg bg-[#1D2125] hover:bg-[#252A30] disabled:opacity-60 border border-[#F59E0B]/40 text-[#FBBF24] text-xs font-black flex items-center gap-1.5 transition-all active:scale-95"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingCloud ? 'animate-spin' : ''}`} />
                    <span>{isRefreshingCloud ? 'Atualizando...' : 'Atualizar'}</span>
                  </button>
                )}

                <div className="flex items-center gap-1 bg-[#0C0D0E] p-1 rounded-lg border border-white/10 overflow-x-auto">
                  {(['all', 'pending_approval', 'today', 'upcoming'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setDateFilter(filter)}
                      className={`px-3 py-1 rounded text-[11px] font-bold transition-all whitespace-nowrap ${
                        dateFilter === filter ? 'bg-[#F59E0B] text-[#0C0D0E]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      {filter === 'all'
                        ? 'Todos'
                        : filter === 'pending_approval'
                        ? `Aguardando (${myPendingApprovalCount})`
                        : filter === 'today'
                        ? 'Hoje'
                        : 'Futuros'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredMyAppointments.length === 0 ? (
              <div className="p-12 text-center bg-[#151719] rounded-2xl border border-white/[0.06] text-[#9CA3AF]">
                <Calendar className="w-10 h-10 mx-auto text-[#F59E0B]/40 mb-2" />
                <p className="font-bold text-sm text-[#F3F4F6]">Nenhum horário agendado nesta visão.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMyAppointments.map((appt) => {
                  const cleanPhone = appt.clientPhone.replace(/\D/g, '');
                  const fullPhone = cleanPhone.length <= 11 ? `55${cleanPhone}` : cleanPhone;
                  const isPendingApproval = appt.status === 'pending_approval';
                  const zapMsg = `Olá ${appt.clientName}, tudo pronto para nosso atendimento na Barbearia IMPERADOR às ${appt.time}?`;
                  const zapUrl =
                    appt.status === 'confirmed'
                      ? formatClientApprovalWhatsAppUrl(appt.clientPhone, appt)
                      : `https://wa.me/${fullPhone}?text=${encodeURIComponent(zapMsg)}`;

                  const paySummary = getWhatsAppPaymentSummaryLines(appt);
                  const feeAmt = resolveAppointmentFeeAmount(appt, pixConfig);
                  const hasSplitFeeOption = feeAmt > 0 && feeAmt < appt.price - 0.01;
                  const isPartialPaid = paySummary.isPartialPaid;
                  const isFullPaid = paySummary.isPaidDeclaration && !isPartialPaid;
                  const isUnconfirmedPaid = appt.paymentStatus === 'pending' && appt.pixStatus !== 'paid';
                  const vipValidation = validateAppointmentVipCoverage(
                    appt,
                    vipSubscribers,
                    appointments,
                    vipPlans
                  );

                  return (
                    <div
                      key={appt.id}
                      className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                        isPendingApproval
                          ? 'bg-[#1E180E] border-[#F59E0B]/60'
                          : vipValidation.hasActivePlan && vipValidation.coverageStatus === 'included'
                          ? 'bg-[#151719] border-[#F59E0B]/40 hover:border-[#F59E0B]/70'
                          : 'bg-[#151719] border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm font-bold text-[#F3F4F6]">{appt.clientName}</strong>
                          <span className="font-mono text-[11px] text-[#FBBF24] bg-[#F59E0B]/10 px-2 py-0.5 rounded">
                            {appt.dateFormatted} às {appt.time}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-sm flex items-center gap-1 ${
                              appt.status === 'completed'
                                ? 'bg-[#86efac]/15 text-[#86efac]'
                                : appt.status === 'cancelled'
                                ? 'bg-[#ffb4ab]/15 text-[#ffb4ab]'
                                : appt.status === 'in_progress'
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                                : isPendingApproval
                                ? 'bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/50'
                                : 'bg-[#25D366]/15 text-[#86efac]'
                            }`}
                          >
                            {appt.status === 'in_progress' && (
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-ping" />
                            )}
                            {isPendingApproval && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] animate-pulse" />
                            )}
                            <span>
                              {appt.status === 'completed'
                                ? 'Concluído'
                                : appt.status === 'cancelled'
                                ? 'Cancelado'
                                : appt.status === 'in_progress'
                                ? 'Em Andamento'
                                : isPendingApproval
                                ? 'Aguardando Liberação'
                                : 'Confirmado'}
                            </span>
                          </span>
                        </div>

                        <p className="text-xs text-[#9CA3AF]">
                          Serviço: <strong className="text-[#E3E2E3]">{appt.serviceName}</strong> · Valor:{' '}
                          <strong className={vipValidation.coverageStatus === 'included' ? 'line-through text-[#6B7280]' : 'text-[#86efac]'}>
                            {formatCurrencyBRL(appt.price)}
                          </strong>
                          {vipValidation.coverageStatus === 'included' && (
                            <strong className="text-[#86efac] ml-1.5">Incluso no VIP</strong>
                          )}
                          {' '}· Duração: {appt.durationMinutes} min
                        </p>

                        {/* Visual VIP Plan Active Validation Card */}
                        <VipValidationBadge validation={vipValidation} />

                        {appt.clientNotes && (
                          <p className="text-[11px] text-[#FBBF24] italic">
                            Observações: {appt.clientNotes}
                          </p>
                        )}

                        {/* Interactive Payment Status Selector (Pendente | Taxa | Pago Tudo) */}
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06] mt-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                            Pagamento da Visita:
                          </span>
                          <div className="inline-flex flex-wrap items-center rounded-lg bg-[#0C0D0E] p-0.5 border border-white/10 shadow-inner gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleSetPaymentMode(appt.id, 'pending')}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1.5 ${
                                isUnconfirmedPaid
                                  ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-sm font-black'
                                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                              }`}
                              title="Marcar como Pagamento Pendente"
                            >
                              <Clock className="w-3 h-3" />
                              <span>Pendente</span>
                            </button>
                            {hasSplitFeeOption && (
                              <button
                                type="button"
                                onClick={() => handleSetPaymentMode(appt.id, 'partial')}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1.5 ${
                                  isPartialPaid
                                    ? 'bg-[#FBBF24] text-[#0C0D0E] shadow-sm font-black'
                                    : 'text-[#FDE68A] hover:bg-white/5'
                                }`}
                                title={`Confirmar somente a taxa de ${formatCurrencyBRL(feeAmt)} e manter o serviço para pagar`}
                              >
                                <DollarSign className="w-3 h-3" />
                                <span>Taxa ({formatCurrencyBRL(feeAmt)})</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSetPaymentMode(appt.id, 'paid')}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1.5 ${
                                isFullPaid
                                  ? 'bg-[#25D366] text-[#0C0D0E] shadow-sm font-black'
                                  : 'text-[#86efac] hover:bg-white/5'
                              }`}
                              title="Marcar como Pago Todo o Serviço"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Pago Tudo ({formatCurrencyBRL(appt.price)})</span>
                            </button>
                          </div>

                          {isPartialPaid && !paySummary.isVipFree && (
                            <span className="text-[10px] font-bold text-[#FDE68A] bg-[#221A10] border border-[#F59E0B]/40 px-2 py-0.5 rounded tabular-nums">
                              Taxa paga: {formatCurrencyBRL(paySummary.paidAmount)} · Falta pagar {formatCurrencyBRL(paySummary.remainingAmount)}
                            </span>
                          )}
                          {isFullPaid && (
                            <span className="text-[10px] font-bold text-[#86efac] bg-[#142318] border border-[#25D366]/35 px-2 py-0.5 rounded">
                              Pago Todo o Serviço ✓
                            </span>
                          )}
                          {appt.paymentMethod === 'presencial' && (
                            <span className="text-[10px] text-[#9CA3AF] bg-white/5 border border-white/10 px-2 py-0.5 rounded">
                              Presencial (Balcão)
                            </span>
                          )}
                          {isUnconfirmedPaid && appt.clientPaymentChoice === 'paid_with_receipt' && (
                            <span className="text-[10px] font-bold text-[#86efac] bg-[#142318] border border-[#25D366]/40 px-2 py-0.5 rounded">
                              ⚡ Pix Pago informado ({appt.paymentType === 'sinal' ? `Taxa ${formatCurrencyBRL(feeAmt)}` : 'Todo Serviço'}) · Conferir no Zap
                            </span>
                          )}
                          {isUnconfirmedPaid && appt.clientPaymentChoice === 'not_paid' && (
                            <span className="text-[10px] font-bold text-[#FDE68A] bg-[#221A10] border border-[#F59E0B]/35 px-2 py-0.5 rounded">
                              ⏳ Cliente informou: Ainda Não Pago
                            </span>
                          )}
                        </div>

                        {/* Service Result Photos attached by Barber (visible in Client Profile) */}
                        <div className="pt-2 border-t border-white/[0.06] mt-2 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1">
                              <Camera className="w-3 h-3 text-[#F59E0B]" />
                              <span>Fotos p/ Perfil do Cliente ({appt.resultPhotos?.length || 0})</span>
                            </span>
                            <label className="cursor-pointer px-2.5 py-1 rounded-md bg-[#1D2125] hover:bg-[#272b30] border border-[#F59E0B]/30 text-[#FBBF24] text-[10px] font-bold flex items-center gap-1 transition-colors">
                              <Camera className="w-3 h-3" />
                              <span>Anexar Foto do Corte</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    handleAttachServicePhoto(appt.id, file);
                                    e.target.value = '';
                                  }
                                }}
                              />
                            </label>
                          </div>

                          {appt.resultPhotos && appt.resultPhotos.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {appt.resultPhotos.map((photoUrl, idx) => (
                                <div
                                  key={idx}
                                  className="relative w-14 h-14 rounded-lg overflow-hidden border border-white/15 group"
                                >
                                  <img
                                    src={photoUrl}
                                    alt={`Foto ${idx + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveServicePhoto(appt.id, idx)}
                                    title="Remover foto"
                                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center opacity-85 hover:opacity-100"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 sm:pt-0">
                        {isPendingApproval && (
                          <>
                            {hasSplitFeeOption && (
                              <button
                                type="button"
                                onClick={() => handleApproveWithPaymentMode(appt.id, 'fee')}
                                className="h-9 px-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs flex items-center gap-1.5"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Pago Taxa ({formatCurrencyBRL(feeAmt)}) + Liberar</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleApproveWithPaymentMode(appt.id, 'full')}
                              className="h-9 px-3 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#052e16] font-black text-xs flex items-center gap-1.5"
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
                              className="h-9 px-3 rounded-lg bg-[#1D2125] hover:bg-[#272c32] text-[#F3F4F6] border border-white/15 font-bold text-xs flex items-center gap-1.5"
                            >
                              <Unlock className="w-3.5 h-3.5 text-[#F59E0B]" />
                              <span>Só Liberar (Local)</span>
                            </button>
                          </>
                        )}

                        <a
                          href={zapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-9 px-3 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#0C0D0E] font-bold text-xs flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5 fill-current" />
                          <span>{appt.status === 'confirmed' ? 'Confirmar Cliente (Zap)' : 'WhatsApp'}</span>
                        </a>

                        {appt.status === 'confirmed' && (
                          <button
                            onClick={() => handleToggleStatus(appt.id, 'in_progress')}
                            className="h-9 px-3 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/40 font-bold text-xs flex items-center gap-1"
                          >
                            <Scissors className="w-3.5 h-3.5" />
                            <span>Em Andamento</span>
                          </button>
                        )}

                        {appt.status !== 'completed' && appt.status !== 'cancelled' && !isPendingApproval && (
                          <button
                            onClick={() => handleToggleStatus(appt.id, 'completed')}
                            className="h-9 px-3 rounded-lg bg-[#142318] hover:bg-[#1e3424] text-[#86efac] border border-[#86efac]/30 font-bold text-xs flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Concluir</span>
                          </button>
                        )}

                        {(isPendingApproval || appt.status === 'confirmed' || appt.status === 'in_progress') && (
                          <button
                            onClick={() => handleToggleStatus(appt.id, 'cancelled')}
                            className="h-9 px-2.5 rounded-lg bg-[#0C0D0E] hover:bg-[#201515] text-[#ffb4ab] border border-white/10 text-xs font-bold"
                          >
                            {isPendingApproval ? 'Cancelar e Liberar Vaga' : 'Cancelar'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MEUS HORÁRIOS & ESCALA PESSOAL */}
        {activeTab === 'horarios' && (
          <div className="space-y-4">
            <div className="bg-[#151719] p-4 rounded-2xl border border-white/[0.08] space-y-2">
              <h3 className="text-sm font-bold text-[#F3F4F6] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#F59E0B]" />
                <span>Gestão da Sua Escala Pessoal de Horários</span>
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Precisa de uma pausa, almoço ou intervalo para curso? Clique no horário para bloquear ou liberar exclusivamente na sua cadeira.
              </p>

              <div className="pt-2 max-w-xs text-xs">
                <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                  Selecione a Data:
                </label>
                <input
                  type="date"
                  value={selectedBlockDate}
                  onChange={(e) => setSelectedBlockDate(e.target.value)}
                  className="w-full h-9 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] font-mono text-xs focus:border-[#F59E0B] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[#F3F4F6]">
                Horários para {selectedBlockDate}:
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                {baseTimeSlots.map((time) => {
                  const isBlocked = blockedSlots.some(
                    (b) => b.date === selectedBlockDate && b.time === time && (b.barberId === currentBarber.id || b.barberId === 'all')
                  );
                  const activeAppt = myAppointments.find(
                    (a) =>
                      a.date === selectedBlockDate &&
                      a.time === time &&
                      (a.status === 'pending_approval' || a.status === 'confirmed' || a.status === 'in_progress')
                  );
                  const isCloudBooked = bookedSlotKeys.some((key) => {
                    const [bId, bDate, bTime] = key.split('|');
                    return (
                      bDate === selectedBlockDate &&
                      bTime === time &&
                      (bId === currentBarber.id || bId === 'any-master' || bId === 'any-barber')
                    );
                  });
                  const isBooked = Boolean(activeAppt) || isCloudBooked;
                  const isInProgress = activeAppt?.status === 'in_progress';

                  return (
                    <button
                      key={time}
                      type="button"
                      disabled={isBooked}
                      onClick={() => handleTogglePersonalBlock(time, isBlocked)}
                      className={`p-3 rounded-xl border text-center transition-all ${
                        isInProgress
                          ? 'bg-[#111922] border-sky-400/60 text-sky-300 cursor-not-allowed'
                          : isBooked
                          ? 'bg-[#2A2016] border-[#F59E0B]/50 cursor-not-allowed opacity-90'
                          : isBlocked
                          ? 'bg-[#201515] border-[#ffb4ab]/40 text-[#ffb4ab]'
                          : 'bg-[#151719] hover:bg-[#1A1D20] border-white/10 text-[#86efac]'
                      }`}
                    >
                      <span className="text-sm font-black font-mono block">{time}</span>
                      <span className="text-[9px] uppercase font-bold mt-1 block">
                        {isInProgress ? 'Em Andamento' : isBooked ? 'Ocupado' : isBlocked ? 'Não Trabalha' : 'Livre'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: COMISSÕES & GANHOS FINANCEIROS */}
        {activeTab === 'financeiro' && (
          <div className="space-y-6">
            <div className="bg-[#151719] p-6 rounded-2xl border border-white/[0.08] shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-[#86efac]" />
                    <span>Extrato de Comissões de {currentBarber.name}</span>
                  </h3>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    Seu percentual acordado é de <strong>{currentBarber.commissionRate || 50}%</strong> sobre o valor de cada serviço realizado.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#86efac] bg-[#86efac]/10 px-3 py-1 rounded-full border border-[#86efac]/20">
                  {currentBarber.commissionRate || 50}% Comissão
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#0C0D0E] p-4 rounded-xl border border-white/5">
                  <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Faturamento Bruto</span>
                  <span className="text-2xl font-black font-mono text-[#F3F4F6] block mt-1">
                    {formatCurrencyBRL(completedRevenue + confirmedRevenue)}
                  </span>
                  <span className="text-[10px] text-[#9CA3AF]">Total dos seus clientes</span>
                </div>

                <div className="bg-[#0C0D0E] p-4 rounded-xl border border-white/5">
                  <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Comissão Já Liberada</span>
                  <span className="text-2xl font-black font-mono text-[#86efac] block mt-1">
                    {formatCurrencyBRL(myEarnedCommission)}
                  </span>
                  <span className="text-[10px] text-[#86efac]">Pronto para repasse</span>
                </div>

                <div className="bg-[#0C0D0E] p-4 rounded-xl border border-white/5">
                  <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">A Receber (Previsão)</span>
                  <span className="text-2xl font-black font-mono text-[#FBBF24] block mt-1">
                    {formatCurrencyBRL(myProjectedCommission)}
                  </span>
                  <span className="text-[10px] text-[#FBBF24]">Após realizar os cortes</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: CLIENTES DA BARBEARIA & HISTÓRICO/BLOQUEIOS */}
        {activeTab === 'clientes' && (
          <ClientsTab
            appointments={appointments}
            blockedClients={blockedClients}
            onUpdateBlockedClients={onUpdateBlockedClients || (() => {})}
            currentOperatorName={currentBarber.name}
            userRole="barber"
            vipSubscribers={vipSubscribers}
            onUpdateVipSubscribers={onUpdateVipSubscribers}
            vipPlans={vipPlans}
            registeredClients={registeredClients}
            galleryItems={galleryItems}
            onAddGalleryItem={onAddGalleryItem}
            onUpdateAppointments={onUpdateAppointments}
            onSendClientPhoto={onSendClientPhoto}
          />
        )}
      </div>
    </div>
  );
};
