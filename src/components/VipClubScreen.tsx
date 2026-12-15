import React, { useState, useEffect } from 'react';
import {
  Crown,
  TrendingUp,
  Gift,
  Check,
  QrCode,
  X,
  Copy,
  CheckCircle2,
  MessageCircle,
  CalendarCheck,
  Scissors,
  Sparkles,
  Award,
  Lock,
  UserPlus,
  ShieldCheck
} from 'lucide-react';
import {
  AtelierConfig,
  AuthModalMode,
  ClientUser,
  LoyaltyProfile,
  PixConfig,
  Reward,
  VipClubConfig,
  VipSubscriber,
  VipSubscriptionPlan
} from '../types';
import {
  DEFAULT_VIP_PLANS,
  INITIAL_ATELIER_CONFIG,
  INITIAL_LOYALTY,
  INITIAL_VIP_CONFIG,
  REWARDS_CATALOG
} from '../data/barberData';
import { formatCurrencyBRL } from '../utils/formatters';
import { DEFAULT_PIX_CONFIG, generatePixPayload, generatePixQrCodeDataUrl } from '../utils/pix';
import { findClientVipSubscription } from '../utils/vipValidation';

interface VipClubScreenProps {
  rewards?: Reward[];
  onUpdateRewards?: (rewards: Reward[]) => void;
  vipConfig?: VipClubConfig;
  atelierConfig?: AtelierConfig;
  pixConfig?: PixConfig;
  currentUser?: ClientUser | null;
  vipSubscribers?: VipSubscriber[];
  onNavigateToBooking?: () => void;
  onOpenAuthModal?: (mode: AuthModalMode, contextHint?: 'vip' | 'booking') => void;
  onActivateSubscription?: (sub: Omit<VipSubscriber, 'id' | 'startedAt'>) => boolean;
}

