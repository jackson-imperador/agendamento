import { Appointment, BlockedSlot, PixConfig, SlotAvailability } from '../types';

export function formatCurrencyBRL(amount: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2
  }).format(amount);
}

export function formatBrazilPhone(value: string): string {
  let digits = (value || '').replace(/\D/g, '');
  if (digits.length >= 12 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function generateDatesList(): { dateStr: string; dayOfWeek: string; dayNum: string; label: string; isToday: boolean }[] {
  const days = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  
  const result = [];
  const baseDate = new Date(); // Current date

  for (let i = 0; i < 30; i++) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() + i);
    
    // Barbearia IMPERADOR funciona de Terça a Domingo (fechado às Segundas)
    const dayOfWeekIdx = d.getDay();
    if (dayOfWeekIdx === 1) continue;

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    
    const dayOfWeek = days[dayOfWeekIdx];
    const dayNum = String(d.getDate()).padStart(2, '0');
    const monthName = months[d.getMonth()];
    
    let label = `${dayOfWeek}, ${dayNum} ${monthName}`;
    if (i === 0) label = `Hoje, ${dayNum} ${monthName}`;
    else if (i === 1) label = `Amanhã, ${dayNum} ${monthName}`;

    result.push({
      dateStr,
      dayOfWeek,
      dayNum,
      label,
      isToday: i === 0
    });
  }

  return result;
}

export const DEFAULT_BASE_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30'
];

export function computeSlotAvailability(
  baseSlots: string[],
  date: string,
  barberId: string,
  appointments: Appointment[],
  blockedSlots: BlockedSlot[]
): SlotAvailability[] {
  return baseSlots.map((time) => {
    // 1. Check if reserved (pending_approval), confirmed, or currently in progress by a client
    const bookedAppt = appointments.find(
      (a) =>
        (a.status === 'pending_approval' || a.status === 'confirmed' || a.status === 'in_progress') &&
        a.date === date &&
        a.time === time &&
        (barberId === 'any-master' ||
          barberId === 'any-barber' ||
          barberId === 'all' ||
          a.barberId === 'any-master' ||
          a.barberId === 'any-barber' ||
          a.barberId === barberId)
    );

    if (bookedAppt) {
      return {
        time,
        status: bookedAppt.status === 'in_progress' ? 'in_progress' : 'booked',
        bookedBy: bookedAppt.clientName,
        serviceName:
          bookedAppt.status === 'pending_approval'
            ? 'Reservado · Aguardando Liberação'
            : bookedAppt.serviceName,
        appointmentId: bookedAppt.id
      };
    }

    // 2. Check if blocked by owner / barber OR already booked in cloud across other phones
    const blocked = blockedSlots.find(
      (b) =>
        b.date === date &&
        b.time === time &&
        (b.barberId === 'all' ||
          b.barberId === barberId ||
          b.barberId === 'any-master' ||
          b.barberId === 'any-barber' ||
          barberId === 'all' ||
          barberId === 'any-master' ||
          barberId === 'any-barber')
    );

    if (blocked) {
      if (blocked.id.startsWith('cloud-booked-')) {
        return {
          time,
          status: 'booked',
          bookedBy: 'Cliente Agendado',
          serviceName: 'Horário Reservado'
        };
      }
      return {
        time,
        status: 'blocked',
        blockReason: blocked.reason || 'Não Trabalhando / Pausa'
      };
    }

    return {
      time,
      status: 'available'
    };
  });
}

