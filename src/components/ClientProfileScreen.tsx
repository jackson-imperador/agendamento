import React, { useMemo, useState } from 'react';
import {
  User,
  Crown,
  Scissors,
  Camera,
  Star,
  Lock,
  ShieldCheck,
  Calendar,
  Clock,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  Image as ImageIcon,
  MessageSquare,
  RefreshCw,
  LogOut,
  X
} from 'lucide-react';
import {
  Appointment,
  AuthModalMode,
  ClientUser,
  GalleryItem,
  VipClubConfig,
  VipSubscriber
} from '../types';
import { DEFAULT_VIP_PLANS } from '../data/barberData';
import { formatCurrencyBRL } from '../utils/formatters';
import { phonesMatch } from '../utils/vipValidation';

interface ClientProfileScreenProps {
  currentUser: ClientUser | null;
  appointments: Appointment[];
  galleryItems: GalleryItem[];
  vipSubscribers: VipSubscriber[];
  vipConfig: VipClubConfig;
  onUpdateClientUser: (updated: ClientUser) => void;
  onRateAppointment: (appointmentId: string, rating: number, review: string) => void;
  onRebookAppointment: (appointment: Appointment) => void;
  onNavigateToVip: () => void;
  onNavigateToBooking: () => void;
  onOpenAuthModal: (mode?: AuthModalMode) => void;
  onLogout: () => void;
}

type ProfileTab = 'cortes' | 'fotos' | 'avaliacoes' | 'senha';

interface ClientPhotoEntry {
  id: string;
  imageUrl: string;
  title: string;
  barberName: string;
  dateLabel: string;
  source: 'Atendimento' | 'Galeria';
}