export const VipClubScreen: React.FC<VipClubScreenProps> = ({
  rewards: initialRewards,
  onUpdateRewards,
  vipConfig = INITIAL_VIP_CONFIG,
  atelierConfig = INITIAL_ATELIER_CONFIG,
  pixConfig = DEFAULT_PIX_CONFIG,
  currentUser,
  vipSubscribers = [],
  onNavigateToBooking,
  onOpenAuthModal,
  onActivateSubscription
}) => {
  const [profile, setProfile] = useState<LoyaltyProfile>(INITIAL_LOYALTY);
  const [localRewards, setLocalRewards] = useState<Reward[]>(initialRewards || REWARDS_CATALOG);
  const [redeemedVoucher, setRedeemedVoucher] = useState<{ title: string; code: string } | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  // Monthly VIP plan checkout / inquiry modal state
  const [selectedPlan, setSelectedPlan] = useState<VipSubscriptionPlan | null>(null);
  const [pendingPlanId, setPendingPlanId] = useState<string | null>(null);
  const [pixPayload, setPixPayload] = useState<string>('');
  const [pixQrUrl, setPixQrUrl] = useState<string>('');
  const [copiedPix, setCopiedPix] = useState<boolean>(false);
  const [subscriptionConfirmed, setSubscriptionConfirmed] = useState<boolean>(false);

  useEffect(() => {
    if (initialRewards) {
      setLocalRewards(initialRewards);
    }
  }, [initialRewards]);

  const activeRewards = initialRewards || localRewards;
  const plans = vipConfig.plans && vipConfig.plans.length > 0 ? vipConfig.plans : DEFAULT_VIP_PLANS;

  // Derive active VIP subscription strictly from the logged-in/registered client
  const currentActiveVip = currentUser
    ? findClientVipSubscription(currentUser.name, currentUser.phone, vipSubscribers)
    : undefined;
  const activeSubscriptionPlanId = currentActiveVip?.planId || null;

  // Automatically open pending plan modal once client finishes registering/logging in
  useEffect(() => {
    if (currentUser && pendingPlanId) {
      const targetPlan = plans.find((p) => p.id === pendingPlanId);
      setPendingPlanId(null);
      if (targetPlan) {
        setNoticeMessage(null);
        setSelectedPlan(targetPlan);
      }
    }
  }, [currentUser, pendingPlanId, plans]);

  // Clear stale unauthenticated localStorage key when logged out
  useEffect(() => {
    if (!currentUser) {
      try {
        localStorage.removeItem('imperial_active_vip_plan');
      } catch {
        // Ignore storage failures
      }
    }
  }, [currentUser]);

  // Generate Pix payload & QR Code when a monthly plan is opened for a registered client
  useEffect(() => {
    if (!selectedPlan || !currentUser) return;
    setSubscriptionConfirmed(false);
    setCopiedPix(false);

    const payload = generatePixPayload({
      key: pixConfig.key,
      keyType: pixConfig.keyType,
      merchantName: pixConfig.merchantName,
      merchantCity: pixConfig.merchantCity,
      amount: selectedPlan.monthlyPrice,
      txId: `VIP${selectedPlan.id.toUpperCase()}`,
      customPayload: pixConfig.customPayload
    });
    setPixPayload(payload);

    if (pixConfig.useCustomImage && pixConfig.customQrImageUrl) {
      setPixQrUrl(pixConfig.customQrImageUrl);
    } else {
      generatePixQrCodeDataUrl(payload).then((url) => setPixQrUrl(url));
    }
  }, [selectedPlan, pixConfig, currentUser]);

  const handleRedeem = (reward: Reward) => {
    if (!currentUser) {
      setNoticeMessage('Apenas clientes cadastrados podem resgatar benefícios VIP. Faça seu cadastro para continuar.');
      if (onOpenAuthModal) {
        onOpenAuthModal('client-register', 'vip');
      }
      return;
    }

    if (profile.points < reward.pointsCost) {
      setNoticeMessage(`Pontos insuficientes. Você possui ${profile.points} pontos.`);
      setTimeout(() => setNoticeMessage(null), 3500);
      return;
    }

    const code = `IMP-REWARD-${Math.floor(100000 + Math.random() * 900000)}`;
    setProfile((prev) => ({
      ...prev,
      points: prev.points - reward.pointsCost
    }));

    const updated = activeRewards.map((r) =>
      r.id === reward.id ? { ...r, claimed: true, voucherCode: code } : r
    );

    setLocalRewards(updated);
    if (onUpdateRewards) {
      onUpdateRewards(updated);
    }

    setRedeemedVoucher({
      title: reward.title,
      code
    });
  };

  const handleOpenPlanModal = (plan: VipSubscriptionPlan) => {
    if (!currentUser) {
      setPendingPlanId(plan.id);
      setNoticeMessage('Apenas clientes cadastrados podem assinar o Clube VIP. Faça seu cadastro rápido para liberar seu plano.');
      if (onOpenAuthModal) {
        onOpenAuthModal('client-register', 'vip');
      }
      return;
    }
    setSelectedPlan(plan);
  };

  const handleConfirmPixSubscription = () => {
    if (!selectedPlan) return;
    const contactValue = currentUser?.phone.trim() || currentUser?.email?.trim() || '';
    if (!currentUser || !currentUser.name.trim() || !contactValue) {
      setNoticeMessage('Cadastro de cliente obrigatório para ativar uma assinatura VIP.');
      setSelectedPlan(null);
      if (onOpenAuthModal) {
        onOpenAuthModal('client-register', 'vip');
      }
      return;
    }

    if (onActivateSubscription) {
      const ok = onActivateSubscription({
        clientName: currentUser.name.trim(),
        clientPhone: contactValue,
        planId: selectedPlan.id,
        status: 'active',
        notes: selectedPlan.headline
      });
      if (!ok) {
        setNoticeMessage('Não foi possível ativar o VIP: verifique se seu cadastro de cliente está ativo.');
        return;
      }
    }

    setSubscriptionConfirmed(true);
    try {
      localStorage.setItem('imperial_active_vip_plan', selectedPlan.id);
    } catch {
      // Ignore storage failures
    }
  };

  const handleCopyPix = () => {
    if (!pixPayload) return;
    navigator.clipboard.writeText(pixPayload);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 3000);
  };

  const buildWhatsAppSubscribeUrl = (plan: VipSubscriptionPlan) => {
    if (!currentUser) return '#';
    const rawPhone = (atelierConfig.mainWhatsApp || atelierConfig.phone || '(21) 97425-6339').replace(/\D/g, '');
    const fullPhone = rawPhone.length <= 11 ? `55${rawPhone}` : rawPhone;
    const message =
      `👑 *ADESÃO AO CLUBE VIP MENSAL — ${atelierConfig.name.toUpperCase()}*\n\n` +
      `Olá! Quero assinar o pacote *${plan.name}*:\n` +
      `✅ *Benefício Principal*: ${plan.headline}\n` +
      `💰 *Mensalidade*: ${formatCurrencyBRL(plan.monthlyPrice)}/mês\n\n` +
      `👤 *Cliente Cadastrado*: ${currentUser.name}\n` +
      `🆔 *Código*: #${currentUser.memberCode}\n` +
      `📱 *Contato*: ${currentUser.phone || currentUser.email || 'Via Cadastro'}\n\n` +
      `Gostaria de confirmar minha assinatura mensal e ativar meus agendamentos VIP!`;
    return `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`;
  };

  const getTierStyles = (plan: VipSubscriptionPlan) => {
    const accent = plan.accentColor || (plan.id === 'ouro' ? 'gold' : plan.id === 'prata' ? 'silver' : 'bronze');
    if (accent === 'gold') {
      return {
        wrapper: 'border-[#F59E0B] bg-gradient-to-b from-[#1E1910] via-[#151719] to-[#121314] shadow-[0_14px_38px_rgba(245,158,11,0.16)]',
        kicker: 'text-[#FBBF24]',
        price: 'text-[#FBBF24]',
        headlineBox: 'bg-[#F59E0B]/12 border-[#F59E0B]/35 text-[#FDE68A]',
        checkColor: 'text-[#FBBF24]',
        button: 'bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] shadow-[0_6px_20px_rgba(245,158,11,0.28)]'
      };
    }
    if (accent === 'silver') {
      return {
        wrapper: 'border-[#CBD5E1]/45 bg-gradient-to-b from-[#1A1D22] via-[#151719] to-[#121314] shadow-[0_12px_32px_rgba(148,163,184,0.1)]',
        kicker: 'text-[#E2E8F0]',
        price: 'text-[#F8FAFC]',
        headlineBox: 'bg-[#E2E8F0]/10 border-[#E2E8F0]/30 text-[#F1F5F9]',
        checkColor: 'text-[#E2E8F0]',
        button: 'bg-[#F3F4F6] hover:bg-white text-[#0C0D0E] shadow-[0_6px_18px_rgba(255,255,255,0.12)]'
      };
    }
    return {
      wrapper: 'border-[#D97706]/40 bg-gradient-to-b from-[#1B1510] via-[#151719] to-[#121314] shadow-lg',
      kicker: 'text-[#FDBA74]',
      price: 'text-[#FDBA74]',
      headlineBox: 'bg-[#D97706]/12 border-[#D97706]/30 text-[#FED7AA]',
      checkColor: 'text-[#FB923C]',
      button: 'bg-[#D97706] hover:bg-[#B45309] text-white'
    };
  };

  // Sparkline data calculation for Area Chart
  const historyData = profile.history;
  const maxSpent = Math.max(...historyData.map((d) => d.spent));
  const displayName = currentUser ? currentUser.name : 'Visitante (Não Cadastrado)';
  const displayMemberCode = currentUser ? currentUser.memberCode : 'SEM CADASTRO';
  const displayPoints = currentUser ? currentUser.points : 0;
  const pointsProgress = Math.min(100, Math.round((displayPoints / profile.nextTierPoints) * 100));

  return (
    <div className="w-full max-w-5xl mx-auto space-y-10 pb-12">
      {/* Editorial Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5 px-2">
        <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#F59E0B] flex items-center justify-center gap-1.5">
          <Crown className="w-3.5 h-3.5" />
          <span>Clube de Assinatura & Fidelidade</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#F3F4F6]">
          Planos Mensais Clube VIP
        </h1>
        <p className="text-sm text-[#9CA3AF] leading-relaxed">
          Escolha um pacote mensal, pague menos por corte e mantenha o visual sempre na régua — sem surpresas na hora de pagar.
        </p>
      </div>

      {noticeMessage && (
        <div className="max-w-xl mx-auto p-3.5 rounded-xl bg-[#2A1715] border border-[#ffb4ab]/30 text-[#ffb4ab] text-xs font-bold text-center animate-in fade-in">
          {noticeMessage}
        </div>
      )}

      {/* Mandatory Client Registration Gate Banner when visitor is not registered/logged in */}
      {!currentUser ? (
        <div className="rounded-2xl bg-[#1A1610] border border-[#F59E0B]/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B] shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-black text-[#F3F4F6] uppercase tracking-wide">
                Cadastro de Cliente Obrigatório para ser VIP
              </h2>
              <p className="text-xs text-[#d8c3ad] leading-relaxed">
                Somente clientes cadastrados podem ativar planos mensais Bronze, Prata ou Ouro. Cadastre-se em segundos para liberar sua assinatura.
              </p>
            </div>
          </div>

          {onOpenAuthModal && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuthModal('client-register', 'vip')}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-[0.98]"
              >
                <UserPlus className="w-4 h-4" />
                <span>Cadastrar como Cliente</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuthModal('client-login', 'vip')}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#151719] hover:bg-[#1D2125] border border-white/15 text-[#F3F4F6] font-bold text-xs"
              >
                Já sou cliente
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#142318]/80 border border-[#25D366]/35 p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5 text-[#d1fae5]">
            <ShieldCheck className="w-4 h-4 text-[#25D366] shrink-0" />
            <span>
              Cliente cadastrado: <strong className="text-white">{currentUser.name}</strong> ({currentUser.phone || currentUser.email})
              {currentActiveVip ? (
                <> · Plano ativo: <strong className="text-[#FBBF24] uppercase">{currentActiveVip.planId}</strong></>
              ) : (
                <> · Pronto para ativar seu plano VIP</>
              )}
            </span>
          </div>
          <span className="text-[11px] font-mono text-[#86efac]">ID #{currentUser.memberCode}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 1: PACOTES MENSAIS VIP BRONZE / PRATA / OURO                      */}
      {/* ========================================================================= */}
      <section aria-label="Planos Mensais Clube VIP" className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          {plans.map((plan) => {
            const styles = getTierStyles(plan);
            const isSubscribed = activeSubscriptionPlanId === plan.id;
            const monthlySavings =
              plan.originalPrice && plan.originalPrice > plan.monthlyPrice
                ? plan.originalPrice - plan.monthlyPrice
                : 0;

            return (
              <div
                key={plan.id}
                className={`relative rounded-2xl border p-6 flex flex-col justify-between transition-all ${styles.wrapper}`}
              >
                <div className="space-y-5">
                  {/* Quiet 1-line kicker metadata + plan title */}
                  <div className="space-y-1.5">
                    <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.1em] ${styles.kicker}`}>
                      <span className="flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5" />
                        {plan.badge}
                      </span>
                      {plan.popular && (
                        <span className="text-[#F59E0B] font-extrabold">Recomendado</span>
                      )}
                    </div>

                    <h2 className="text-2xl font-black tracking-tight text-[#F3F4F6]">
                      {plan.name}
                    </h2>
                  </div>

                  {/* Hero Weekly Benefit Callout (Max Clarity) */}
                  <div className={`p-3.5 rounded-xl border ${styles.headlineBox}`}>
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-80 block mb-0.5">
                      O que está garantido
                    </span>
                    <p className="text-sm sm:text-base font-extrabold leading-snug">
                      {plan.headline}
                    </p>
                  </div>

                  {/* Price & Monthly Promo Savings */}
                  <div className="space-y-1 pb-4 border-b border-white/[0.08]">
                    {plan.originalPrice && plan.originalPrice > plan.monthlyPrice && (
                      <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                        <span className="line-through font-mono">
                          Avulso: {formatCurrencyBRL(plan.originalPrice)}/mês
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#86efac] font-bold">
                          Economia de {formatCurrencyBRL(monthlySavings)}
                        </span>
                      </div>
                    )}

                    <div className="flex items-baseline gap-1.5">
                      <span className={`text-3xl sm:text-4xl font-black font-mono tabular-nums tracking-tight ${styles.price}`}>
                        {formatCurrencyBRL(plan.monthlyPrice)}
                      </span>
                      <span className="text-xs font-semibold text-[#9CA3AF]">/ mês</span>
                    </div>

                    {plan.promoTag && (
                      <p className="text-xs font-semibold text-[#86efac] pt-0.5">
                        {plan.promoTag}
                      </p>
                    )}
                  </div>

                  {/* Clear Checklist */}
                  <ul className="space-y-2.5 text-xs text-[#E5E7EB]">
                    {plan.perks.map((perk, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                        <Check className={`w-4 h-4 shrink-0 mt-0.5 ${styles.checkColor}`} />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Primary Plan CTA */}
                <div className="pt-6 mt-6 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => handleOpenPlanModal(plan)}
                    className={`w-full min-h-[46px] px-4 py-3 rounded-xl font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                      isSubscribed
                        ? 'bg-[#142318] border border-[#25D366]/50 text-[#86efac]'
                        : !currentUser
                        ? 'bg-[#1D2125] hover:bg-[#25282c] border border-[#F59E0B]/40 text-[#FBBF24]'
                        : styles.button
                    }`}
                  >
                    {isSubscribed ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Plano Ativo · Ver Detalhes</span>
                      </>
                    ) : !currentUser ? (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>Cadastre-se p/ Assinar {plan.name}</span>
                      </>
                    ) : (
                      <>
                        <Crown className="w-4 h-4" />
                        <span>Assinar {plan.name}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Simple 3-Step Transparency Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/[0.06]">
          <div className="flex items-start gap-3 p-3">
            <div className="w-9 h-9 rounded-lg bg-[#151719] border border-white/[0.08] flex items-center justify-center text-[#F59E0B] shrink-0">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#F3F4F6]">1. Escolha seu plano mensal</h3>
              <p className="text-[11px] text-[#9CA3AF] mt-0.5 leading-relaxed">
                Bronze, Prata ou Ouro — sem fidelidade forçada e com valor fixo por mês.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3">
            <div className="w-9 h-9 rounded-lg bg-[#151719] border border-white/[0.08] flex items-center justify-center text-[#F59E0B] shrink-0">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#F3F4F6]">2. Ative pelo Pix ou WhatsApp</h3>
              <p className="text-[11px] text-[#9CA3AF] mt-0.5 leading-relaxed">
                Pague a mensalidade via Pix ou confirme direto com nossa recepção em segundos.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3">
            <div className="w-9 h-9 rounded-lg bg-[#151719] border border-white/[0.08] flex items-center justify-center text-[#F59E0B] shrink-0">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#F3F4F6]">3. Corte toda semana sem pagar</h3>
              <p className="text-[11px] text-[#9CA3AF] mt-0.5 leading-relaxed">
                Agende seu horário normalmente e saia sempre alinhado sem cobrar no balcão.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* SECTION 2: CARTÃO DE PONTOS & FREQUÊNCIA DO CLIENTE                       */}
      {/* ========================================================================= */}
      <div className="space-y-6 pt-4 border-t border-white/[0.08]">
        <div className="text-center max-w-xl mx-auto space-y-1.5">
          <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B] flex items-center justify-center gap-1.5">
            <Award className="w-3.5 h-3.5" />
            Seu Cartão de Fidelidade
          </span>
          <h2 className="text-xl md:text-2xl font-extrabold tracking-tight text-[#F3F4F6]">
            Pontos Acumulados & Benefícios Extras
          </h2>
          <p className="text-xs text-[#9CA3AF]">
            Além do plano mensal, cada real gasto em serviços ou produtos gera {vipConfig.pointsPerReal} ponto(s) para trocar por cortes, barba ou bebidas.
          </p>
        </div>

        {/* VIP PASS CARD */}
        <div className="relative mx-auto max-w-2xl rounded-2xl p-[1px] bg-gradient-to-br from-[#F59E0B] via-[#D97706]/40 to-[#78350F] shadow-[0_16px_40px_rgba(245,158,11,0.18)]">
          <div className="relative rounded-2xl bg-gradient-to-b from-[#181a1c] to-[#121314] p-6 sm:p-8 overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-[radial-gradient(ellipse_at_top_right,rgba(245,158,11,0.16),transparent_70%)] pointer-events-none" />

            {/* Card Top */}
            <div className="flex items-start justify-between relative z-10 border-b border-white/[0.08] pb-5 gap-3">
              <div>
                <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B] flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  {currentActiveVip ? 'Assinante Clube VIP' : currentUser ? 'Cliente Cadastrado' : 'Cartão Exclusivo para Clientes'}
                </span>
                <h3 className="text-xl sm:text-2xl font-black tracking-tight text-[#F3F4F6] mt-0.5">
                  {displayName}
                </h3>
                <span className="text-xs text-[#9CA3AF] font-mono">
                  {currentActiveVip
                    ? `Plano VIP ativo desde ${currentActiveVip.startedAt}`
                    : currentUser
                    ? 'Cadastro ativo · Assine um pacote pago abaixo para ter benefícios VIP'
                    : 'Cadastre-se como cliente e assine um plano pago abaixo para virar VIP'}
                </span>
              </div>

              <div className="text-right shrink-0">
                <span className="inline-block text-[10px] font-extrabold tracking-[0.08em] uppercase bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-[#0C0D0E] px-3 py-1 rounded-sm shadow-md">
                  {currentActiveVip
                    ? `VIP ${currentActiveVip.planId.toUpperCase()}`
                    : currentUser
                    ? 'SEM PLANO VIP'
                    : 'NÃO CADASTRADO'}
                </span>
                <span className="text-[11px] text-[#9CA3AF] block mt-1 font-mono">
                  ID: #{displayMemberCode}
                </span>
              </div>
            </div>

            {/* Points & Progress */}
            <div className="py-6 space-y-4 relative z-10">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs text-[#9CA3AF] uppercase tracking-wider block">
                    Saldo de Pontos Acumulados
                  </span>
                  <span className="text-3xl sm:text-4xl font-black text-[#FBBF24] font-mono tabular-nums tracking-tight">
                    {displayPoints.toLocaleString('pt-BR')} <span className="text-lg font-bold text-[#F59E0B]">Pontos</span>
                  </span>
                </div>
                <div className="sm:text-right">
                  <span className="text-xs text-[#9CA3AF] block font-mono">
                    Próximo nível: {vipConfig.blackMinPoints.toLocaleString('pt-BR')} pts
                  </span>
                  <span className="text-xs text-[#F59E0B] font-semibold">
                    Faltam {Math.max(0, vipConfig.blackMinPoints - displayPoints)} pts p/ Black ({vipConfig.blackDiscountPercent}% OFF)
                  </span>
                </div>
              </div>

              <div className="w-full bg-[#0C0D0E] h-2 rounded-full overflow-hidden border border-white/[0.06] p-[1px]">
                <div
                  className="bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] h-full rounded-full transition-all duration-500 shadow-[0_0_12px_rgba(245,158,11,0.5)]"
                  style={{ width: `${pointsProgress}%` }}
                />
              </div>
            </div>

            {/* Card Bottom */}
            <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#9CA3AF] relative z-10">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#F59E0B]" />
                <span className="text-[11px]">Apresente na recepção para pontuar ou usar seu plano</span>
              </div>
              <div className="flex items-center gap-1">
                {[...Array(16)].map((_, i) => (
                  <div
                    key={i}
                    className="h-5 bg-[#F59E0B]/70"
                    style={{ width: i % 2 === 0 ? '2px' : '1px' }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ANALYTICS & LOYALTY CHARTING */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg md:text-xl font-bold text-[#F3F4F6] flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#F59E0B]" />
              Sua Frequência na Barbearia
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Métricas de assiduidade e economia nos cuidados masculinos.
            </p>
          </div>
          <span className="text-xs text-[#9CA3AF] font-mono">Últimos 6 Meses</span>
        </div>

        {/* 3 Metric Widgets */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-4 shadow-lg">
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block">
              Frequência de Visitas
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-[#F3F4F6] font-mono tabular-nums">
                A cada {profile.averageFrequencyDays}
              </span>
              <span className="text-xs text-[#F59E0B] font-semibold">dias</span>
            </div>
            <p className="text-[11px] text-[#9CA3AF] mt-1.5">
              Ritmo ideal para manutenção da linha do fade e contorno de barba.
            </p>
          </div>

          <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-4 shadow-lg">
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block">
              Velocidade Mensal
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-[#F3F4F6] font-mono tabular-nums">
                2.3x
              </span>
              <span className="text-xs text-[#F59E0B] font-semibold">por mês</span>
            </div>
            <p className="text-[11px] text-[#9CA3AF] mt-1.5">
              Com o Clube VIP você corta toda semana pagando muito menos.
            </p>
          </div>

          <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-4 shadow-lg">
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block">
              Total Investido
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-[#FBBF24] font-mono tabular-nums">
                {formatCurrencyBRL(profile.totalSpent)}
              </span>
            </div>
            <p className="text-[11px] text-[#9CA3AF] mt-1.5">
              Acúmulo de {vipConfig.pointsPerReal} ponto(s) a cada R$ 1,00 gasto.
            </p>
          </div>
        </div>

        {/* Dynamic SVG Area Chart */}
        <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-5 shadow-lg space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#F3F4F6]">
              Histórico de Gastos e Visitas Mensais
            </span>
            <span className="text-[#F59E0B] font-mono text-[11px] flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
              Investimento em R$
            </span>
          </div>

          <div className="relative h-44 w-full pt-4">
            <svg className="w-full h-full overflow-visible" viewBox="0 0 500 120" preserveAspectRatio="none">
              <defs>
                <linearGradient id="amberGradientFade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              <line x1="0" y1="30" x2="500" y2="30" stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
              <line x1="0" y1="60" x2="500" y2="60" stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
              <line x1="0" y1="90" x2="500" y2="90" stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />

              {(() => {
                const step = 500 / (historyData.length - 1);
                const points = historyData.map((d, i) => {
                  const x = i * step;
                  const y = 100 - (d.spent / maxSpent) * 80;
                  return `${x},${y}`;
                });
                const areaPath = `M 0,110 L ${points.join(' L ')} L 500,110 Z`;
                const linePath = `M ${points.join(' L ')}`;

                return (
                  <>
                    <path d={areaPath} fill="url(#amberGradientFade)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {historyData.map((d, i) => {
                      const cx = i * step;
                      const cy = 100 - (d.spent / maxSpent) * 80;
                      return (
                        <g key={i}>
                          <circle cx={cx} cy={cy} r="4" fill="#0C0D0E" stroke="#F59E0B" strokeWidth="2" />
                          <text
                            x={cx}
                            y={cy - 10}
                            textAnchor="middle"
                            fill="#FBBF24"
                            fontSize="9"
                            fontFamily="monospace"
                            fontWeight="bold"
                          >
                            R$ {d.spent}
                          </text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>

            <div className="flex items-center justify-between text-[11px] text-[#9CA3AF] font-mono mt-3 px-1 border-t border-white/[0.05] pt-2">
              {historyData.map((d) => (
                <div key={d.month} className="text-center">
                  <span className="block font-semibold text-[#F3F4F6]">{d.month}</span>
                  <span className="text-[10px] text-[#9CA3AF]">{d.visits} visitas</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* REWARDS CATALOG ("Resgatar Benefícios") */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#F3F4F6] flex items-center gap-2">
              <Gift className="w-5 h-5 text-[#F59E0B]" />
              Trocar Pontos por Cortesia
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Use seus pontos acumulados para resgatar produtos, bebidas ou serviços gratuitos.
            </p>
          </div>
          <span className="text-xs text-[#FBBF24] font-mono font-bold">
            Disponível: {displayPoints} pts
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeRewards.map((reward) => {
            const canAfford = displayPoints >= reward.pointsCost;
            return (
              <div
                key={reward.id}
                className={`p-4 rounded-xl border transition-all ${
                  reward.claimed
                    ? 'bg-[#1D2125] border-[#F59E0B]/50'
                    : canAfford
                    ? 'bg-[#151719] hover:bg-[#181a1c] border-white/[0.08]'
                    : 'bg-[#121314] opacity-70 border-white/[0.04]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[10px] uppercase font-bold tracking-wider">
                      <span className="text-[#F59E0B]">{reward.category}</span>
                      {reward.priceValue && (
                        <>
                          <span className="text-[#4B5563]">·</span>
                          <span className="font-mono text-[#86efac]">
                            Equivale a {formatCurrencyBRL(reward.priceValue)}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-[#F3F4F6] mt-0.5">
                      {reward.title}
                    </h3>
                  </div>
                  <span className="text-sm font-mono font-extrabold text-[#FBBF24] whitespace-nowrap">
                    {reward.pointsCost} pts
                  </span>
                </div>

                <p className="text-xs text-[#9CA3AF] mt-2 leading-relaxed">
                  {reward.description}
                </p>

                <div className="mt-4 pt-3 border-t border-white/[0.05] flex items-center justify-between gap-3">
                  {reward.claimed ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#F59E0B] font-mono font-bold">
                        Cupom: {reward.voucherCode}
                      </span>
                      <span className="text-[10px] text-[#9CA3AF]">Válido no balcão</span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#9CA3AF]">
                      {canAfford ? 'Pronto para resgate' : `Faltam ${reward.pointsCost - displayPoints} pontos`}
                    </span>
                  )}

                  <button
                    disabled={!canAfford || reward.claimed}
                    onClick={() => handleRedeem(reward)}
                    className={`min-h-[40px] px-4 rounded-lg text-xs font-bold transition-all ${
                      reward.claimed
                        ? 'bg-[#1D2125] text-[#9CA3AF] cursor-default'
                        : canAfford
                        ? 'bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] shadow-[0_2px_10px_rgba(245,158,11,0.2)] active:scale-[0.98]'
                        : 'bg-[#1D2125] text-[#4B5563] cursor-not-allowed'
                    }`}
                  >
                    {reward.claimed ? 'Resgatado' : 'Resgatar Agora'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: ASSINAR PACOTE MENSAL VIP (PIX OU WHATSAPP)                        */}
      {/* ========================================================================= */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#151719] border border-[#F59E0B]/60 p-5 sm:p-6 shadow-2xl space-y-5">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#F59E0B] flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  Ativação de Plano Mensal
                </span>
                <h3 className="text-xl font-black text-[#F3F4F6] mt-0.5">
                  {selectedPlan.name} — {formatCurrencyBRL(selectedPlan.monthlyPrice)}/mês
                </h3>
                <p className="text-xs text-[#FBBF24] font-semibold mt-0.5">
                  {selectedPlan.headline}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                aria-label="Fechar janela de assinatura"
                className="w-10 h-10 rounded-lg bg-[#0C0D0E] border border-white/10 text-[#9CA3AF] hover:text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!currentUser ? (
              <div className="p-5 rounded-xl bg-[#1A1610] border border-[#F59E0B]/40 text-center space-y-3">
                <Lock className="w-10 h-10 text-[#F59E0B] mx-auto" />
                <h4 className="text-base font-extrabold text-white">
                  Cadastro de Cliente Obrigatório
                </h4>
                <p className="text-xs text-[#d8c3ad] leading-relaxed">
                  Apenas clientes cadastrados podem ativar planos VIP. Crie sua conta ou faça login com seu WhatsApp para vincular o plano ao seu perfil.
                </p>
                {onOpenAuthModal && (
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingPlanId(selectedPlan.id);
                        setSelectedPlan(null);
                        onOpenAuthModal('client-register', 'vip');
                      }}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Cadastrar como Cliente</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingPlanId(selectedPlan.id);
                        setSelectedPlan(null);
                        onOpenAuthModal('client-login', 'vip');
                      }}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0C0D0E] border border-white/15 text-[#F3F4F6] font-bold text-xs"
                    >
                      Já tenho cadastro
                    </button>
                  </div>
                )}
              </div>
            ) : subscriptionConfirmed ? (
              <div className="p-5 rounded-xl bg-[#142318] border border-[#25D366]/40 text-center space-y-3">
                <CheckCircle2 className="w-11 h-11 text-[#25D366] mx-auto" />
                <h4 className="text-base font-extrabold text-white">
                  Solicitação do {selectedPlan.name} registrada!
                </h4>
                <p className="text-xs text-[#d1fae5] leading-relaxed">
                  Plano vinculado ao cadastro de <strong>{currentUser.name}</strong>. Envie o comprovante pelo WhatsApp para liberar seus agendamentos gratuitos na hora.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <a
                    href={buildWhatsAppSubscribeUrl(selectedPlan)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#22c55e] text-[#052e16] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Enviar Comprovante no WhatsApp</span>
                  </a>
                  {onNavigateToBooking && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlan(null);
                        onNavigateToBooking();
                      }}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                    >
                      <Scissors className="w-4 h-4" />
                      <span>Agendar Meu Corte</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Verified Registered Client Identity */}
                <div className="rounded-xl bg-[#142318]/60 border border-[#25D366]/35 p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#86efac] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Cliente Cadastrado Verificado
                    </span>
                    <span className="text-[10px] font-mono text-[#9CA3AF]">
                      ID #{currentUser.memberCode}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div className="bg-[#0C0D0E] border border-white/10 rounded-lg px-3 py-2">
                      <span className="text-[10px] uppercase text-[#9CA3AF] block">Titular do VIP</span>
                      <strong className="text-[#F3F4F6] text-xs">{currentUser.name}</strong>
                    </div>
                    <div className="bg-[#0C0D0E] border border-white/10 rounded-lg px-3 py-2">
                      <span className="text-[10px] uppercase text-[#9CA3AF] block">
                        {currentUser.phone ? 'WhatsApp Vinculado' : 'E-mail Vinculado'}
                      </span>
                      <strong className="text-[#F3F4F6] text-xs font-mono">
                        {currentUser.phone || currentUser.email}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Pix Payment Option */}
                <div className="rounded-xl bg-[#0C0D0E] border border-white/[0.08] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#F3F4F6] flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-[#F59E0B]" />
                      Pagar 1ª Mensalidade via Pix
                    </span>
                    <span className="text-sm font-black font-mono text-[#FBBF24]">
                      {formatCurrencyBRL(selectedPlan.monthlyPrice)}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    {pixQrUrl && (
                      <div className="p-2 bg-white rounded-xl border border-[#F59E0B] shrink-0">
                        <img
                          src={pixQrUrl}
                          alt={`QR Code Pix ${selectedPlan.name}`}
                          className="w-32 h-32 object-contain"
                        />
                      </div>
                    )}

                    <div className="flex-1 w-full space-y-2.5 text-xs">
                      <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                        Favorecido: <strong className="text-[#F3F4F6]">{pixConfig.merchantName}</strong>
                        <br />
                        Chave Pix: <strong className="text-[#FBBF24] font-mono">{pixConfig.key}</strong>
                      </p>

                      {pixPayload && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            readOnly
                            value={pixPayload}
                            onClick={handleCopyPix}
                            className="flex-1 h-10 px-3 bg-[#151719] border border-white/10 rounded-lg text-[#F3F4F6] text-[11px] font-mono truncate"
                          />
                          <button
                            type="button"
                            onClick={handleCopyPix}
                            className="h-10 px-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs flex items-center gap-1.5 shrink-0"
                          >
                            {copiedPix ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedPix ? 'Copiado!' : 'Copiar Pix'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleConfirmPixSubscription}
                    className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Já Fiz o Pix · Ativar Plano</span>
                  </button>

                  <a
                    href={buildWhatsAppSubscribeUrl(selectedPlan)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#86efac] font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Tirar Dúvida / Fechar no WhatsApp</span>
                  </a>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Redeemed Voucher Success Modal */}
      {redeemedVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-2xl bg-[#151719] border border-[#F59E0B] p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B] flex items-center justify-center text-[#F59E0B] mx-auto">
              <Gift className="w-6 h-6" />
            </div>

            <h3 className="text-xl font-extrabold text-[#F3F4F6]">
              Benefício Resgatado!
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Você trocou seus pontos por <strong className="text-[#F3F4F6]">{redeemedVoucher.title}</strong>.
            </p>

            <div className="p-4 rounded-lg bg-[#0C0D0E] border border-white/10 font-mono text-lg font-bold text-[#FBBF24] tracking-wider select-all">
              {redeemedVoucher.code}
            </div>

            <p className="text-[11px] text-[#9CA3AF]">
              Apresente este código ao seu Barbeiro ou na recepção no momento do pagamento.
            </p>

            <button
              onClick={() => setRedeemedVoucher(null)}
              className="w-full h-11 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