export function computeAnyBarberSlotAvailability(
  baseSlots: string[],
  date: string,
  barberIds: string[],
  appointments: Appointment[],
  blockedSlots: BlockedSlot[]
): SlotAvailability[] {
  const validBarberIds = barberIds.filter(Boolean);
  if (validBarberIds.length === 0) {
    return computeSlotAvailability(baseSlots, date, 'any-master', appointments, blockedSlots);
  }
  if (validBarberIds.length === 1) {
    return computeSlotAvailability(baseSlots, date, validBarberIds[0], appointments, blockedSlots);
  }

  const perBarberSlots = validBarberIds.map((id) =>
    computeSlotAvailability(baseSlots, date, id, appointments, blockedSlots)
  );

  return baseSlots.map((time, idx) => {
    const slotsAtTime = perBarberSlots.map((arr) => arr[idx]);
    const availableSlot = slotsAtTime.find((s) => s.status === 'available');
    if (availableSlot) return availableSlot;

    const inProgressSlot = slotsAtTime.find((s) => s.status === 'in_progress');
    if (inProgressSlot) return inProgressSlot;

    const bookedSlot = slotsAtTime.find((s) => s.status === 'booked');
    if (bookedSlot) return bookedSlot;

    return slotsAtTime[0] || { time, status: 'blocked', blockReason: 'Não Trabalhando / Pausa' };
  });
}

export function countClientsAhead(
  appointments: Appointment[],
  date: string,
  targetTime: string,
  barberId?: string
): { totalAhead: number; inProgressCount: number; confirmedAheadCount: number } {
  const activeOnDate = appointments.filter((a) => {
    const isActive =
      a.status === 'pending_approval' || a.status === 'confirmed' || a.status === 'in_progress';
    const matchesDate = a.date === date;
    const matchesBarber =
      !barberId ||
      barberId === 'all' ||
      barberId === 'any-master' ||
      a.barberId === 'any-master' ||
      a.barberId === barberId;
    return isActive && matchesDate && matchesBarber;
  });

  const inProgressList = activeOnDate.filter((a) => a.status === 'in_progress');
  const confirmedBeforeTarget = activeOnDate.filter(
    (a) => (a.status === 'confirmed' || a.status === 'pending_approval') && a.time < targetTime
  );

  // Deduplicate by id in case in_progress is also before targetTime
  const aheadMap = new Map<string, Appointment>();
  inProgressList.forEach((a) => aheadMap.set(a.id, a));
  confirmedBeforeTarget.forEach((a) => aheadMap.set(a.id, a));

  return {
    totalAhead: aheadMap.size,
    inProgressCount: inProgressList.length,
    confirmedAheadCount: confirmedBeforeTarget.length
  };
}

/**
 * Real acoustic chime sound generated via Web Audio API.
 * Triggered automatically when a client confirms an appointment or receives a call.
 */
export function playNotificationChime(): void {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    // Tone 1: E5 (659.25Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, ctx.currentTime);
    gain1.gain.setValueAtTime(0.22, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.4);

    // Tone 2: B5 (987.77Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(987.77, ctx.currentTime + 0.12);
    gain2.gain.setValueAtTime(0.25, ctx.currentTime + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(ctx.currentTime + 0.12);
    osc2.stop(ctx.currentTime + 0.65);

    // Tone 3: E6 harmonic bell (1318.5Hz)
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(1318.5, ctx.currentTime + 0.25);
    gain3.gain.setValueAtTime(0.2, ctx.currentTime + 0.25);
    gain3.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.85);
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    osc3.start(ctx.currentTime + 0.25);
    osc3.stop(ctx.currentTime + 0.85);
  } catch (err) {
    console.warn('Audio chime notice:', err);
  }
}

/**
 * Creates a direct WhatsApp notification dispatch link targeted at the professional's registered number.
 */
export type WhatsAppAppointmentPayload = {
  id: string;
  clientName: string;
  clientPhone: string;
  serviceName: string;
  dateFormatted: string;
  time: string;
  price: number;
  baseServicePrice?: number;
  specialDateFee?: number;
  barberName?: string;
  paymentMethod?: 'pix' | 'presencial';
  paymentType?: 'sinal' | 'total' | 'presencial';
  pixAmount?: number;
  pixStatus?: 'pending' | 'paid';
  paymentStatus?: 'pending' | 'partial' | 'paid';
  clientPaymentChoice?: 'paid_with_receipt' | 'not_paid';
  coveredByVipPlan?: boolean;
  status?: 'pending_approval' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
};

