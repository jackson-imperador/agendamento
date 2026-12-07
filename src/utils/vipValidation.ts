import { Appointment, ClientUser, VipSubscriber, VipSubscriptionPlan } from '../types';
import { DEFAULT_VIP_PLANS } from '../data/barberData';

export interface VipAppointmentValidation {
  hasActivePlan: boolean;
  planId?: 'bronze' | 'prata' | 'ouro' | string;
  planName?: string;
  tierColor: 'bronze' | 'silver' | 'gold' | 'none';
  coverageStatus: 'included' | 'partial_discount' | 'quota_exceeded' | 'not_covered' | 'no_plan';
  statusTitle: string;
  barberInstruction: string;
  weeklyUsageLabel?: string;
  discountPercent?: number;
  subscriber?: VipSubscriber;
}

export const normalizePhoneDigits = (phone?: string): string => (phone || '').replace(/\D/g, '');

export const phonesMatch = (phoneA?: string, phoneB?: string): boolean => {
  const a = normalizePhoneDigits(phoneA);
  const b = normalizePhoneDigits(phoneB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 8 && b.length >= 8) {
    return a.slice(-8) === b.slice(-8);
  }
  return false;
};

export const namesMatch = (nameA?: string, nameB?: string): boolean => {
  const a = (nameA || '').trim().toLowerCase();
  const b = (nameB || '').trim().toLowerCase();
  return Boolean(a && b && a === b);
};

export function isRegisteredClientMatch(
  clientName: string,
  clientPhone: string,
  registeredClients: ClientUser[] = [],
  appointments: Appointment[] = []
): boolean {
  const matchesRegistered = registeredClients.some(
    (c) => phonesMatch(c.phone, clientPhone) || namesMatch(c.name, clientName)
  );
  if (matchesRegistered) return true;

  return appointments.some(
    (a) => phonesMatch(a.clientPhone, clientPhone) || namesMatch(a.clientName, clientName)
  );
}

export function planIdToClientTier(planId?: string): ClientUser['tier'] {
  const normalized = (planId || '').trim().toLowerCase();
  if (normalized === 'ouro') return 'Clube Black Imperial';
  if (normalized === 'prata') return 'Membro Ouro';
  if (normalized === 'bronze') return 'Membro Prata';
  return 'Cliente Cadastrado';
}

export function findClientVipSubscription(
  clientName: string,
  clientPhone: string,
  vipSubscribers: VipSubscriber[]
): VipSubscriber | undefined {
  const hasPhone = normalizePhoneDigits(clientPhone).length >= 8;
  return vipSubscribers.find((sub) => {
    if (sub.status !== 'active') return false;
    if (hasPhone && normalizePhoneDigits(sub.clientPhone).length >= 8) {
      return phonesMatch(sub.clientPhone, clientPhone);
    }
    return phonesMatch(sub.clientPhone, clientPhone) || namesMatch(sub.clientName, clientName);
  });
}

/**
 * Returns YYYY-MM-DD of the Sunday that starts the week for a given YYYY-MM-DD date string.
 */
function getWeekStartStr(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() - d.getDay());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function classifyServiceName(serviceName: string): {
  includesCut: boolean;
  isFinishOnly: boolean;
  includesExtras: boolean;
} {
  const lower = (serviceName || '').toLowerCase();
  const isFinishOnly =
    lower.includes('pezinho') ||
    lower.includes('acabamento') ||
    lower.includes('contorno') ||
    lower.includes('sobrancelha');
  const isCombo = lower.includes('combo');
  const includesCut =
    isCombo ||
    lower.includes('corte') ||
    lower.includes('fade') ||
    lower.includes('degrad') ||
    lower.includes('social') ||
    lower.includes('navalhado');
  const includesExtras =
    isCombo ||
    lower.includes('barba') ||
    lower.includes('hidrata') ||
    lower.includes('selagem') ||
    lower.includes('tratamento') ||
    lower.includes('spa');

  return { includesCut, isFinishOnly, includesExtras };
}

