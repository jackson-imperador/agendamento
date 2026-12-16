import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Scissors,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Users,
  Lock,
  Ban,
  ChevronRight,
  MessageCircle,
  CreditCard
} from 'lucide-react';
import { Appointment, Barber, BlockedSlot, ClientUser } from '../types';
import {
  formatCurrencyBRL,
  generateDatesList,
  computeSlotAvailability,
  computeAnyBarberSlotAvailability,
  countClientsAhead,
  DEFAULT_BASE_TIME_SLOTS,
  formatBarberWhatsAppUrl,
  getWhatsAppPaymentSummaryLines
} from '../utils/formatters';
import { phonesMatch } from '../utils/vipValidation';

interface AppointmentsScreenProps {
  appointments: Appointment[];
  currentUser?: ClientUser | null;
  onCancelAppointment: (id: string) => void;
  onRebookAppointment: (appointment: Appointment) => void;
  onNewBookingClick: () => void;
  barbers?: Barber[];
  blockedSlots?: BlockedSlot[];
  baseTimeSlots?: string[];
  onBookSlot?: (barberId: string, date: string, time: string) => void;
  shopWhatsApp?: string;
  whatsappDestination?: 'owner' | 'barber' | 'both';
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

export const AppointmentsScreen: React.FC<AppointmentsScreenProps> = ({
  appointments,
  currentUser,
  onCancelAppointment,
  onRebookAppointment,
  onNewBookingClick,
  barbers = [],
  blockedSlots = [],
  baseTimeSlots = DEFAULT_BASE_TIME_SLOTS,
  onBookSlot,
  shopWhatsApp = '(21) 97425-6339',
  whatsappDestination = 'barber',
  onRefreshCloudData,
  isRefreshingCloud = false,
  lastCloudSyncAt = null
}) => {
  const [activeTab, setActiveTab] = useState<'live' | 'upcoming' | 'history'>('live');
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  const handleRefreshNow = async () => {
    if (!onRefreshCloudData) return;
    const res = await onRefreshCloudData();
    if (res.ok) {
      setRefreshNotice(`Atualizado da nuvem às ${res.syncedAt}`);
    } else {
      setRefreshNotice(res.error || 'Não foi possível atualizar agora.');
    }
    setTimeout(() => setRefreshNotice(null), 3200);
  };

  const datesList = useMemo(() => generateDatesList(), []);
  const [selectedDate, setSelectedDate] = useState<string>(datesList[0]?.dateStr || '');
  const [selectedBarberId, setSelectedBarberId] = useState<string>(barbers[0]?.id || 'all');
  const hasManuallySelectedDateRef = React.useRef<boolean>(false);
  const barberIds = useMemo(() => barbers.map((b) => b.id), [barbers]);

  const personalAppointments = useMemo(() => {
    if (!currentUser) return [];
    const cleanName = currentUser.name.trim().toLowerCase();
    return appointments.filter((a) => {
      const phoneOk = Boolean(currentUser.phone && a.clientPhone && phonesMatch(a.clientPhone, currentUser.phone));
      const nameOk = Boolean(cleanName && a.clientName.trim().toLowerCase() === cleanName);
      return phoneOk || nameOk;
    });
  }, [appointments, currentUser]);

  const upcomingAppointments = personalAppointments.filter(
    (a) => a.status === 'pending_approval' || a.status === 'confirmed' || a.status === 'in_progress'
  );
  const pastAppointments = personalAppointments.filter(
    (a) => a.status !== 'pending_approval' && a.status !== 'confirmed' && a.status !== 'in_progress'
  );

  // Live slot availability for the selected date & barber
  const computedSlots = useMemo(() => {
    if (selectedBarberId === 'all') {
      return computeAnyBarberSlotAvailability(
        baseTimeSlots,
        selectedDate,
        barberIds,
        appointments,
        blockedSlots
      );
    }
    return computeSlotAvailability(
      baseTimeSlots,
      selectedDate,
      selectedBarberId,
      appointments,
      blockedSlots
    );
  }, [baseTimeSlots, selectedDate, selectedBarberId, barberIds, appointments, blockedSlots]);

  const dateStatusMap = useMemo(() => {
    const map: Record<string, { availableCount: number; level: 'free' | 'partial' | 'full' | 'closed' }> = {};
    const totalSlots = Math.max(1, baseTimeSlots.length);

    datesList.forEach((d) => {
      const slotsForDay =
        selectedBarberId === 'all'
          ? computeAnyBarberSlotAvailability(baseTimeSlots, d.dateStr, barberIds, appointments, blockedSlots)
          : computeSlotAvailability(baseTimeSlots, d.dateStr, selectedBarberId, appointments, blockedSlots);

      let availableCount = 0;
      let bookedCount = 0;
      let blockedCount = 0;

      for (const s of slotsForDay) {
        if (s.status === 'available') availableCount++;
        else if (s.status === 'booked' || s.status === 'in_progress') bookedCount++;
        else if (s.status === 'blocked') blockedCount++;
      }

      let level: 'free' | 'partial' | 'full' | 'closed' = 'free';
      if (availableCount === 0) {
        level = blockedCount >= totalSlots || bookedCount === 0 ? 'closed' : 'full';
      } else if (bookedCount > 0 || blockedCount > 0) {
        level = 'partial';
      }

      map[d.dateStr] = { availableCount, level };
    });

    return map;
  }, [datesList, baseTimeSlots, selectedBarberId, barberIds, appointments, blockedSlots]);

  React.useEffect(() => {
    if (hasManuallySelectedDateRef.current) return;
    const currentStatus = dateStatusMap[selectedDate];
    if (currentStatus && currentStatus.availableCount > 0) return;
    const firstOpen = datesList.find((d) => (dateStatusMap[d.dateStr]?.availableCount ?? 0) > 0);
    if (firstOpen && firstOpen.dateStr !== selectedDate) {
      setSelectedDate(firstOpen.dateStr);
    }
  }, [datesList, dateStatusMap, selectedDate]);

  const slotSummary = useMemo(() => {
    const available = computedSlots.filter((s) => s.status === 'available').length;
    const inProgress = computedSlots.filter((s) => s.status === 'in_progress').length;
    const booked = computedSlots.filter((s) => s.status === 'booked').length;
    const blocked = computedSlots.filter((s) => s.status === 'blocked').length;
    return { available, inProgress, booked, blocked };
  }, [computedSlots]);

  const activeQueueCount = useMemo(() => {
    return appointments.filter((a) => {
      const isActive = a.status === 'pending_approval' || a.status === 'confirmed' || a.status === 'in_progress';
      const matchesDate = a.date === selectedDate;
      const matchesBarber =
        selectedBarberId === 'all' || a.barberId === 'any-master' || a.barberId === selectedBarberId;
      return isActive && matchesDate && matchesBarber;
    }).length;
  }, [appointments, selectedDate, selectedBarberId]);

  const selectedBarberObj = barbers.find((b) => b.id === selectedBarberId);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6 pb-12">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.06] pb-4">
        <div>
          <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B]">
            Transparência de Fila & Agenda
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#F3F4F6]">
            Horários & Agendamentos
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {onRefreshCloudData && (
            <button
              type="button"
              onClick={handleRefreshNow}
              disabled={isRefreshingCloud}
              className="h-10 px-3.5 rounded-md bg-[#151719] hover:bg-[#1D2125] disabled:opacity-60 border border-[#F59E0B]/40 text-[#FBBF24] font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95"
              title={lastCloudSyncAt ? `Última atualização: ${lastCloudSyncAt}` : 'Atualizar horários e status da nuvem'}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingCloud ? 'animate-spin' : ''}`} />
              <span>{isRefreshingCloud ? 'Atualizando...' : 'Atualizar Nuvem'}</span>
            </button>
          )}
          <button
            onClick={onNewBookingClick}
            className="h-10 px-4 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider transition-all shadow-[0_2px_12px_rgba(245,158,11,0.2)]"
          >
            + Novo Agendamento
          </button>
        </div>
      </div>

      {refreshNotice && (
        <div className="px-3.5 py-2 rounded-lg bg-[#142318] border border-[#25D366]/40 text-[#86efac] text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{refreshNotice}</span>
        </div>
      )}

      {/* Tabs Filter */}
      <div className="flex items-center gap-2 border-b border-white/[0.08] pb-1 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('live')}
          className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold border-b-2 transition-all whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'live'
              ? 'border-[#F59E0B] text-[#F59E0B]'
              : 'border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Horários & Fila ao Vivo</span>
        </button>

        <button
          onClick={() => setActiveTab('upcoming')}
          className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'upcoming'
              ? 'border-[#F59E0B] text-[#F59E0B]'
              : 'border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]'
          }`}
        >
          Meus Agendamentos ({upcomingAppointments.length})
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`pb-2.5 px-3 text-xs sm:text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'history'
              ? 'border-[#F59E0B] text-[#F59E0B]'
              : 'border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]'
          }`}
        >
          Histórico ({pastAppointments.length})
        </button>
      </div>

      {/* TAB 1: HORÁRIOS & FILA AO VIVO (PARA O CLIENTE VER LIVRES, OCUPADOS, EM ANDAMENTO E FOLGAS) */}
      {activeTab === 'live' && (
        <div className="space-y-5">
          {/* Live Queue Summary Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#151719] border border-[#F59E0B]/30 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#F3F4F6] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#F59E0B]" />
                  <span>Veja os Horários Livres, Ocupados e Pausas</span>
                </h2>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Confira em tempo real quantos clientes estão na frente e quais horários estão vagos ou sem atendimento antes de vir à barbearia.
                </p>
              </div>

              <div className="px-3.5 py-2 rounded-xl bg-[#0C0D0E] border border-white/10 text-xs shrink-0">
                <span className="text-[#9CA3AF] block text-[10px] uppercase font-bold">
                  Movimento neste dia:
                </span>
                <strong className="text-[#FBBF24] font-mono text-sm">
                  {activeQueueCount} {activeQueueCount === 1 ? 'cliente agendado/atendendo' : 'clientes agendados/atendendo'}
                </strong>
              </div>
            </div>

            {/* 4-column status counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                <span className="text-[10px] font-bold uppercase text-emerald-300 block">Livres / Vagos</span>
                <strong className="text-lg font-black font-mono text-emerald-300">{slotSummary.available}</strong>
                <span className="text-[10px] text-emerald-200/70 block">Prontos p/ agendar</span>
              </div>
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-400/30">
                <span className="text-[10px] font-bold uppercase text-sky-300 block flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-ping" />
                  Em Andamento
                </span>
                <strong className="text-lg font-black font-mono text-sky-300">{slotSummary.inProgress}</strong>
                <span className="text-[10px] text-sky-200/70 block">Na cadeira agora</span>
              </div>
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <span className="text-[10px] font-bold uppercase text-amber-300 block">Ocupados</span>
                <strong className="text-lg font-black font-mono text-amber-300">{slotSummary.booked}</strong>
                <span className="text-[10px] text-amber-200/70 block">Clientes na fila</span>
              </div>
              <div className="p-3 rounded-xl bg-[#201515] border border-[#ffb4ab]/30">
                <span className="text-[10px] font-bold uppercase text-[#ffb4ab] block">Não Trabalha</span>
                <strong className="text-lg font-black font-mono text-[#ffb4ab]">{slotSummary.blocked}</strong>
                <span className="text-[10px] text-[#ffb4ab]/70 block">Pausa / Indisponível</span>
              </div>
            </div>
          </div>

          {/* Date Selector */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block">
              1. Escolha o Dia
            </label>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {datesList.map((d) => {
                const isSelected = selectedDate === d.dateStr;
                const dStatus = dateStatusMap[d.dateStr];
                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => {
                      hasManuallySelectedDateRef.current = true;
                      setSelectedDate(d.dateStr);
                    }}
                    className={`min-w-[82px] py-2 px-3 rounded-xl flex flex-col items-center justify-center transition-all border shrink-0 ${
                      isSelected
                        ? 'bg-[#1D2125] border-[#F59E0B] text-[#F3F4F6] shadow-[0_4px_16px_rgba(245,158,11,0.2)]'
                        : dStatus?.level === 'closed'
                        ? 'bg-[#121214] hover:bg-[#17171a] border-white/[0.04] text-[#6B7280] opacity-75'
                        : 'bg-[#151719] hover:bg-[#1a1d20] border-white/[0.07] text-[#9CA3AF]'
                    }`}
                  >
                    <span className={`text-[10px] font-bold uppercase ${isSelected ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'}`}>
                      {d.dayOfWeek}
                    </span>
                    <span className="text-base font-extrabold font-mono">{d.dayNum}</span>
                    {d.isToday && (
                      <span className="text-[9px] text-[#FBBF24] font-semibold">Hoje</span>
                    )}
                    <span
                      className={`mt-1 text-[8px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                        dStatus?.level === 'closed'
                          ? 'bg-[#201515] text-[#ffb4ab]'
                          : dStatus?.level === 'full'
                          ? 'bg-red-500/20 text-red-300'
                          : dStatus?.level === 'partial'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {dStatus?.level === 'closed'
                        ? 'Fechado'
                        : dStatus?.level === 'full'
                        ? 'Lotado'
                        : dStatus?.level === 'partial'
                        ? 'Parcial'
                        : 'Livre'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Barber Selector */}
          {barbers.length > 0 && (
            <div className="space-y-2">
              <label className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block">
                2. Escolha o Barbeiro para ver a cadeira dele
              </label>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setSelectedBarberId('all')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 ${
                    selectedBarberId === 'all'
                      ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#F59E0B]'
                      : 'bg-[#151719] text-[#9CA3AF] border-white/10 hover:text-[#F3F4F6]'
                  }`}
                >
                  Todos os Barbeiros
                </button>
                {barbers.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBarberId(b.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 flex items-center gap-2 ${
                      selectedBarberId === b.id
                        ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#F59E0B]'
                        : 'bg-[#151719] text-[#F3F4F6] border-white/10 hover:border-[#F59E0B]/40'
                    }`}
                  >
                    <img
                      src={b.photoUrl}
                      alt={b.name}
                      className="w-5 h-5 rounded-full object-cover object-top"
                    />
                    <span>{b.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Slots Grid */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F3F4F6]">
                Quadro de Horários — {selectedBarberObj ? selectedBarberObj.name : 'Visão Geral da Barbearia'}
              </span>
              <span className="text-[11px] text-[#9CA3AF] hidden sm:inline">
                Toque em um horário livre para agendar
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {computedSlots.map((slot) => {
                const queueInfo = countClientsAhead(
                  appointments,
                  selectedDate,
                  slot.time,
                  selectedBarberId
                );

                if (slot.status === 'in_progress') {
                  return (
                    <div
                      key={slot.time}
                      className="p-3 rounded-xl bg-[#0f1924] border border-sky-400/50 text-left space-y-1 shadow-[0_0_15px_rgba(56,189,248,0.12)]"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-sm font-black font-mono text-sky-300">{slot.time}</strong>
                        <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
                      </div>
                      <span className="text-[10px] font-bold uppercase text-sky-300 block">
                        Em Andamento
                      </span>
                      <span className="text-[10px] text-sky-200/75 block leading-tight">
                        Cliente na cadeira agora
                      </span>
                    </div>
                  );
                }

                if (slot.status === 'booked') {
                  return (
                    <div
                      key={slot.time}
                      className="p-3 rounded-xl bg-[#1c1610] border border-[#F59E0B]/35 text-left space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-sm font-black font-mono text-[#FBBF24] line-through">
                          {slot.time}
                        </strong>
                        <Lock className="w-3.5 h-3.5 text-[#F59E0B]" />
                      </div>
                      <span className="text-[10px] font-bold uppercase text-[#F59E0B] block">
                        Ocupado
                      </span>
                      <span className="text-[10px] text-[#9CA3AF] block leading-tight">
                        1 cliente agendado
                      </span>
                    </div>
                  );
                }

                if (slot.status === 'blocked') {
                  return (
                    <div
                      key={slot.time}
                      className="p-3 rounded-xl bg-[#1a1214] border border-[#ffb4ab]/25 text-left space-y-1 opacity-85"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-sm font-black font-mono text-[#ffb4ab]/70 line-through">
                          {slot.time}
                        </strong>
                        <Ban className="w-3.5 h-3.5 text-[#ffb4ab]/70" />
                      </div>
                      <span className="text-[10px] font-bold uppercase text-[#ffb4ab] block">
                        Não Trabalha
                      </span>
                      <span className="text-[10px] text-[#ffb4ab]/70 block truncate">
                        {slot.blockReason || 'Folga / Pausa'}
                      </span>
                    </div>
                  );
                }

                // Available slot
                return (
                  <button
                    key={slot.time}
                    type="button"
                    onClick={() => {
                      if (onBookSlot) {
                        onBookSlot(
                          selectedBarberId === 'all' ? (barbers[0]?.id || 'rodrigo-santos') : selectedBarberId,
                          selectedDate,
                          slot.time
                        );
                      } else {
                        onNewBookingClick();
                      }
                    }}
                    className="p-3 rounded-xl bg-[#151719] hover:bg-[#1a221d] border border-emerald-500/25 hover:border-emerald-400 text-left space-y-1 transition-all group active:scale-95"
                  >
                    <div className="flex items-center justify-between">
                      <strong className="text-sm font-black font-mono text-[#F3F4F6] group-hover:text-emerald-300">
                        {slot.time}
                      </strong>
                      <ChevronRight className="w-3.5 h-3.5 text-emerald-400 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <span className="text-[10px] font-bold uppercase text-emerald-400 block">
                      Livre / Vago
                    </span>
                    <span className="text-[10px] text-[#9CA3AF] block leading-tight">
                      {queueInfo.totalAhead === 0
                        ? 'Sem fila à frente'
                        : `${queueInfo.totalAhead} ${queueInfo.totalAhead === 1 ? 'cliente à frente' : 'clientes à frente'}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Upcoming */}
      {activeTab === 'upcoming' && (
        <div className="space-y-4">
          {onRefreshCloudData && (
            <div className="flex items-center justify-between gap-2 bg-[#151719] px-3.5 py-2.5 rounded-xl border border-white/[0.06] text-xs">
              <span className="text-[#9CA3AF]">
                {lastCloudSyncAt
                  ? `Sincronizado na nuvem às ${lastCloudSyncAt}`
                  : 'Clique para conferir se seu horário já foi liberado'}
              </span>
              <button
                type="button"
                onClick={handleRefreshNow}
                disabled={isRefreshingCloud}
                className="px-3 py-1.5 rounded-lg bg-[#1D2125] hover:bg-[#252A30] disabled:opacity-60 border border-[#F59E0B]/35 text-[#FBBF24] font-bold flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3 h-3 ${isRefreshingCloud ? 'animate-spin' : ''}`} />
                <span>{isRefreshingCloud ? 'Atualizando...' : 'Atualizar Status'}</span>
              </button>
            </div>
          )}
          {upcomingAppointments.length === 0 ? (
            <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-8 text-center space-y-4">
              <Calendar className="w-12 h-12 text-[#9CA3AF]/40 mx-auto" />
              <h3 className="text-lg font-bold text-[#F3F4F6]">
                Nenhum agendamento futuro
              </h3>
              <p className="text-xs text-[#9CA3AF] max-w-sm mx-auto">
                Garanta seu horário com seu Barbeiro favorito com antecedência e desfrute do nosso lounge.
              </p>
              <button
                onClick={onNewBookingClick}
                className="h-11 px-6 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider"
              >
                Agendar Horário Agora
              </button>
            </div>
          ) : (
            upcomingAppointments.map((appt) => {
              const isInProgress = appt.status === 'in_progress';
              const isPendingApproval = appt.status === 'pending_approval';
              const paymentSummary = getWhatsAppPaymentSummaryLines(appt);
              const assignedBarber = barbers.find((b) => b.id === appt.barberId);
              const targetWaPhone =
                whatsappDestination === 'owner'
                  ? shopWhatsApp
                  : assignedBarber?.phone || shopWhatsApp;
              const barberWaUrl = formatBarberWhatsAppUrl(targetWaPhone, appt);

              return (
                <div
                  key={appt.id}
                  className={`relative rounded-xl p-5 md:p-6 shadow-xl space-y-4 overflow-hidden border ${
                    isInProgress
                      ? 'bg-[#111922] border-sky-400/50'
                      : isPendingApproval
                      ? 'bg-[#1C160C] border-[#F59E0B]/50'
                      : 'bg-[#151719] border-[#25D366]/35'
                  }`}
                >
                  {/* Corner highlight */}
                  <div
                    className={`absolute top-0 right-0 w-48 h-48 rounded-full blur-2xl pointer-events-none ${
                      isInProgress ? 'bg-sky-500/15' : 'bg-[#F59E0B]/10'
                    }`}
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm flex items-center gap-1.5 ${
                            isInProgress
                              ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                              : isPendingApproval
                              ? 'bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/45'
                              : 'bg-[#25D366]/15 text-[#86efac] border border-[#25D366]/35'
                          }`}
                        >
                          {isInProgress && (
                            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-ping" />
                          )}
                          {isPendingApproval && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] animate-pulse" />
                          )}
                          <span>
                            {isInProgress
                              ? 'Em Andamento Agora'
                              : isPendingApproval
                              ? 'Aguardando Liberação'
                              : 'Confirmado e Liberado'}
                          </span>
                        </span>
                        <span className="text-xs font-mono text-[#9CA3AF]">
                          Código: {appt.id}
                        </span>
                      </div>
                      <h2 className="text-lg md:text-xl font-extrabold text-[#F3F4F6] mt-1">
                        {appt.serviceName}
                      </h2>
                      {isPendingApproval && (
                        <p className="text-[11px] text-[#FDE68A] mt-1">
                          Pré-reserva bloqueada para você. Envie o comprovante no WhatsApp para o barbeiro liberar.
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <span className="text-xl font-black text-[#FBBF24] font-mono tabular-nums">
                        {formatCurrencyBRL(appt.price)}
                      </span>
                      {appt.specialDateFee && appt.specialDateFee > 0 && (
                        <span className="text-[10px] text-[#F59E0B] block font-semibold">
                          Inclui taxa de data (+{formatCurrencyBRL(appt.specialDateFee)})
                        </span>
                      )}
                      <span className="text-xs text-[#9CA3AF] block font-mono">
                        {appt.durationMinutes} minutos
                      </span>
                    </div>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <Calendar className="w-4 h-4 text-[#F59E0B]" />
                      <span className="text-[#9CA3AF]">
                        Data:{' '}
                        <strong className="text-[#F3F4F6] font-mono">
                          {appt.dateFormatted} às {appt.time}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Scissors className="w-4 h-4 text-[#F59E0B]" />
                      <span className="text-[#9CA3AF]">
                        Barbeiro:{' '}
                        <strong className="text-[#F3F4F6]">{appt.barberName}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Payment Status Callout */}
                  <div
                    className={`p-3 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      paymentSummary.isPaidDeclaration
                        ? paymentSummary.isPartialPaid
                          ? 'bg-[#221A10] border-[#F59E0B]/40 text-[#FDE68A]'
                          : 'bg-[#142318] border-[#25D366]/35 text-[#86efac]'
                        : 'bg-[#1f1315] border-red-400/35 text-[#ffb4ab]'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <CreditCard className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block">{paymentSummary.statusLabel}</strong>
                        <span className="text-[11px] opacity-90">
                          {paymentSummary.isVipFree
                            ? 'Atendimento incluso no Plano VIP.'
                            : `Já Pago: ${formatCurrencyBRL(paymentSummary.paidAmount)} · Falta Pagar: ${formatCurrencyBRL(paymentSummary.remainingAmount)}`}
                        </span>
                      </div>
                    </div>
                    <a
                      href={barberWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#0C0D0E] font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 shrink-0 transition-all"
                    >
                      <MessageCircle className="w-3.5 h-3.5 fill-current" />
                      <span>Confirmar no WhatsApp</span>
                    </a>
                  </div>

                  {appt.clientNotes && (
                    <div className="text-xs text-[#9CA3AF] bg-[#121314] p-3 rounded-md border border-white/[0.04]">
                      <strong>Suas preferências:</strong> {appt.clientNotes}
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-xs text-[#9CA3AF] pt-1">
                    <MapPin className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                    <span>Barbearia IMPERADOR · Rio de Janeiro - RJ · Terça a Domingo (09:00 às 20:30)</span>
                  </div>

                  {/* Bottom Actions */}
                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
                    <button
                      onClick={() => {
                        onCancelAppointment(appt.id);
                      }}
                      className="text-xs text-[#ffb4ab] hover:text-[#ffdad6] flex items-center gap-1.5 transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancelar Reserva</span>
                    </button>

                    <button
                      onClick={onNewBookingClick}
                      className="text-xs text-[#F59E0B] hover:underline font-semibold"
                    >
                      Remarcar Data/Horário
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab: Past Visits */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          {pastAppointments.map((appt) => (
            <div
              key={appt.id}
              className="bg-[#151719] border border-white/[0.06] rounded-xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:bg-[#181a1c]"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] bg-[#1D2125] px-2 py-0.5 rounded-sm">
                    {appt.status === 'completed' ? 'Concluído' : 'Cancelado'}
                  </span>
                  <span className="text-xs text-[#9CA3AF] font-mono">
                    {appt.dateFormatted} às {appt.time}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#F3F4F6]">
                  {appt.serviceName}
                </h3>
                <span className="text-xs text-[#9CA3AF] block">
                  Atendido por: <strong className="text-[#E3E2E3]">{appt.barberName}</strong>
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4">
                <div className="text-right">
                  <span className="text-base font-extrabold text-[#FBBF24] font-mono tabular-nums block">
                    {formatCurrencyBRL(appt.price)}
                  </span>
                  {appt.specialDateFee && appt.specialDateFee > 0 && (
                    <span className="text-[10px] text-[#F59E0B] block font-semibold">
                      Inclui taxa (+{formatCurrencyBRL(appt.specialDateFee)})
                    </span>
                  )}
                </div>
                <button
                  onClick={() => onRebookAppointment(appt)}
                  className="h-9 px-3.5 rounded-md bg-[#1D2125] hover:bg-[#25282c] border border-[#F59E0B]/30 hover:border-[#F59E0B] text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Repetir Corte</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