export function resolveAppointmentFeeAmount(
  appointment: {
    price: number;
    specialDateFee?: number;
    paymentType?: 'sinal' | 'total' | 'presencial';
    pixAmount?: number;
    baseServicePrice?: number;
  },
  pixConfig?: Pick<PixConfig, 'specialFeeEnabled' | 'specialFeeAmount' | 'fixedDepositAmount' | 'depositPercentage'>
): number {
  if (!appointment || appointment.price <= 0) return 0;
  if (appointment.specialDateFee && appointment.specialDateFee > 0) {
    return Math.min(appointment.specialDateFee, appointment.price);
  }
  if (
    appointment.paymentType === 'sinal' &&
    appointment.pixAmount &&
    appointment.pixAmount > 0 &&
    appointment.pixAmount < appointment.price - 0.01
  ) {
    return appointment.pixAmount;
  }
  if (
    pixConfig?.specialFeeEnabled &&
    pixConfig.specialFeeAmount &&
    pixConfig.specialFeeAmount > 0 &&
    pixConfig.specialFeeAmount < appointment.price - 0.01
  ) {
    return pixConfig.specialFeeAmount;
  }
  if (
    pixConfig?.fixedDepositAmount &&
    pixConfig.fixedDepositAmount > 0 &&
    pixConfig.fixedDepositAmount < appointment.price - 0.01
  ) {
    return pixConfig.fixedDepositAmount;
  }
  return Math.min(15, appointment.price);
}