export function validateAppointmentVipCoverage(
  appointment: Pick<
    Appointment,
    'id' | 'clientName' | 'clientPhone' | 'serviceName' | 'date' | 'status' | 'vipPlanId'
  >,
  vipSubscribers: VipSubscriber[] = [],
  allAppointments: Appointment[] = [],
  vipPlans: VipSubscriptionPlan[] = DEFAULT_VIP_PLANS
): VipAppointmentValidation {
  const subscriber = findClientVipSubscription(
    appointment.clientName,
    appointment.clientPhone,
    vipSubscribers
  );

  const planId = subscriber?.planId || appointment.vipPlanId;
  if (!planId) {
    return {
      hasActivePlan: false,
      tierColor: 'none',
      coverageStatus: 'no_plan',
      statusTitle: 'Cliente Avulso (Sem Plano VIP)',
      barberInstruction: 'Cobrar valor normal do serviço'
    };
  }

  const normalizedId = planId.toLowerCase();
  const matchedPlan = vipPlans.find((p) => p.id.toLowerCase() === normalizedId);
  const planName =
    matchedPlan?.name ||
    (normalizedId === 'ouro' ? 'VIP Ouro' : normalizedId === 'prata' ? 'VIP Prata' : 'VIP Bronze');

  const tierColor: 'bronze' | 'silver' | 'gold' =
    normalizedId === 'ouro' ? 'gold' : normalizedId === 'prata' ? 'silver' : 'bronze';

  // Count non-cancelled visits for this client in the same week
  const targetWeek = getWeekStartStr(appointment.date);
  const sameClientWeekAppts = allAppointments.filter((a) => {
    if (a.status === 'cancelled') return false;
    if (getWeekStartStr(a.date) !== targetWeek) return false;
    return (
      phonesMatch(a.clientPhone, appointment.clientPhone) ||
      namesMatch(a.clientName, appointment.clientName)
    );
  });

  const cutsThisWeek = sameClientWeekAppts.filter((a) => classifyServiceName(a.serviceName).includesCut);
  const finishesThisWeek = sameClientWeekAppts.filter((a) => {
    const cls = classifyServiceName(a.serviceName);
    return cls.isFinishOnly && !cls.includesCut;
  });

  const currentClassification = classifyServiceName(appointment.serviceName);

  // VIP OURO: Cortes ilimitados na semana + acabamento livre + 20% OFF extras
  if (normalizedId === 'ouro') {
    if (currentClassification.includesCut && !currentClassification.includesExtras) {
      return {
        hasActivePlan: true,
        planId: 'ouro',
        planName,
        tierColor: 'gold',
        coverageStatus: 'included',
        statusTitle: `${planName} Ativo · Incluso no Pacote`,
        barberInstruction: 'Não cobrar corte no balcão (Cortes ilimitados na semana)',
        weeklyUsageLabel: 'Cortes ilimitados',
        subscriber
      };
    }

    if (currentClassification.isFinishOnly && !currentClassification.includesExtras) {
      return {
        hasActivePlan: true,
        planId: 'ouro',
        planName,
        tierColor: 'gold',
        coverageStatus: 'included',
        statusTitle: `${planName} Ativo · Acabamento Incluso`,
        barberInstruction: 'Não cobrar acabamento ("Pezinho") — coberto no plano Ouro',
        weeklyUsageLabel: 'Acabamento ilimitado',
        subscriber
      };
    }

    if (currentClassification.includesCut && currentClassification.includesExtras) {
      return {
        hasActivePlan: true,
        planId: 'ouro',
        planName,
        tierColor: 'gold',
        coverageStatus: 'partial_discount',
        statusTitle: `${planName} Ativo · Corte Incluso + 20% OFF Extras`,
        barberInstruction: 'Corte coberto pelo plano · Cobrar apenas barba/extras com 20% OFF',
        weeklyUsageLabel: 'Cortes ilimitados',
        discountPercent: 20,
        subscriber
      };
    }

    return {
      hasActivePlan: true,
      planId: 'ouro',
      planName,
      tierColor: 'gold',
      coverageStatus: 'partial_discount',
      statusTitle: `${planName} Ativo · 20% OFF em Extras`,
      barberInstruction: 'Barba/tratamento fora dos cortes · Aplicar 20% OFF VIP Ouro',
      weeklyUsageLabel: 'Cortes ilimitados',
      discountPercent: 20,
      subscriber
    };
  }

  // VIP PRATA: 1 corte gratuito/semana + 1 acabamento (Pezinho)/semana + 10% OFF extras
  if (normalizedId === 'prata') {
    const cutCount = Math.max(cutsThisWeek.length, currentClassification.includesCut ? 1 : 0);
    const finishCount = Math.max(
      finishesThisWeek.length,
      currentClassification.isFinishOnly && !currentClassification.includesCut ? 1 : 0
    );

    if (currentClassification.includesCut && !currentClassification.includesExtras) {
      if (cutCount <= 1) {
        return {
          hasActivePlan: true,
          planId: 'prata',
          planName,
          tierColor: 'silver',
          coverageStatus: 'included',
          statusTitle: `${planName} Ativo · Incluso no Pacote`,
          barberInstruction: 'Não cobrar corte no balcão (1º corte da semana liberado)',
          weeklyUsageLabel: `${cutCount}/1 corte na semana`,
          subscriber
        };
      }
      return {
        hasActivePlan: true,
        planId: 'prata',
        planName,
        tierColor: 'silver',
        coverageStatus: 'quota_exceeded',
        statusTitle: `${planName} Ativo · Cota Semanal Usada`,
        barberInstruction: `Cliente já possui ${cutCount} cortes nesta semana — validar cobrança avulsa`,
        weeklyUsageLabel: `${cutCount}/1 corte na semana`,
        subscriber
      };
    }

    if (currentClassification.isFinishOnly && !currentClassification.includesCut) {
      if (finishCount <= 1) {
        return {
          hasActivePlan: true,
          planId: 'prata',
          planName,
          tierColor: 'silver',
          coverageStatus: 'included',
          statusTitle: `${planName} Ativo · Pezinho Incluso`,
          barberInstruction: 'Não cobrar acabamento ("Pezinho") — 1/semana incluso no Prata',
          weeklyUsageLabel: `${finishCount}/1 pezinho na semana`,
          subscriber
        };
      }
      return {
        hasActivePlan: true,
        planId: 'prata',
        planName,
        tierColor: 'silver',
        coverageStatus: 'quota_exceeded',
        statusTitle: `${planName} Ativo · Cota de Pezinho Usada`,
        barberInstruction: 'Acabamento semanal já utilizado — cobrar valor avulso',
        weeklyUsageLabel: `${finishCount}/1 pezinho na semana`,
        subscriber
      };
    }

    if (currentClassification.includesCut && currentClassification.includesExtras) {
      return {
        hasActivePlan: true,
        planId: 'prata',
        planName,
        tierColor: 'silver',
        coverageStatus: 'partial_discount',
        statusTitle: `${planName} Ativo · Corte Incluso + 10% OFF Extras`,
        barberInstruction:
          cutCount <= 1
            ? 'Corte da semana incluso · Cobrar apenas barba/extras com 10% OFF'
            : 'Cota semanal de corte já usada · Aplicar 10% OFF em extras',
        weeklyUsageLabel: `${cutCount}/1 corte na semana`,
        discountPercent: 10,
        subscriber
      };
    }

    return {
      hasActivePlan: true,
      planId: 'prata',
      planName,
      tierColor: 'silver',
      coverageStatus: 'partial_discount',
      statusTitle: `${planName} Ativo · 10% OFF em Extras`,
      barberInstruction: 'Serviço fora da cota de corte/pezinho · Aplicar 10% OFF VIP Prata',
      weeklyUsageLabel: `${cutsThisWeek.length}/1 corte · ${finishesThisWeek.length}/1 pezinho`,
      discountPercent: 10,
      subscriber
    };
  }

  // VIP BRONZE: 1 corte gratuito por semana
  const bronzeCutCount = Math.max(cutsThisWeek.length, currentClassification.includesCut ? 1 : 0);

  if (currentClassification.includesCut && !currentClassification.includesExtras) {
    if (bronzeCutCount <= 1) {
      return {
        hasActivePlan: true,
        planId: 'bronze',
        planName,
        tierColor: 'bronze',
        coverageStatus: 'included',
        statusTitle: `${planName} Ativo · Incluso no Pacote`,
        barberInstruction: 'Não cobrar corte no balcão (1 corte gratuito na semana liberado)',
        weeklyUsageLabel: `${bronzeCutCount}/1 corte na semana`,
        subscriber
      };
    }
    return {
      hasActivePlan: true,
      planId: 'bronze',
      planName,
      tierColor: 'bronze',
      coverageStatus: 'quota_exceeded',
      statusTitle: `${planName} Ativo · Cota Semanal Usada`,
      barberInstruction: `Cliente já utilizou o corte gratuito desta semana (${bronzeCutCount}x) — cobrar avulso`,
      weeklyUsageLabel: `${bronzeCutCount}/1 corte na semana`,
      subscriber
    };
  }

  if (currentClassification.includesCut && currentClassification.includesExtras) {
    return {
      hasActivePlan: true,
      planId: 'bronze',
      planName,
      tierColor: 'bronze',
      coverageStatus: 'partial_discount',
      statusTitle: `${planName} Ativo · Corte Incluso no Combo`,
      barberInstruction:
        bronzeCutCount <= 1
          ? 'Corte da semana coberto pelo VIP Bronze · Cobrar apenas barba/extras avulso'
          : 'Cota semanal já usada · Cobrar valor avulso do combo',
      weeklyUsageLabel: `${bronzeCutCount}/1 corte na semana`,
      subscriber
    };
  }

  return {
    hasActivePlan: true,
    planId: 'bronze',
    planName,
    tierColor: 'bronze',
    coverageStatus: 'not_covered',
    statusTitle: `${planName} Ativo · Serviço Avulso`,
    barberInstruction: 'VIP Bronze cobre apenas 1 corte/semana · Barba ou acabamento é cobrado à parte',
    weeklyUsageLabel: `${cutsThisWeek.length}/1 corte na semana`,
    subscriber
  };
}