export const ClientProfileScreen: React.FC<ClientProfileScreenProps> = ({
  currentUser,
  appointments,
  galleryItems,
  vipSubscribers,
  vipConfig,
  onUpdateClientUser,
  onRateAppointment,
  onRebookAppointment,
  onNavigateToVip,
  onNavigateToBooking,
  onOpenAuthModal,
  onLogout
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('cortes');
  const [lightboxPhoto, setLightboxPhoto] = useState<ClientPhotoEntry | null>(null);

  // Rating draft per appointmentId
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, { rating: number; review: string }>>({});
  const [openRatingId, setOpenRatingId] = useState<string | null>(null);
  const [ratingSavedId, setRatingSavedId] = useState<string | null>(null);

  // Password management form
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Active paid VIP plan matching this client
  const activeVipSubscriber = useMemo(() => {
    if (!currentUser) return null;
    return (
      vipSubscribers.find(
        (sub) =>
          sub.status === 'active' &&
          (phonesMatch(sub.clientPhone, currentUser.phone) ||
            sub.clientName.trim().toLowerCase() === currentUser.name.trim().toLowerCase())
      ) || null
    );
  }, [currentUser, vipSubscribers]);

  const activeVipPlanDetails = useMemo(() => {
    if (!activeVipSubscriber) return null;
    const plans = vipConfig.plans && vipConfig.plans.length > 0 ? vipConfig.plans : DEFAULT_VIP_PLANS;
    return plans.find((p) => p.id === activeVipSubscriber.planId) || null;
  }, [activeVipSubscriber, vipConfig.plans]);

  // Client appointments matching phone or name
  const myAppointments = useMemo(() => {
    if (!currentUser) return [];
    const cleanName = currentUser.name.trim().toLowerCase();
    return appointments
      .filter((appt) => {
        const phoneOk = currentUser.phone && appt.clientPhone && phonesMatch(appt.clientPhone, currentUser.phone);
        const nameOk = cleanName && appt.clientName.trim().toLowerCase() === cleanName;
        return phoneOk || nameOk;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [currentUser, appointments]);

  // Photos uploaded by barbers for this client (both on appointments and tagged gallery items)
  const myServicePhotos = useMemo<ClientPhotoEntry[]>(() => {
    if (!currentUser) return [];
    const entries: ClientPhotoEntry[] = [];
    const cleanName = currentUser.name.trim().toLowerCase();

    myAppointments.forEach((appt) => {
      if (appt.resultPhotos && appt.resultPhotos.length > 0) {
        appt.resultPhotos.forEach((url, idx) => {
          entries.push({
            id: `appt-photo-${appt.id}-${idx}`,
            imageUrl: url,
            title: appt.serviceName,
            barberName: appt.barberName,
            dateLabel: `${appt.dateFormatted} · ${appt.time}`,
            source: 'Atendimento'
          });
        });
      }
    });

    galleryItems.forEach((item) => {
      const phoneMatch =
        item.clientPhone && currentUser.phone && phonesMatch(item.clientPhone, currentUser.phone);
      const nameMatch =
        item.clientName && cleanName && item.clientName.trim().toLowerCase() === cleanName;
      if (phoneMatch || nameMatch) {
        entries.push({
          id: `gal-photo-${item.id}`,
          imageUrl: item.imageUrl,
          title: item.title,
          barberName: item.barberName,
          dateLabel: item.technique || 'Publicado na Galeria',
          source: 'Galeria'
        });
      }
    });

    return entries;
  }, [currentUser, myAppointments, galleryItems]);

  const ratedAppointments = useMemo(
    () => myAppointments.filter((a) => typeof a.clientRating === 'number' && a.clientRating > 0),
    [myAppointments]
  );

  const pendingReviewAppointments = useMemo(
    () =>
      myAppointments.filter(
        (a) => a.status !== 'cancelled' && (!a.clientRating || a.clientRating <= 0)
      ),
    [myAppointments]
  );

  const completedCount = useMemo(
    () => myAppointments.filter((a) => a.status === 'completed').length,
    [myAppointments]
  );

  const handleSubmitRating = (apptId: string) => {
    const draft = ratingDrafts[apptId] || { rating: 5, review: '' };
    const ratingVal = draft.rating >= 1 && draft.rating <= 5 ? draft.rating : 5;
    onRateAppointment(apptId, ratingVal, draft.review.trim());
    setOpenRatingId(null);
    setRatingSavedId(apptId);
    setTimeout(() => {
      setRatingSavedId((curr) => (curr === apptId ? null : curr));
    }, 3000);
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setPasswordFeedback(null);

    if (currentUser.password) {
      if (!currentPasswordInput.trim()) {
        setPasswordFeedback({ type: 'error', text: 'Informe sua senha atual para confirmar a alteração.' });
        return;
      }
      if (currentPasswordInput.trim() !== currentUser.password) {
        setPasswordFeedback({ type: 'error', text: 'Senha atual incorreta.' });
        return;
      }
    }

    const cleanNew = newPasswordInput.trim();
    if (cleanNew.length < 4) {
      setPasswordFeedback({ type: 'error', text: 'A nova senha deve ter pelo menos 4 caracteres.' });
      return;
    }

    if (cleanNew !== confirmPasswordInput.trim()) {
      setPasswordFeedback({ type: 'error', text: 'A confirmação da nova senha não confere.' });
      return;
    }

    onUpdateClientUser({
      ...currentUser,
      password: cleanNew
    });

    setCurrentPasswordInput('');
    setNewPasswordInput('');
    setConfirmPasswordInput('');
    setPasswordFeedback({
      type: 'success',
      text: currentUser.password
        ? 'Senha de login atualizada com sucesso!'
        : 'Senha de acesso criada com sucesso! Use-a nos próximos logins.'
    });
  };

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto py-10 px-4">
        <div className="bg-[#151719] border border-white/[0.08] rounded-2xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center mx-auto text-[#F59E0B]">
            <User className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-[#F3F4F6]">Meu Perfil de Cliente</h1>
            <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
              Entre na sua conta ou faça um cadastro rápido para acompanhar seus últimos cortes, ver fotos enviadas pelo barbeiro, avaliar serviços, conferir seu plano VIP e gerenciar sua senha.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenAuthModal('client-login')}
              className="w-full sm:w-auto px-6 h-11 bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-lg transition-all shadow-lg flex items-center justify-center gap-2"
            >
              <span>Entrar na Minha Conta</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenAuthModal('client-register')}
              className="w-full sm:w-auto px-6 h-11 bg-[#1D2125] hover:bg-[#262a2f] text-[#F3F4F6] font-bold text-xs uppercase tracking-wider rounded-lg border border-white/10 transition-all"
            >
              Criar Cadastro Rápido
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Client Identity & Paid VIP Status Header */}
      <div className="bg-[#151719] border border-white/[0.08] rounded-2xl p-5 sm:p-7 shadow-2xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-[#F59E0B]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-[#0C0D0E] flex items-center justify-center text-2xl font-black shrink-0 shadow-[0_6px_20px_rgba(245,158,11,0.3)]">
              {currentUser.name.charAt(0).toUpperCase()}
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-[#F3F4F6] tracking-tight">
                  {currentUser.name}
                </h1>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[#9CA3AF]">
                  #{currentUser.memberCode}
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF] font-mono">
                {currentUser.phone ? (
                  <>
                    WhatsApp: <strong className="text-[#E3E2E3]">{currentUser.phone}</strong>
                    {currentUser.email ? ` · ${currentUser.email}` : ''}
                  </>
                ) : (
                  <>
                    E-mail: <strong className="text-[#E3E2E3]">{currentUser.email || 'Não informado'}</strong>
                  </>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {!currentUser.password ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('senha')}
                    className="text-[11px] font-bold text-[#FBBF24] bg-[#F59E0B]/15 border border-[#F59E0B]/40 px-2.5 py-1 rounded-md flex items-center gap-1.5 hover:bg-[#F59E0B]/25 transition-colors"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Sem senha definida — clique para criar sua senha</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-[#86efac] bg-[#142318] border border-[#25D366]/30 px-2.5 py-0.5 rounded-md flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-[#25D366]" />
                    <span>Senha de acesso configurada</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Paid VIP Plan Status Card */}
          <div
            className={`rounded-xl p-4 border w-full sm:min-w-[260px] lg:max-w-xs space-y-2 ${
              activeVipSubscriber
                ? 'bg-gradient-to-br from-[#23190C] to-[#14120E] border-[#F59E0B]/50 shadow-[0_8px_24px_rgba(245,158,11,0.12)]'
                : 'bg-[#121314] border-white/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5">
                <Crown className={`w-3.5 h-3.5 ${activeVipSubscriber ? 'text-[#F59E0B]' : 'text-[#6B7280]'}`} />
                <span>Seu Plano Clube VIP</span>
              </span>
              <span
                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                  activeVipSubscriber
                    ? 'bg-[#F59E0B] text-[#0C0D0E]'
                    : 'bg-white/5 text-[#9CA3AF] border border-white/10'
                }`}
              >
                {activeVipSubscriber
                  ? `VIP ${activeVipSubscriber.planId.toUpperCase()}`
                  : 'SEM PLANO VIP'}
              </span>
            </div>

            {activeVipSubscriber ? (
              <>
                <p className="text-xs font-bold text-[#F3F4F6]">
                  {activeVipPlanDetails?.name || `Plano VIP ${activeVipSubscriber.planId.toUpperCase()}`}
                </p>
                <p className="text-[11px] text-[#A7F3D0]/85 leading-snug">
                  {activeVipPlanDetails?.headline || 'Assinatura mensal ativa na Barbearia Imperador.'}
                </p>
                <span className="text-[10px] text-[#9CA3AF] block font-mono">
                  Ativo desde: {activeVipSubscriber.startedAt}
                </span>
              </>
            ) : (
              <>
                <p className="text-xs text-[#9CA3AF] leading-snug">
                  Você está como <strong className="text-[#E3E2E3]">Cliente Cadastrado</strong>. Assine um pacote mensal para ter cortes inclusos no VIP.
                </p>
                <button
                  type="button"
                  onClick={onNavigateToVip}
                  className="w-full py-2 px-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-[11px] uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>Conhecer Planos VIP</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Summary Counters + Logout */}
        <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#121314] border border-white/[0.06] rounded-xl p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF] block">Últimos Cortes</span>
            <strong className="text-lg font-black text-[#F3F4F6] font-mono">{myAppointments.length}</strong>
            <span className="text-[10px] text-[#86efac] block">{completedCount} concluído(s)</span>
          </div>
          <div className="bg-[#121314] border border-white/[0.06] rounded-xl p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF] block">Fotos do Barbeiro</span>
            <strong className="text-lg font-black text-[#FBBF24] font-mono">{myServicePhotos.length}</strong>
            <span className="text-[10px] text-[#9CA3AF] block">registros de serviço</span>
          </div>
          <div className="bg-[#121314] border border-white/[0.06] rounded-xl p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF] block">Minhas Avaliações</span>
            <strong className="text-lg font-black text-[#F3F4F6] font-mono">{ratedAppointments.length}</strong>
            <span className="text-[10px] text-[#9CA3AF] block">{pendingReviewAppointments.length} para avaliar</span>
          </div>
          <div className="bg-[#121314] border border-white/[0.06] rounded-xl p-3 flex flex-col justify-between">
            <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF] block">Sessão</span>
            <button
              type="button"
              onClick={onLogout}
              className="mt-1 py-1.5 px-2.5 rounded-lg bg-[#201515] hover:bg-red-950/70 border border-red-500/30 text-red-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair da Conta</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#151719] p-1.5 rounded-xl border border-white/[0.08]">
        <button
          type="button"
          onClick={() => setActiveTab('cortes')}
          className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'cortes'
              ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md'
              : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
          }`}
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>Últimos Cortes ({myAppointments.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('fotos')}
          className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'fotos'
              ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md'
              : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Fotos ({myServicePhotos.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('avaliacoes')}
          className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'avaliacoes'
              ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md'
              : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
          }`}
        >
          <Star className="w-3.5 h-3.5" />
          <span>Avaliações ({ratedAppointments.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('senha')}
          className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === 'senha'
              ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md'
              : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Senha de Login</span>
        </button>
      </div>

      {/* TAB 1: ÚLTIMOS CORTES & HISTÓRICO */}
      {activeTab === 'cortes' && (
        <div className="space-y-4">
          {myAppointments.length === 0 ? (
            <div className="bg-[#151719] border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
              <Scissors className="w-10 h-10 text-[#F59E0B]/60 mx-auto" />
              <h3 className="text-base font-bold text-[#F3F4F6]">Nenhum corte registrado ainda</h3>
              <p className="text-xs text-[#9CA3AF] max-w-md mx-auto">
                Assim que você confirmar seu primeiro atendimento com nosso time, todo o histórico de cortes, fotos e avaliações aparecerá aqui.
              </p>
              <button
                type="button"
                onClick={onNavigateToBooking}
                className="px-5 py-2.5 bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-lg transition-colors"
              >
                Agendar Primeiro Corte
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myAppointments.map((appt) => {
                const draft = ratingDrafts[appt.id] || {
                  rating: appt.clientRating || 5,
                  review: appt.clientReview || ''
                };
                const isRatingOpen = openRatingId === appt.id;

                return (
                  <div
                    key={appt.id}
                    className="bg-[#151719] border border-white/[0.08] rounded-xl p-4 sm:p-5 space-y-3 hover:border-[#F59E0B]/30 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm sm:text-base font-extrabold text-[#F3F4F6]">
                            {appt.serviceName}
                          </h3>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-sm ${
                              appt.status === 'completed'
                                ? 'bg-[#142318] text-[#86efac] border border-[#25D366]/30'
                                : appt.status === 'in_progress'
                                ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
                                : appt.status === 'cancelled'
                                ? 'bg-red-950/60 text-red-300 border border-red-500/30'
                                : appt.status === 'pending_approval'
                                ? 'bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/40'
                                : 'bg-[#25D366]/15 text-[#86efac] border border-[#25D366]/35'
                            }`}
                          >
                            {appt.status === 'completed'
                              ? 'Concluído'
                              : appt.status === 'in_progress'
                              ? 'Em Atendimento'
                              : appt.status === 'cancelled'
                              ? 'Cancelado'
                              : appt.status === 'pending_approval'
                              ? 'Aguardando Liberação'
                              : 'Confirmado'}
                          </span>
                          {appt.coveredByVipPlan && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#25D366]/15 text-[#86efac] border border-[#25D366]/30">
                              Incluso no VIP
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#9CA3AF]">
                          <span className="flex items-center gap-1">
                            <Scissors className="w-3.5 h-3.5 text-[#F59E0B]" />
                            Barbeiro: <strong className="text-[#E3E2E3]">{appt.barberName}</strong>
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#F59E0B]" />
                            {appt.dateFormatted}
                          </span>
                          <span className="flex items-center gap-1 font-mono">
                            <Clock className="w-3.5 h-3.5 text-[#F59E0B]" />
                            {appt.time}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-black font-mono text-[#FBBF24]">
                          {appt.coveredByVipPlan ? 'R$ 0,00' : formatCurrencyBRL(appt.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRebookAppointment(appt)}
                          className="h-9 px-3 rounded-lg bg-[#1D2125] hover:bg-[#262a2f] border border-white/10 text-xs font-bold text-[#F3F4F6] flex items-center gap-1.5 transition-colors"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#F59E0B]" />
                          <span>Repetir Corte</span>
                        </button>
                      </div>
                    </div>

                    {/* Barber-attached Photos for this appointment */}
                    {appt.resultPhotos && appt.resultPhotos.length > 0 && (
                      <div className="pt-2 border-t border-white/[0.06] space-y-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B] flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5" />
                          <span>Fotos enviadas pelo barbeiro neste serviço:</span>
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {appt.resultPhotos.map((photoUrl, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() =>
                                setLightboxPhoto({
                                  id: `inline-${appt.id}-${idx}`,
                                  imageUrl: photoUrl,
                                  title: appt.serviceName,
                                  barberName: appt.barberName,
                                  dateLabel: `${appt.dateFormatted} · ${appt.time}`,
                                  source: 'Atendimento'
                                })
                              }
                              className="w-20 h-20 rounded-lg overflow-hidden border border-white/15 hover:border-[#F59E0B] transition-all"
                            >
                              <img
                                src={photoUrl}
                                alt={`Resultado ${appt.serviceName}`}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Client Rating Preview or Quick Review Action */}
                    {appt.status !== 'cancelled' && (
                      <div className="pt-2 border-t border-white/[0.06]">
                        {appt.clientRating && !isRatingOpen ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#121314] rounded-lg p-3 border border-white/[0.06]">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <Star
                                    key={star}
                                    className={`w-3.5 h-3.5 ${
                                      star <= (appt.clientRating || 0)
                                        ? 'text-[#F59E0B] fill-[#F59E0B]'
                                        : 'text-[#374151]'
                                    }`}
                                  />
                                ))}
                                <span className="text-[11px] font-bold text-[#F3F4F6] ml-1.5">
                                  Sua Avaliação ({appt.clientRating}/5)
                                </span>
                              </div>
                              {appt.clientReview && (
                                <p className="text-xs text-[#9CA3AF] italic">&ldquo;{appt.clientReview}&rdquo;</p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setOpenRatingId(appt.id)}
                              className="text-[11px] text-[#FBBF24] hover:underline font-semibold self-start sm:self-center"
                            >
                              Editar avaliação
                            </button>
                          </div>
                        ) : isRatingOpen ? (
                          <div className="bg-[#121314] rounded-lg p-3.5 border border-[#F59E0B]/30 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#F3F4F6]">Avalie este atendimento:</span>
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <button
                                    key={star}
                                    type="button"
                                    onClick={() =>
                                      setRatingDrafts((prev) => ({
                                        ...prev,
                                        [appt.id]: { ...draft, rating: star }
                                      }))
                                    }
                                    className="p-0.5"
                                  >
                                    <Star
                                      className={`w-5 h-5 transition-transform hover:scale-110 ${
                                        star <= draft.rating
                                          ? 'text-[#F59E0B] fill-[#F59E0B]'
                                          : 'text-[#4B5563]'
                                      }`}
                                    />
                                  </button>
                                ))}
                              </div>
                            </div>
                            <textarea
                              rows={2}
                              value={draft.review}
                              onChange={(e) =>
                                setRatingDrafts((prev) => ({
                                  ...prev,
                                  [appt.id]: { ...draft, review: e.target.value }
                                }))
                              }
                              placeholder="Conte como foi seu corte, atendimento e acabamento..."
                              className="w-full px-3 py-2 bg-[#0C0D0E] border border-white/10 rounded-lg text-xs text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setOpenRatingId(null)}
                                className="px-3 py-1.5 text-xs text-[#9CA3AF] hover:text-white"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSubmitRating(appt.id)}
                                className="px-4 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs"
                              >
                                Salvar Avaliação
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            {ratingSavedId === appt.id ? (
                              <span className="text-xs text-[#86efac] font-semibold flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4" />
                                Avaliação registrada!
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#9CA3AF]">
                                Ainda não avaliado
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setOpenRatingId(appt.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/30 text-[#FBBF24] text-xs font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <Star className="w-3.5 h-3.5" />
                              <span>Avaliar Serviço</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FOTOS DOS MEUS SERVIÇOS (ENVIADAS PELO BARBEIRO) */}
      {activeTab === 'fotos' && (
        <div className="space-y-4">
          {myServicePhotos.length === 0 ? (
            <div className="bg-[#151719] border border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
              <ImageIcon className="w-10 h-10 text-[#F59E0B]/60 mx-auto" />
              <h3 className="text-base font-bold text-[#F3F4F6]">Nenhuma foto dos seus cortes ainda</h3>
              <p className="text-xs text-[#9CA3AF] max-w-md mx-auto">
                Quando o barbeiro registrar e anexar fotos do serviço que realizou em você (ou marcar você na Galeria), todas as fotos ficarão salvas aqui no seu perfil.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {myServicePhotos.map((photo) => (
                <div
                  key={photo.id}
                  onClick={() => setLightboxPhoto(photo)}
                  className="bg-[#151719] border border-white/[0.08] hover:border-[#F59E0B]/50 rounded-xl overflow-hidden cursor-pointer group transition-all shadow-lg"
                >
                  <div className="aspect-[4/3] bg-black overflow-hidden relative">
                    <img
                      src={photo.imageUrl}
                      alt={photo.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute top-2.5 left-2.5 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#0C0D0E]/85 text-[#FBBF24] border border-[#F59E0B]/30">
                      {photo.source}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <h4 className="text-sm font-bold text-[#F3F4F6] truncate">{photo.title}</h4>
                    <p className="text-[11px] text-[#9CA3AF]">
                      Por <strong className="text-[#E3E2E3]">{photo.barberName}</strong> · {photo.dateLabel}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MINHAS AVALIAÇÕES */}
      {activeTab === 'avaliacoes' && (
        <div className="space-y-5">
          {pendingReviewAppointments.length > 0 && (
            <div className="bg-[#151719] border border-[#F59E0B]/30 rounded-xl p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#FBBF24] flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                <span>Serviços aguardando sua avaliação ({pendingReviewAppointments.length})</span>
              </h3>
              <div className="space-y-3">
                {pendingReviewAppointments.map((appt) => {
                  const draft = ratingDrafts[appt.id] || { rating: 5, review: '' };
                  return (
                    <div
                      key={appt.id}
                      className="bg-[#121314] border border-white/[0.08] rounded-xl p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <strong className="text-xs text-[#F3F4F6] block">{appt.serviceName}</strong>
                          <span className="text-[11px] text-[#9CA3AF]">
                            {appt.barberName} · {appt.dateFormatted} às {appt.time}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() =>
                                setRatingDrafts((prev) => ({
                                  ...prev,
                                  [appt.id]: { ...draft, rating: star }
                                }))
                              }
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= draft.rating
                                    ? 'text-[#F59E0B] fill-[#F59E0B]'
                                    : 'text-[#4B5563]'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={draft.review}
                          onChange={(e) =>
                            setRatingDrafts((prev) => ({
                              ...prev,
                              [appt.id]: { ...draft, review: e.target.value }
                            }))
                          }
                          placeholder="Escreva um comentário curto sobre o corte (opcional)..."
                          className="flex-1 h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-xs text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSubmitRating(appt.id)}
                          className="h-10 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider shrink-0"
                        >
                          Enviar Avaliação
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#F3F4F6] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#F59E0B]" />
              <span>Avaliações Registradas ({ratedAppointments.length})</span>
            </h3>

            {ratedAppointments.length === 0 ? (
              <div className="bg-[#151719] border border-white/[0.08] rounded-xl p-6 text-center text-xs text-[#9CA3AF]">
                Você ainda não enviou nenhuma avaliação. Avalie seus atendimentos acima ou na aba &ldquo;Últimos Cortes&rdquo;.
              </div>
            ) : (
              ratedAppointments.map((appt) => (
                <div
                  key={appt.id}
                  className="bg-[#151719] border border-white/[0.08] rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm text-[#F3F4F6]">{appt.serviceName}</strong>
                      <span className="text-[11px] text-[#9CA3AF] block">
                        Barbeiro: {appt.barberName} · {appt.dateFormatted}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= (appt.clientRating || 0)
                              ? 'text-[#F59E0B] fill-[#F59E0B]'
                              : 'text-[#374151]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {appt.clientReview && (
                    <p className="text-xs text-[#E3E2E3] bg-[#121314] p-3 rounded-lg border border-white/[0.05] italic">
                      &ldquo;{appt.clientReview}&rdquo;
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SEGURANÇA & SENHA DE LOGIN */}
      {activeTab === 'senha' && (
        <div className="bg-[#151719] border border-white/[0.08] rounded-2xl p-5 sm:p-7 max-w-xl space-y-5 shadow-xl">
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-[#F3F4F6] flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#F59E0B]" />
              <span>{currentUser.password ? 'Alterar Senha de Login' : 'Criar Senha de Login'}</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              {currentUser.password
                ? 'Você usa seu WhatsApp + esta senha para entrar na sua conta em qualquer dispositivo.'
                : 'Você ainda não possui uma senha definida nesta conta. Crie uma senha abaixo para fazer login com segurança.'}
            </p>
          </div>

          {passwordFeedback && (
            <div
              className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 border ${
                passwordFeedback.type === 'success'
                  ? 'bg-[#142318] border-[#25D366]/40 text-[#86efac]'
                  : 'bg-red-950/60 border-red-500/40 text-red-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{passwordFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            {currentUser.password && (
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1.5">
                  Senha Atual *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPasswordInput}
                    onChange={(e) => setCurrentPasswordInput(e.target.value)}
                    placeholder="Digite sua senha atual"
                    className="w-full h-11 pl-9 pr-10 bg-[#121314] border border-white/10 rounded-lg text-sm text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-white"
                    tabIndex={-1}
                  >
                    {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1.5">
                Nova Senha (mín. 4 caracteres) *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="Crie sua nova senha"
                  className="w-full h-11 pl-9 pr-10 bg-[#121314] border border-white/10 rounded-lg text-sm text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-white"
                  tabIndex={-1}
                >
                  {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1.5">
                Confirmar Nova Senha *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="w-full h-11 pl-9 pr-10 bg-[#121314] border border-white/10 rounded-lg text-sm text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider transition-all shadow-md"
            >
              {currentUser.password ? 'Salvar Nova Senha' : 'Definir Senha de Acesso'}
            </button>
          </form>
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="bg-[#151719] border border-white/10 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black max-h-[65vh] overflow-hidden flex items-center justify-center">
              <img
                src={lightboxPhoto.imageUrl}
                alt={lightboxPhoto.title}
                className="w-full max-h-[65vh] object-contain"
              />
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-[#F3F4F6]">{lightboxPhoto.title}</h4>
                <p className="text-xs text-[#9CA3AF]">
                  Barbeiro: {lightboxPhoto.barberName} · {lightboxPhoto.dateLabel}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