export function getWhatsAppPaymentSummaryLines(appointment: WhatsAppAppointmentPayload): {
  headlineStatus: string;
  statusLabel: string;
  paymentMethodLabel: string;
  paidAmount: number;
  remainingAmount: number;
  receiptLine?: string;
  isPaidDeclaration: boolean;
  isPartialPaid: boolean;
  isVerifiedPaid: boolean;
  isVipFree: boolean;
} {
  const hasSpecialFee = Boolean(appointment.specialDateFee && appointment.specialDateFee > 0);
  const isVerifiedPartialPaid =
    appointment.paymentStatus === 'partial' ||
    (appointment.paymentStatus !== 'paid' &&
      appointment.pixStatus === 'paid' &&
      appointment.paymentType === 'sinal' &&
      typeof appointment.pixAmount === 'number' &&
      appointment.pixAmount > 0 &&
      appointment.pixAmount < appointment.price - 0.01);
  const isVerifiedFullPaid =
    appointment.paymentStatus === 'paid' ||
    (!isVerifiedPartialPaid && appointment.pixStatus === 'paid');
  const isVipFree = Boolean(appointment.coveredByVipPlan && !hasSpecialFee);

  if (isVipFree) {
    return {
      headlineStatus: '👑 PAGAMENTO: JÁ PAGO (INCLUSO NO PLANO VIP ATIVO)',
      statusLabel: '👑 JÁ PAGO · Plano VIP Ativo',
      paymentMethodLabel: 'Assinatura Clube VIP Ativa',
      paidAmount: 0,
      remainingAmount: 0,
      isPaidDeclaration: true,
      isPartialPaid: false,
      isVerifiedPaid: true,
      isVipFree: true,
    };
  }

  if (isVerifiedPartialPaid) {
    const rawFeePaid =
      appointment.pixAmount && appointment.pixAmount > 0 && appointment.pixAmount < appointment.price
        ? appointment.pixAmount
        : appointment.specialDateFee && appointment.specialDateFee > 0
        ? appointment.specialDateFee
        : Math.min(15, appointment.price);
    const paidAmount = Math.min(rawFeePaid, appointment.price);
    const remainingAmount = Math.max(0, appointment.price - paidAmount);
    const isPartialPaid = remainingAmount > 0.01;

    return {
      headlineStatus: isPartialPaid
        ? hasSpecialFee
          ? `✅ TAXA PAGA (${formatCurrencyBRL(paidAmount)} CONFIRMADA) — FALTA ${formatCurrencyBRL(remainingAmount)} DO SERVIÇO NA BARBEARIA`
          : `✅ SINAL/TAXA PAGO (${formatCurrencyBRL(paidAmount)} CONFIRMADO) — FALTA ${formatCurrencyBRL(remainingAmount)} DO SERVIÇO NA BARBEARIA`
        : `✅ PAGAMENTO: TAXA CONFIRMADA (${formatCurrencyBRL(paidAmount)} — QUITADO)`,
      statusLabel: isPartialPaid
        ? `✅ Taxa ${formatCurrencyBRL(paidAmount)} Paga · Falta ${formatCurrencyBRL(remainingAmount)}`
        : `✅ Taxa Paga (${formatCurrencyBRL(paidAmount)} — Quitado)`,
      paymentMethodLabel: isPartialPaid
        ? 'Pix · Somente Taxa Paga (Serviço na Barbearia)'
        : 'Pix · Taxa Paga (Serviço VIP)',
      paidAmount,
      remainingAmount,
      isPaidDeclaration: true,
      isPartialPaid,
      isVerifiedPaid: true,
      isVipFree: false,
    };
  }

  if (isVerifiedFullPaid) {
    return {
      headlineStatus: '✅ PAGAMENTO: TODO O SERVIÇO PAGO (CONFIRMADO PELA BARBEARIA)',
      statusLabel: '✅ Pago Tudo (Quitado)',
      paymentMethodLabel:
        appointment.paymentMethod === 'pix'
          ? 'Pix · Serviço Todo Pago (Conferido)'
          : 'Pago Todo o Serviço / Quitado na Barbearia',
      paidAmount: appointment.price,
      remainingAmount: 0,
      isPaidDeclaration: true,
      isPartialPaid: false,
      isVerifiedPaid: true,
      isVipFree: false,
    };
  }

  if (appointment.clientPaymentChoice === 'paid_with_receipt') {
    const rawPaid =
      appointment.pixAmount && appointment.pixAmount > 0 ? appointment.pixAmount : appointment.price;
    const paidAmount = Math.min(rawPaid, appointment.price);
    const remainingAmount = Math.max(0, appointment.price - paidAmount);
    const isPartialPaid = remainingAmount > 0.01;

    return {
      headlineStatus: isPartialPaid
        ? hasSpecialFee
          ? `⚠️ PAGAMENTO: PAGO PARCIAL (TAXA PIX ${formatCurrencyBRL(paidAmount)}) — FALTA ${formatCurrencyBRL(remainingAmount)} NO LOCAL`
          : `⚠️ PAGAMENTO: PAGO PARCIAL (SINAL PIX ${formatCurrencyBRL(paidAmount)}) — FALTA ${formatCurrencyBRL(remainingAmount)} NO LOCAL`
        : `✅ PAGAMENTO: JÁ PAGO VIA PIX (${formatCurrencyBRL(paidAmount)}) — CONFERIR COMPROVANTE`,
      statusLabel: isPartialPaid
        ? hasSpecialFee
          ? `⚠️ TAXA PIX PAGA (${formatCurrencyBRL(paidAmount)}) · FALTA ${formatCurrencyBRL(remainingAmount)}`
          : `⚠️ SINAL PIX PAGO (${formatCurrencyBRL(paidAmount)}) · FALTA ${formatCurrencyBRL(remainingAmount)}`
        : `✅ JÁ PAGO VIA PIX (${formatCurrencyBRL(paidAmount)})`,
      paymentMethodLabel: isPartialPaid
        ? hasSpecialFee
          ? 'Pix (Só Taxa p/ Marcar a Vez — Serviço na Barbearia)'
          : 'Pix (Sinal de Reserva — Restante na Barbearia)'
        : 'Pix (Valor Total)',
      paidAmount,
      remainingAmount,
      receiptLine: isPartialPaid
        ? hasSpecialFee
          ? `Estou enviando o comprovante da taxa (${formatCurrencyBRL(paidAmount)}) abaixo. O serviço (${formatCurrencyBRL(remainingAmount)}) será pago à parte na barbearia.`
          : `Estou enviando o comprovante do sinal (${formatCurrencyBRL(paidAmount)}) abaixo. Falta pagar ${formatCurrencyBRL(remainingAmount)} na barbearia.`
        : 'Estou enviando o comprovante logo abaixo para conferência.',
      isPaidDeclaration: true,
      isPartialPaid,
      isVerifiedPaid: false,
      isVipFree: false,
    };
  }

  const serviceValForMsg =
    appointment.baseServicePrice ?? Math.max(0, appointment.price - (appointment.specialDateFee || 0));

  return {
    headlineStatus: `❌ PAGAMENTO: AINDA NÃO PAGO — COBRAR ${formatCurrencyBRL(appointment.price)} NO LOCAL`,
    statusLabel: `❌ AINDA NÃO PAGO (${formatCurrencyBRL(appointment.price)} a pagar)`,
    paymentMethodLabel:
      appointment.paymentMethod === 'pix'
        ? 'Pix Pendente (ainda não enviado)'
        : 'Pagar Depois / Presencial na Barbearia',
    paidAmount: 0,
    remainingAmount: appointment.price,
    receiptLine: hasSpecialFee
      ? `Ainda não foi pago (Serviço ${formatCurrencyBRL(serviceValForMsg)} + Taxa à parte p/ marcar a vez ${formatCurrencyBRL(appointment.specialDateFee!)} = Total ${formatCurrencyBRL(appointment.price)}).`
      : `Cliente ainda não realizou o pagamento — cobrar ${formatCurrencyBRL(appointment.price)} na barbearia ou via Pix antes do horário.`,
    isPaidDeclaration: false,
    isPartialPaid: false,
    isVerifiedPaid: false,
    isVipFree: false,
  };
}

export function formatBarberWhatsAppMessage(appointment: WhatsAppAppointmentPayload): string {
  const hasSpecialFee = Boolean(appointment.specialDateFee && appointment.specialDateFee > 0);
  const servicePriceVal =
    appointment.baseServicePrice ?? Math.max(0, appointment.price - (appointment.specialDateFee || 0));
  const p = getWhatsAppPaymentSummaryLines(appointment);

  const paidAnswerText = p.isVipFree
    ? 'SIM — Incluso no Plano VIP Ativo'
    : p.isVerifiedPaid
    ? p.isPartialPaid
      ? `SOMENTE A TAXA/SINAL PAGA (${formatCurrencyBRL(p.paidAmount)} conferido — Falta ${formatCurrencyBRL(p.remainingAmount)} do serviço)`
      : `SIM — Todo o Serviço Pago e Conferido (${formatCurrencyBRL(p.paidAmount)})`
    : p.isPaidDeclaration
    ? p.isPartialPaid
      ? `PARCIAL — Pagou Taxa/Sinal ${formatCurrencyBRL(p.paidAmount)} via Pix (Falta ${formatCurrencyBRL(p.remainingAmount)})`
      : `SIM — Já Pagou Todo o Serviço ${formatCurrencyBRL(p.paidAmount)} via Pix (Conferir Comprovante)`
    : 'NÃO — Ainda Não Pagou';

  const serviceBreakdownLines = hasSpecialFee
    ? `• *Valor do Serviço*: ${appointment.coveredByVipPlan ? 'R$ 0,00 (Plano VIP)' : formatCurrencyBRL(servicePriceVal)}\n` +
      `• *Taxa p/ Marcar a Vez (À Parte)*: + ${formatCurrencyBRL(appointment.specialDateFee!)} _(não desconta do serviço)_\n`
    : '';

  const paidValueDisplay = p.isVipFree ? 'Incluso no Plano VIP' : formatCurrencyBRL(p.paidAmount);
  const remainingValueDisplay =
    p.remainingAmount <= 0.01
      ? 'R$ 0,00 (Quitado)'
      : `*${formatCurrencyBRL(p.remainingAmount)}* _(cobrar na barbearia)_`;

  const isPendingApproval = appointment.status === 'pending_approval' || !appointment.status;
  const headerLine = isPendingApproval
    ? `⏳ *RESERVA AGUARDANDO SUA LIBERAÇÃO - BARBEARIA IMPERADOR* 👑\n` +
      `_(Cliente reservou o horário e aguarda sua confirmação após conferir o pagamento)_`
    : `🚨 *NOVO AGENDAMENTO - BARBEARIA IMPERADOR* 👑`;

  return (
    `${headerLine}\n` +
    `*${p.headlineStatus}*\n\n` +
    `💈 *Barbeiro*: ${appointment.barberName || 'NEM BARBEIRO'}\n` +
    `👤 *Cliente*: ${appointment.clientName}\n` +
    `📱 *WhatsApp do Cliente*: ${appointment.clientPhone}\n` +
    `✂️ *Serviço*: ${appointment.serviceName}\n` +
    `📅 *Data*: ${appointment.dateFormatted} às *${appointment.time}*\n\n` +
    `💳 *INFORMAÇÕES DO PAGAMENTO*:\n` +
    `• *Já Pagou?*: *${paidAnswerText}*\n` +
    `• *Forma*: ${p.paymentMethodLabel}\n` +
    serviceBreakdownLines +
    `• *Valor Total*: ${formatCurrencyBRL(appointment.price)}\n` +
    `• *Já Pago*: *${paidValueDisplay}*\n` +
    `• *Falta Pagar*: ${remainingValueDisplay}\n` +
    (p.receiptLine ? `📎 *Comprovante / Obs*: ${p.receiptLine}\n` : '') +
    `\n🔖 *Código*: #${appointment.id}\n` +
    `_Confira e libere este horário no Painel da Barbearia._`
  );
}

export function formatBarberWhatsAppUrl(
  barberPhone?: string,
  appointment?: WhatsAppAppointmentPayload
): string {
  const cleanPhone = (barberPhone || '(21) 97425-6339').replace(/\D/g, '');
  const fullPhone = cleanPhone.length <= 11 ? `55${cleanPhone}` : cleanPhone;

  if (!appointment) {
    return `https://wa.me/${fullPhone}`;
  }

  const msg = formatBarberWhatsAppMessage(appointment);
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
}

export function formatClientApprovalWhatsAppMessage(
  appointment: WhatsAppAppointmentPayload
): string {
  const p = getWhatsAppPaymentSummaryLines(appointment);
  const paymentLine = p.isVipFree
    ? 'Incluso no Plano VIP Ativo'
    : p.isVerifiedPaid
    ? p.isPartialPaid
      ? `Taxa paga (${formatCurrencyBRL(p.paidAmount)}) · Falta pagar *${formatCurrencyBRL(p.remainingAmount)}* do serviço na barbearia`
      : `Pago todo o serviço (${formatCurrencyBRL(p.paidAmount)} — Quitado)`
    : p.isPaidDeclaration
    ? p.isPartialPaid
      ? `Taxa/Sinal informado (${formatCurrencyBRL(p.paidAmount)}) · Falta pagar ${formatCurrencyBRL(p.remainingAmount)} na barbearia`
      : `Pago total informado (${formatCurrencyBRL(p.paidAmount)})`
    : `A pagar na barbearia (${formatCurrencyBRL(appointment.price)})`;

  return (
    `✅ *HORÁRIO CONFIRMADO E LIBERADO!*\n` +
    `*Barbearia IMPERADOR* 👑\n\n` +
    `Olá *${appointment.clientName}*! Seu agendamento foi conferido e *CONFIRMADO* com sucesso:\n\n` +
    `✂️ *Serviço*: ${appointment.serviceName}\n` +
    `💈 *Barbeiro*: ${appointment.barberName || 'NEM BARBEIRO'}\n` +
    `📅 *Data e Hora*: ${appointment.dateFormatted} às *${appointment.time}*\n` +
    `💳 *Pagamento*: ${paymentLine}\n\n` +
    `Te esperamos na barbearia! Qualquer dúvida é só responder por aqui.`
  );
}

export function formatClientApprovalWhatsAppUrl(
  clientPhone?: string,
  appointment?: WhatsAppAppointmentPayload
): string {
  const cleanPhone = (clientPhone || '').replace(/\D/g, '');
  if (!cleanPhone) return '';
  const fullPhone = cleanPhone.length <= 11 ? `55${cleanPhone}` : cleanPhone;
  if (!appointment) {
    return `https://wa.me/${fullPhone}`;
  }
  const msg = formatClientApprovalWhatsAppMessage(appointment);
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
}


