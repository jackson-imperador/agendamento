import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Scissors, Sparkles, Check, ChevronRight, Clock, Star, Calendar, ShieldCheck, UserCheck, Lock, AlertCircle, Ban, AlertTriangle, ShieldAlert, Users, UserPlus, Phone, ArrowRight, Eye, EyeOff, Copy } from 'lucide-react';
import { Barber, Service, Appointment, BlockedSlot, SlotAvailability, ClientUser, BlockedClient, VipSubscriber, VipClubConfig } from '../types';
import { SERVICES_CATALOG, MASTER_BARBERS, DEFAULT_VIP_PLANS, INITIAL_CLIENT_USER } from '../data/barberData';
import { formatCurrencyBRL, generateDatesList, computeSlotAvailability, computeAnyBarberSlotAvailability, countClientsAhead, DEFAULT_BASE_TIME_SLOTS, formatBrazilPhone } from '../utils/formatters';
import { validateAppointmentVipCoverage, phonesMatch } from '../utils/vipValidation';
import { VipValidationBadge } from './VipValidationBadge';
import { PixPaymentCard } from './PixPaymentCard';
import { PixConfig, DEFAULT_PIX_CONFIG, getSpecialDateFeeForDate } from '../utils/pix';
import { QrCode, Mail } from 'lucide-react';
import {
  findClientByCredentialsInCloud,
  getClientPrimaryCloudId,
} from '../services/firestoreSync';

interface BookingWizardProps {
  preselectedBarberId?: string;
  preselectedServiceId?: string;
  preselectedDate?: string;
  preselectedTime?: string;
  preselectNonce?: number;
  onStepChange?: (step: number) => void;
  onBookingConfirmed: (appointment: Appointment) => void;
  onOpenServiceDetails?: (service: Service) => void;
  onRequireAuthForBooking?: (serviceId?: string) => void;
  services?: Service[];
  barbers?: Barber[];
  appointments?: Appointment[];
  blockedSlots?: BlockedSlot[];
  baseTimeSlots?: string[];
  currentUser?: ClientUser | null;
  registeredClients?: ClientUser[];
  onQuickClientAuth?: (user: ClientUser) => void;
  onLogoutClient?: () => void;
  onOpenAuthModal?: () => void;
  pixConfig?: PixConfig;
  blockedClients?: BlockedClient[];
  vipSubscribers?: VipSubscriber[];
  vipConfig?: VipClubConfig;
  shopWhatsApp?: string;
}

export const BookingWizard: React.FC<BookingWizardProps> = ({
  preselectedBarberId,
  preselectedServiceId,
  preselectedDate,
  preselectedTime,
  preselectNonce = 0,
  onStepChange,
  onBookingConfirmed,
  onOpenServiceDetails,
  onRequireAuthForBooking,
  services = SERVICES_CATALOG,
  barbers = MASTER_BARBERS,
  appointments = [],
  blockedSlots = [],
  baseTimeSlots = DEFAULT_BASE_TIME_SLOTS,
  currentUser,
  registeredClients = [],
  onQuickClientAuth,
  onLogoutClient,
  onOpenAuthModal,
  pixConfig = DEFAULT_PIX_CONFIG,
  blockedClients = [],
  vipSubscribers = [],
  vipConfig,
  shopWhatsApp = '(21) 97425-6339',
}) => {
  const wizardCardRef = useRef<HTMLDivElement | null>(null);

  const [paymentOption, setPaymentOption] = useState<'pix-sinal' | 'pix-total' | 'presencial'>(() => {
    if (pixConfig.bookingPaymentPolicy === 'require_payment') {
      return (pixConfig.depositPercentage || 100) >= 100 ? 'pix-total' : 'pix-sinal';
    }
    return 'presencial';
  });
  const [isPixPaid, setIsPixPaid] = useState<boolean>(false);
  const [copiedPixKeySummary, setCopiedPixKeySummary] = useState<boolean>(false);
  // Wizard state (logged-out visitors always stay at Step 1 until authenticated)
  const [currentStep, setCurrentStep] = useState<number>(() => {
    if (!currentUser) return 1;
    if (preselectedDate && preselectedTime) return 3;
    if (preselectedBarberId && preselectedServiceId) return 3;
    if (preselectedServiceId) return 2;
    return 1;
  });

  useEffect(() => {
    onStepChange?.(currentStep);
  }, [currentStep, onStepChange]);

  const [selectedService, setSelectedService] = useState<Service>(() => {
    return (
      services.find((s) => s.id === preselectedServiceId) ||
      services[0]
    );
  });

  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(() => {
    return (
      barbers.find((b) => b.id === preselectedBarberId) ||
      barbers[0]
    );
  });

  const datesList = useMemo(() => generateDatesList(), []);
  const [selectedDate, setSelectedDate] = useState<string>(preselectedDate || datesList[0]?.dateStr || '');
  const hasManuallySelectedDateRef = useRef<boolean>(Boolean(preselectedDate));

  const barberIds = useMemo(() => barbers.map((b) => b.id), [barbers]);

  // Calculate live slot availability based on booked appointments and owner blocks
  const computedSlots: SlotAvailability[] = useMemo(() => {
    if (!selectedBarber) {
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
      selectedBarber.id,
      appointments,
      blockedSlots
    );
  }, [baseTimeSlots, selectedDate, selectedBarber, barberIds, appointments, blockedSlots]);

  const [selectedTime, setSelectedTime] = useState<string>(preselectedTime || '14:00');

  const selectedSlotStatus = useMemo(
    () => computedSlots.find((s) => s.time === selectedTime)?.status,
    [computedSlots, selectedTime]
  );
  const isSelectedSlotAvailable = selectedSlotStatus === 'available';

  const goToStepFast = (nextStep: number) => {
    setCurrentStep(nextStep);
    requestAnimationFrame(() => {
      if (wizardCardRef.current) {
        const rect = wizardCardRef.current.getBoundingClientRect();
        if (rect.top < 64 || rect.top > window.innerHeight * 0.45) {
          wizardCardRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
        }
      }
    });
  };

  useEffect(() => {
    if (!currentUser && currentStep !== 1) {
      setCurrentStep(1);
    }
  }, [currentUser, currentStep]);

  useEffect(() => {
    if (preselectedServiceId) {
      const found = services.find((s) => s.id === preselectedServiceId);
      if (found) setSelectedService(found);
    }
  }, [preselectedServiceId, services]);

  useEffect(() => {
    if (preselectedBarberId) {
      const found = barbers.find((b) => b.id === preselectedBarberId);
      if (found) setSelectedBarber(found);
    }
  }, [preselectedBarberId, barbers]);

  useEffect(() => {
    if (preselectedDate) {
      hasManuallySelectedDateRef.current = true;
      setSelectedDate(preselectedDate);
    }
    if (preselectedTime) setSelectedTime(preselectedTime);
  }, [preselectedDate, preselectedTime, preselectNonce]);

  useEffect(() => {
    if (!currentUser || preselectNonce === 0) return;
    if (preselectedDate && preselectedTime) {
      goToStepFast(3);
    } else if (preselectedServiceId && preselectedBarberId) {
      goToStepFast(3);
    } else if (preselectedServiceId) {
      goToStepFast(2);
    } else {
      goToStepFast(1);
    }
  }, [preselectNonce, currentUser, preselectedServiceId, preselectedBarberId, preselectedDate, preselectedTime]);

  // If current selectedTime is already booked or blocked, auto-select first available slot
  useEffect(() => {
    const isCurrentValid = computedSlots.some((s) => s.time === selectedTime && s.status === 'available');
    if (!isCurrentValid) {
      const firstAvailable = computedSlots.find((s) => s.status === 'available');
      if (firstAvailable) {
        setSelectedTime(firstAvailable.time);
      }
    }
  }, [computedSlots, selectedTime]);

  const slotSummary = useMemo(() => {
    const available = computedSlots.filter((s) => s.status === 'available').length;
    const inProgress = computedSlots.filter((s) => s.status === 'in_progress').length;
    const booked = computedSlots.filter((s) => s.status === 'booked').length;
    const blocked = computedSlots.filter((s) => s.status === 'blocked').length;
    return { available, inProgress, booked, blocked };
  }, [computedSlots]);

  const queueForSelectedTime = useMemo(() => {
    return countClientsAhead(
      appointments,
      selectedDate,
      selectedTime,
      selectedBarber ? selectedBarber.id : 'any-master'
    );
  }, [appointments, selectedDate, selectedTime, selectedBarber]);

  // Date-level occupancy summary for the date carousel (includes owner blocks & bookings)
  const dateOccupancyMap = useMemo(() => {
    const map: Record<
      string,
      {
        availableCount: number;
        bookedCount: number;
        blockedCount: number;
        level: 'free' | 'partial' | 'full' | 'closed';
      }
    > = {};

    const totalSlots = Math.max(1, baseTimeSlots.length);

    datesList.forEach((d) => {
      const slotsForDay = selectedBarber
        ? computeSlotAvailability(baseTimeSlots, d.dateStr, selectedBarber.id, appointments, blockedSlots)
        : computeAnyBarberSlotAvailability(baseTimeSlots, d.dateStr, barberIds, appointments, blockedSlots);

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

      map[d.dateStr] = { availableCount, bookedCount, blockedCount, level };
    });

    return map;
  }, [datesList, baseTimeSlots, selectedBarber, barberIds, appointments, blockedSlots]);

  // If no explicit date was chosen yet and the current date has zero open slots, jump to the first open date
  useEffect(() => {
    if (preselectedDate || hasManuallySelectedDateRef.current) return;
    const currentOcc = dateOccupancyMap[selectedDate];
    if (currentOcc && currentOcc.availableCount > 0) return;
    const firstOpen = datesList.find((d) => (dateOccupancyMap[d.dateStr]?.availableCount ?? 0) > 0);
    if (firstOpen && firstOpen.dateStr !== selectedDate) {
      setSelectedDate(firstOpen.dateStr);
    }
  }, [preselectedDate, datesList, dateOccupancyMap, selectedDate]);

  // Client Details Form (auto-filled if user is logged in as an affiliated member)
  const [clientName, setClientName] = useState(currentUser?.name || '');
  const [clientPhone, setClientPhone] = useState(currentUser?.phone || '');
  const [clientEmail, setClientEmail] = useState(currentUser?.email || '');
  const [clientNotes, setClientNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [quickAuthTab, setQuickAuthTab] = useState<'register' | 'login'>('register');
  const [quickPassword, setQuickPassword] = useState('');
  const [showQuickPassword, setShowQuickPassword] = useState(false);
  const [quickAuthError, setQuickAuthError] = useState<string | null>(null);
  const [quickAuthBusy, setQuickAuthBusy] = useState(false);

  useEffect(() => {
    if (currentUser) {
      if (currentUser.name) setClientName(currentUser.name);
      if (currentUser.phone) setClientPhone(currentUser.phone);
      if (currentUser.email) setClientEmail(currentUser.email);
      setQuickAuthError(null);
    }
  }, [currentUser]);

  // Check if client is restricted/blocked by phone, email or name
  const isClientBlocked = useMemo(() => {
    if (!blockedClients || blockedClients.length === 0) return null;
    const cleanPhone = (clientPhone || '').replace(/\D/g, '');
    const cleanEmail = (clientEmail || '').trim().toLowerCase();
    const cleanName = (clientName || '').trim().toLowerCase();

    return (
      blockedClients.find((b) => {
        const bClean = (b.phone || '').replace(/\D/g, '');
        if (bClean && cleanPhone && (bClean === cleanPhone || bClean.endsWith(cleanPhone) || cleanPhone.endsWith(bClean))) {
          return true;
        }
        if (b.email && cleanEmail && b.email.trim().toLowerCase() === cleanEmail) {
          return true;
        }
        if (b.name && cleanName && b.name.trim().toLowerCase() === cleanName) {
          return true;
        }
        return false;
      }) || null
    );
  }, [blockedClients, clientPhone, clientEmail, clientName]);

  const bookingVipValidation = useMemo(() => {
    return validateAppointmentVipCoverage(
      {
        id: 'preview',
        clientName: clientName || 'Cliente',
        clientPhone: clientPhone || '',
        serviceName: selectedService.name,
        date: selectedDate,
        status: 'confirmed'
      },
      vipSubscribers,
      appointments,
      vipConfig?.plans || DEFAULT_VIP_PLANS
    );
  }, [clientName, clientPhone, selectedService.name, selectedDate, vipSubscribers, appointments, vipConfig]);

  const isCoveredByActiveVip = bookingVipValidation.coverageStatus === 'included';
  const specialDateFeeInfo = useMemo(
    () => getSpecialDateFeeForDate(selectedDate, pixConfig, isCoveredByActiveVip),
    [selectedDate, pixConfig, isCoveredByActiveVip]
  );
  const effectiveServicePrice = isCoveredByActiveVip ? 0 : selectedService.price;
  const specialFeeAmount = specialDateFeeInfo.active ? specialDateFeeInfo.amount : 0;
  const totalBookingAmount = effectiveServicePrice + specialFeeAmount;
  const isSpecialFeePaymentMandatory = specialDateFeeInfo.active && specialDateFeeInfo.requireUpfrontPix;

  const bookingPolicy = pixConfig.bookingPaymentPolicy || 'free_or_optional';
  const isPaymentRequiredForBooking =
    (bookingPolicy === 'require_payment' && !isCoveredByActiveVip) || isSpecialFeePaymentMandatory;

  useEffect(() => {
    setIsPixPaid(false);
  }, [selectedDate, specialFeeAmount, isCoveredByActiveVip, selectedService.id]);

  useEffect(() => {
    if (isCoveredByActiveVip && specialFeeAmount > 0 && paymentOption !== 'pix-total') {
      setPaymentOption('pix-total');
      setIsPixPaid(false);
      return;
    }
    if (isPaymentRequiredForBooking && paymentOption === 'presencial') {
      setPaymentOption(
        specialFeeAmount > 0
          ? 'pix-sinal'
          : (pixConfig.depositPercentage || 100) >= 100
          ? 'pix-total'
          : 'pix-sinal'
      );
      setIsPixPaid(false);
    }
  }, [isCoveredByActiveVip, specialFeeAmount, isPaymentRequiredForBooking, paymentOption, pixConfig.depositPercentage]);

  const triggerBookingAuthGate = (serviceId?: string) => {
    if (onRequireAuthForBooking) {
      onRequireAuthForBooking(serviceId);
    } else if (onOpenAuthModal) {
      onOpenAuthModal();
    }
  };

  const handleNextStep = () => {
    if (!currentUser) {
      triggerBookingAuthGate(selectedService.id);
      return;
    }
    if (currentStep === 3 && !isSelectedSlotAvailable) {
      return;
    }
    if (currentStep < 4) {
      goToStepFast(currentStep + 1);
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      goToStepFast(currentStep - 1);
    }
  };

  const buildQuickForgotPasswordUrl = () => {
    const cleanShopPhone = (shopWhatsApp || '(21) 97425-6339').replace(/\D/g, '');
    const fullPhone = cleanShopPhone.length <= 11 ? `55${cleanShopPhone}` : cleanShopPhone;
    const identifier = clientPhone.trim() || clientEmail.trim() || 'meu cadastro';
    const msg = `Olá! Esqueci minha senha de acesso na Barbearia IMPERADOR (${identifier}). Pode definir uma nova senha no painel ADM pra mim?`;
    return `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
  };

  const handleQuickRegister = async () => {
    if (quickAuthBusy) return;
    setQuickAuthError(null);
    const cleanName = clientName.trim();
    const rawPhone = clientPhone.trim();
    const cleanPhoneDigits = rawPhone.replace(/\D/g, '');
    const cleanEmail = clientEmail.trim().toLowerCase();
    const cleanPass = quickPassword.trim();
    const hasValidPhone = cleanPhoneDigits.length >= 8 && !rawPhone.includes('@');
    const hasValidEmail = cleanEmail.includes('@') && cleanEmail.includes('.');

    if (cleanName.length < 2) {
      setQuickAuthError('Informe seu nome completo para continuar.');
      return;
    }
    if (!hasValidPhone && !hasValidEmail) {
      setQuickAuthError('Informe pelo menos um Celular/WhatsApp com DDD ou um E-mail válido.');
      return;
    }
    if (cleanPhoneDigits.length > 0 && cleanPhoneDigits.length < 8) {
      setQuickAuthError('Digite o número completo do celular/WhatsApp com DDD (ex: 21 99999-9999).');
      return;
    }
    if (cleanEmail.length > 0 && !hasValidEmail) {
      setQuickAuthError('Digite um e-mail válido (ex: nome@gmail.com).');
      return;
    }
    if (cleanPass.length < 4) {
      setQuickAuthError('Crie uma senha de login com pelo menos 4 caracteres para poder entrar depois.');
      return;
    }

    setQuickAuthBusy(true);
    try {
      const localMatch = registeredClients.find(
        (c) =>
          (hasValidPhone && phonesMatch(c.phone, rawPhone)) ||
          (hasValidEmail && c.email && c.email.trim().toLowerCase() === cleanEmail)
      );
      const cloudMatch = await findClientByCredentialsInCloud({
        phone: hasValidPhone ? rawPhone : undefined,
        email: hasValidEmail ? cleanEmail : undefined,
      });
      const existingMatch = cloudMatch || localMatch || null;

      if (existingMatch && existingMatch.password) {
        if (cleanPass === existingMatch.password) {
          setQuickPassword('');
          onQuickClientAuth?.({
            ...existingMatch,
            name: cleanName || existingMatch.name,
            phone: hasValidPhone ? formatBrazilPhone(rawPhone) || rawPhone : existingMatch.phone,
            email: hasValidEmail ? cleanEmail : existingMatch.email,
          });
          return;
        }
        setQuickAuthError(
          'Este celular ou e-mail já tem cadastro. Toque em "Já Tenho Cadastro" ao lado para entrar.'
        );
        setQuickAuthTab('login');
        return;
      }

      const formattedPhone = hasValidPhone ? formatBrazilPhone(rawPhone) || rawPhone : existingMatch?.phone || '';
      const finalEmail = hasValidEmail ? cleanEmail : existingMatch?.email || '';
      const deterministicId = getClientPrimaryCloudId({
        id: existingMatch?.id,
        phone: formattedPhone,
        email: finalEmail,
        name: cleanName,
      });

      const userToAuth: ClientUser = existingMatch
        ? {
            ...existingMatch,
            id: deterministicId,
            name: cleanName,
            phone: formattedPhone,
            email: finalEmail,
            password: cleanPass,
          }
        : {
            id: deterministicId,
            name: cleanName,
            email: finalEmail,
            phone: formattedPhone,
            password: cleanPass,
            memberCode: `IMP-${Math.floor(1000 + Math.random() * 9000)}`,
            tier: 'Cliente Cadastrado',
            points: 0,
            joinedDate: new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date()),
          };

      setQuickPassword('');
      if (onQuickClientAuth) {
        onQuickClientAuth(userToAuth);
      } else if (onOpenAuthModal) {
        onOpenAuthModal();
      }
    } finally {
      setQuickAuthBusy(false);
    }
  };

  const handleQuickLogin = async () => {
    if (quickAuthBusy) return;
    setQuickAuthError(null);
    const rawIdentifier = clientPhone.trim();
    const isEmailAttempt = rawIdentifier.includes('@');
    const cleanPhone = isEmailAttempt ? '' : rawIdentifier;
    const cleanEmail = isEmailAttempt ? rawIdentifier.toLowerCase() : clientEmail.trim().toLowerCase();
    const cleanPass = quickPassword.trim();

    if (!cleanPhone && !cleanEmail) {
      setQuickAuthError('Digite seu Celular/WhatsApp com DDD ou E-mail cadastrado.');
      return;
    }
    if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 8) {
      setQuickAuthError('Digite seu WhatsApp completo com DDD ou seu E-mail para entrar.');
      return;
    }

    setQuickAuthBusy(true);
    try {
      const allKnownClients = [
        ...registeredClients,
        ...(registeredClients.some((c) => c.id === INITIAL_CLIENT_USER.id) ? [] : [INITIAL_CLIENT_USER]),
      ];
      const localMatched = allKnownClients.find(
        (c) =>
          (cleanPhone && phonesMatch(c.phone, cleanPhone)) ||
          (cleanEmail && c.email && c.email.trim().toLowerCase() === cleanEmail)
      );
      const cloudMatched = await findClientByCredentialsInCloud({
        phone: cleanPhone || undefined,
        email: cleanEmail || undefined,
      });

      const matched: ClientUser | null = cloudMatched
        ? {
            ...(localMatched || cloudMatched),
            ...cloudMatched,
            password: cloudMatched.password || localMatched?.password,
          }
        : localMatched || null;

      if (!matched) {
        setQuickAuthError('Cadastro ainda não encontrado. Toque em "Novo Cliente" ao lado para cadastrar em segundos.');
        return;
      }

      if (matched.password) {
        if (!cleanPass) {
          setQuickAuthError('Digite sua senha de acesso para entrar.');
          return;
        }
        if (cleanPass !== matched.password) {
          setQuickAuthError('Senha incorreta. Confira ou peça nova senha no WhatsApp abaixo.');
          return;
        }
      } else if (cleanPass.length > 0 && cleanPass.length < 4) {
        setQuickAuthError('Crie uma senha com pelo menos 4 dígitos para proteger sua conta.');
        return;
      }

      const userToAuth =
        !matched.password && cleanPass.length >= 4 ? { ...matched, password: cleanPass } : matched;
      setQuickPassword('');
      if (onQuickClientAuth) {
        onQuickClientAuth(userToAuth);
      } else if (onOpenAuthModal) {
        onOpenAuthModal();
      }
    } finally {
      setQuickAuthBusy(false);
    }
  };

  const handleConfirm = () => {
    if (!currentUser) {
      setQuickAuthError('Cadastro obrigatório: conclua o cadastro rápido acima para confirmar seu horário.');
      return;
    }
    if (isClientBlocked) {
      return;
    }
    if (!isSelectedSlotAvailable) {
      return;
    }
    if (isPaymentRequiredForBooking && !isPixPaid) {
      return;
    }
    setIsSubmitting(true);
    setTimeout(() => {
      const selectedDateObj = datesList.find((d) => d.dateStr === selectedDate);
      const depositPercent = pixConfig.depositPercentage || 50;
      const standardDeposit = pixConfig.fixedDepositAmount || (totalBookingAmount * (depositPercent / 100));
      const hasUpfrontPixRequirement = isPaymentRequiredForBooking || (!isCoveredByActiveVip && paymentOption.startsWith('pix'));

      const pixAmountVal = !hasUpfrontPixRequirement
        ? 0
        : isCoveredByActiveVip && specialFeeAmount > 0
        ? specialFeeAmount
        : paymentOption === 'pix-sinal'
        ? (specialFeeAmount > 0 ? specialFeeAmount : standardDeposit)
        : paymentOption === 'pix-total'
        ? totalBookingAmount
        : 0;

      const resolvedPaymentMethod: Appointment['paymentMethod'] =
        isCoveredByActiveVip && specialFeeAmount === 0
          ? 'presencial'
          : paymentOption === 'presencial' && !isPaymentRequiredForBooking
          ? 'presencial'
          : 'pix';

      const resolvedPaymentType: Appointment['paymentType'] =
        resolvedPaymentMethod === 'presencial'
          ? 'presencial'
          : isCoveredByActiveVip && specialFeeAmount > 0
          ? 'total'
          : paymentOption === 'pix-sinal'
          ? 'sinal'
          : 'total';

      const isFreeVipOnly = isCoveredByActiveVip && specialFeeAmount === 0;
      const finalAppointmentPrice = specialFeeAmount > 0 ? totalBookingAmount : selectedService.price;

      // Always assign a concrete available barber so that slot is locked everywhere cleanly
      const assignedBarber =
        selectedBarber ||
        barbers.find((b) =>
          computeSlotAvailability(baseTimeSlots, selectedDate, b.id, appointments, blockedSlots).some(
            (s) => s.time === selectedTime && s.status === 'available'
          )
        ) ||
        barbers[0] ||
        null;

      const resolvedName = currentUser.name.trim() || clientName.trim() || 'Cliente';
      const resolvedPhone = currentUser.phone.trim() || currentUser.email?.trim() || 'Via E-mail';

      const newAppt: Appointment = {
        id: `IMP-${Math.floor(1000 + Math.random() * 9000)}`,
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        barberId: assignedBarber ? assignedBarber.id : 'any-master',
        barberName: assignedBarber ? assignedBarber.name : 'Barbeiro Designado',
        date: selectedDate,
        dateFormatted: selectedDateObj ? selectedDateObj.label : selectedDate,
        time: selectedTime,
        price: finalAppointmentPrice,
        baseServicePrice: specialFeeAmount > 0 ? effectiveServicePrice : undefined,
        specialDateFee: specialFeeAmount > 0 ? specialFeeAmount : undefined,
        specialDateFeeLabel: specialFeeAmount > 0 ? specialDateFeeInfo.label : undefined,
        durationMinutes: selectedService.durationMinutes,
        status: 'confirmed',
        paymentMethod: resolvedPaymentMethod,
        paymentType: resolvedPaymentType,
        pixAmount: pixAmountVal,
        pixStatus: isFreeVipOnly ? 'paid' : 'pending',
        paymentStatus: isFreeVipOnly ? 'paid' : 'pending',
        clientPaymentChoice: isFreeVipOnly
          ? undefined
          : isPixPaid && resolvedPaymentMethod === 'pix'
          ? 'paid_with_receipt'
          : resolvedPaymentMethod === 'presencial'
          ? 'not_paid'
          : undefined,
        clientName: resolvedName,
        clientPhone: resolvedPhone,
        clientNotes:
          clientNotes +
          (isPixPaid && resolvedPaymentMethod === 'pix'
            ? specialFeeAmount > 0
              ? ` [Pix taxa/reserva ${formatCurrencyBRL(pixAmountVal)} informado — conferir comprovante no banco]`
              : ' [Pix informado pelo cliente — conferir comprovante no banco]'
            : ''),
        vipPlanId: bookingVipValidation.hasActivePlan ? bookingVipValidation.planId : undefined,
        vipPlanName: bookingVipValidation.hasActivePlan ? bookingVipValidation.planName : undefined,
        coveredByVipPlan: bookingVipValidation.coverageStatus === 'included',
        createdAt: new Date().toISOString()
      };
      setIsSubmitting(false);
      setIsPixPaid(false);
      setCurrentStep(1);
      onBookingConfirmed(newAppt);
    }, 600);
  };

  return (
    <div ref={wizardCardRef} className="w-full max-w-4xl mx-auto space-y-6 scroll-mt-24 min-w-0">
      {/* Step Indicator Header */}
      <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-3 sm:p-4 md:p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#F59E0B]/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 border-b border-white/[0.05] pb-4">
          <div className="min-w-0">
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Agendamento Exclusivo
            </span>
            <h1 className="text-lg sm:text-xl md:text-2xl font-extrabold tracking-tight text-[#F3F4F6] mt-0.5">
              {currentStep === 1 && '1. Selecione o Serviço'}
              {currentStep === 2 && '2. Escolha o Barbeiro'}
              {currentStep === 3 && '3. Defina Data e Horário'}
              {currentStep === 4 && '4. Resumo e Confirmação VIP'}
            </h1>
          </div>

          {/* Stepper Progress Bar */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none">
            {[1, 2, 3, 4].map((step) => {
              const isActive = currentStep === step;
              const isPassed = currentStep > step;
              return (
                <button
                  key={step}
                  onClick={() => {
                    if (isPassed) goToStepFast(step);
                  }}
                  disabled={!isPassed && !isActive}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-all shrink-0 ${
                    isActive
                      ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                      : isPassed
                      ? 'bg-[#1D2125] text-[#FBBF24] border border-[#F59E0B]/30 hover:border-[#F59E0B]'
                      : 'bg-[#121314] text-[#4B5563] border border-white/[0.04]'
                  }`}
                >
                  {isPassed ? (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  ) : (
                    <span>0{step}</span>
                  )}
                  <span className="hidden sm:inline">
                    {step === 1 && 'Serviço'}
                    {step === 2 && 'Barbeiro'}
                    {step === 3 && 'Horário'}
                    {step === 4 && 'Resumo'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Step Content */}
        <div className="pt-4">
          {/* STEP 1: SERVICE SELECTION */}
          {currentStep === 1 && (
            <div className="space-y-4">
              {!currentUser && (
                <div className="p-3 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 text-xs text-[#FDE68A]">
                    <Lock className="w-4 h-4 text-[#F59E0B] shrink-0" />
                    <span>
                      <strong>Cadastro obrigatório:</strong> toque no serviço desejado para entrar ou se cadastrar rapidamente.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerBookingAuthGate()}
                    className="px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-[11px] uppercase tracking-wider shrink-0 self-start sm:self-auto transition-all active:scale-95"
                  >
                    Entrar / Cadastrar
                  </button>
                </div>
              )}

              <p className="text-xs sm:text-sm text-[#9CA3AF]">
                Toque no serviço desejado para avançar imediatamente para a escolha do barbeiro.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3.5 pt-1">
                {services.map((svc) => {
                  const isSelected = selectedService.id === svc.id;
                  return (
                    <div
                      key={svc.id}
                      onClick={() => {
                        setSelectedService(svc);
                        if (!currentUser) {
                          triggerBookingAuthGate(svc.id);
                          return;
                        }
                        goToStepFast(2);
                      }}
                      className={`relative rounded-xl cursor-pointer transition-all duration-150 border overflow-hidden flex flex-col justify-between active:scale-[0.98] ${
                        isSelected
                          ? 'bg-[#1D2125] border-[#F59E0B] shadow-[0_8px_24px_-4px_rgba(245,158,11,0.25)] ring-1 ring-[#F59E0B]'
                          : 'bg-[#121314] hover:bg-[#181a1c] border-white/[0.08]'
                      }`}
                    >
                      {/* Photo Header (Visual do Corte) */}
                      <div className="relative w-full aspect-[4/3] sm:h-32 bg-[#0C0D0E] overflow-hidden">
                        {svc.imageFit === 'contain' && (
                          <img
                            src={svc.imageUrl}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-md opacity-30 scale-125"
                          />
                        )}
                        <img
                          src={svc.imageUrl}
                          alt={svc.name}
                          className={`relative z-10 w-full h-full ${
                            svc.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                          } ${
                            svc.imagePosition === 'top' ? 'object-top' : svc.imagePosition === 'bottom' ? 'object-bottom' : 'object-center'
                          }`}
                          loading="lazy"
                        />
                        <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#121314] via-transparent to-black/35 pointer-events-none" />

                        {svc.popular && (
                          <span className="absolute top-1.5 left-1.5 z-30 text-[9px] font-bold tracking-wider uppercase bg-[#F59E0B] text-[#0C0D0E] px-1.5 py-0.5 rounded shadow-sm">
                            Top
                          </span>
                        )}

                        {/* Selected Checkmark Badge */}
                        <div className={`absolute top-1.5 right-1.5 z-30 w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center border shadow-md transition-all ${
                          isSelected
                            ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0C0D0E]'
                            : 'border-white/40 bg-black/60 text-transparent'
                        }`}>
                          <Check className={`w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3] ${isSelected ? 'text-[#0C0D0E]' : 'opacity-0'}`} />
                        </div>

                        {/* Duration */}
                        <span className="absolute bottom-1.5 right-1.5 z-30 text-[9px] sm:text-[10px] font-mono font-bold bg-black/80 backdrop-blur-md text-[#F59E0B] px-1.5 py-0.5 rounded border border-[#F59E0B]/30">
                          {svc.durationMinutes} min
                        </span>
                      </div>

                      <div className="p-2 sm:p-3 flex-1 flex flex-col justify-between space-y-2">
                        <div>
                          <h3 className="text-xs sm:text-sm font-bold text-[#F3F4F6] line-clamp-2 leading-tight">
                            {svc.name}
                          </h3>
                          <p className="text-[10px] text-[#9CA3AF] line-clamp-1 mt-0.5">
                            {svc.shortDesc || svc.description}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-1">
                          <span className="text-xs sm:text-sm font-black text-[#FBBF24] font-mono tabular-nums">
                            {formatCurrencyBRL(svc.price)}
                          </span>

                          {onOpenServiceDetails && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenServiceDetails(svc);
                              }}
                              className="px-1.5 sm:px-2 py-1 rounded text-[10px] sm:text-xs font-semibold text-[#9CA3AF] hover:text-[#F59E0B] hover:bg-[#F59E0B]/10 underline decoration-white/20 underline-offset-2 transition-colors cursor-pointer shrink-0"
                            >
                              Ver Foto
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Step Action */}
              <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/[0.05]">
                <div className="text-xs text-[#9CA3AF]">
                  Serviço selecionado: <strong className="text-[#F3F4F6]">{selectedService.name}</strong> ({formatCurrencyBRL(selectedService.price)})
                </div>
                <button
                  onClick={handleNextStep}
                  className="h-[46px] px-5 rounded-md bg-[#F59E0B] text-[#0C0D0E] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#D97706] transition-all shadow-[0_4px_16px_rgba(245,158,11,0.2)] active:scale-[0.98]"
                >
                  <span>{currentUser ? 'Continuar para Barbeiro' : 'Entrar e Agendar'}</span>
                  <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: BARBER SELECTION */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs sm:text-sm text-[#9CA3AF]">
                  Toque no profissional para ir direto à escolha do horário.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      triggerBookingAuthGate(selectedService.id);
                      return;
                    }
                    setSelectedBarber(null);
                    goToStepFast(3);
                  }}
                  className="text-xs text-[#F59E0B] hover:underline whitespace-nowrap self-start sm:self-auto"
                >
                  Qualquer Barbeiro Disponível ➔
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 pt-1">
                {barbers.map((barber) => {
                  const isSelected = selectedBarber?.id === barber.id;
                  return (
                    <div
                      key={barber.id}
                      onClick={() => {
                        if (!currentUser) {
                          triggerBookingAuthGate(selectedService.id);
                          return;
                        }
                        setSelectedBarber(barber);
                        goToStepFast(3);
                      }}
                      className={`relative p-3.5 sm:p-4 rounded-lg cursor-pointer transition-all duration-150 border flex gap-3 sm:gap-4 active:scale-[0.98] ${
                        isSelected
                          ? 'bg-[#1D2125] border-[#F59E0B] shadow-[0_8px_24px_-4px_rgba(0,0,0,0.6)] ring-1 ring-[#F59E0B]/30'
                          : 'bg-[#121314] hover:bg-[#181a1c] border-white/[0.07]'
                      }`}
                    >
                      {/* Barber Photo with fallback styling */}
                      <div className="relative w-20 h-24 rounded-md overflow-hidden bg-[#292A2B] shrink-0 border border-white/[0.08]">
                        {barber.imageFit === 'contain' && (
                          <img
                            src={barber.photoUrl}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover blur-sm opacity-25 scale-125"
                          />
                        )}
                        <img
                          src={barber.photoUrl}
                          alt={barber.name}
                          referrerPolicy="no-referrer"
                          className={`relative z-10 w-full h-full ${
                            barber.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                          } ${
                            barber.imagePosition === 'center'
                              ? 'object-center'
                              : barber.imagePosition === 'bottom'
                              ? 'object-bottom'
                              : 'object-top'
                          }`}
                          onError={(e) => {
                            // Fallback if image fails
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                        <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-1 pointer-events-none">
                          <span className="text-[10px] font-mono text-[#FBBF24] flex items-center gap-0.5">
                            ★ {barber.rating}
                          </span>
                        </div>
                      </div>

                      {/* Barber Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1">
                          <div className="min-w-0">
                            <h3 className="text-sm md:text-base font-bold text-[#F3F4F6] truncate">
                              {barber.name}
                            </h3>
                            <span className="text-xs text-[#F59E0B] font-medium block truncate">
                              {barber.nickname}
                            </span>
                          </div>
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-all ${
                            isSelected
                              ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0C0D0E]'
                              : 'border-white/20 bg-transparent'
                          }`}>
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </div>

                        <p className="text-xs text-[#9CA3AF] line-clamp-2 mt-1.5">
                          {barber.bio}
                        </p>

                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {barber.specialties.slice(0, 2).map((spec, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] font-medium text-[#9CA3AF] bg-[#1D2125] border border-white/[0.06] px-2 py-0.5 rounded-sm"
                            >
                              {spec}
                            </span>
                          ))}
                        </div>

                        <div className="mt-3 text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-[#F59E0B] shrink-0" />
                          <span className="truncate">Próximo horário: <strong className="text-[#F3F4F6]">{barber.availableNext}</strong></span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="pt-4 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-white/[0.05]">
                <button
                  onClick={handlePrevStep}
                  className="px-4 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6] text-left"
                >
                  ← Voltar para Serviços
                </button>
                <button
                  onClick={handleNextStep}
                  className="h-[46px] px-5 rounded-md bg-[#F59E0B] text-[#0C0D0E] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#D97706] transition-all shadow-[0_4px_16px_rgba(245,158,11,0.2)] active:scale-[0.98]"
                >
                  <span>Continuar para Horário</span>
                  <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: DATE & TIME SELECTION */}
          {currentStep === 3 && (
            <div className="space-y-6">
              {/* Date Horizontal Carousel */}
              <div>
                <label className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block mb-2.5">
                  1. Selecione a Data
                </label>
                <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                  {datesList.map((d) => {
                    const isSelected = selectedDate === d.dateStr;
                    const dateOcc = dateOccupancyMap[d.dateStr];
                    const dateSpecialFee = getSpecialDateFeeForDate(d.dateStr, pixConfig, isCoveredByActiveVip);
                    return (
                      <button
                        key={d.dateStr}
                        type="button"
                        onClick={() => {
                          hasManuallySelectedDateRef.current = true;
                          setSelectedDate(d.dateStr);
                        }}
                        className={`min-w-[86px] py-2.5 px-3 rounded-md flex flex-col items-center justify-center transition-all border shrink-0 ${
                          isSelected
                            ? 'bg-[#1D2125] border-[#F59E0B] text-[#F3F4F6] shadow-[0_4px_16px_rgba(245,158,11,0.2)]'
                            : dateOcc?.level === 'closed'
                            ? 'bg-[#121214] hover:bg-[#17171a] border-white/[0.04] text-[#6B7280] opacity-75'
                            : dateSpecialFee.active
                            ? 'bg-[#1a150c] hover:bg-[#221b10] border-[#F59E0B]/40 text-[#FDE68A]'
                            : 'bg-[#121314] hover:bg-[#181a1c] border-white/[0.07] text-[#9CA3AF]'
                        }`}
                      >
                        <span className={`text-[10px] font-bold tracking-wider ${isSelected ? 'text-[#F59E0B]' : 'text-[#9CA3AF]'}`}>
                          {d.dayOfWeek}
                        </span>
                        <span className="text-lg font-extrabold font-mono tabular-nums leading-tight mt-0.5">
                          {d.dayNum}
                        </span>
                        {d.isToday && (
                          <span className="text-[9px] text-[#FBBF24] font-medium mt-0.5">
                            Hoje
                          </span>
                        )}
                        {dateSpecialFee.active && (
                          <span className="mt-1 text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/40">
                            +{formatCurrencyBRL(dateSpecialFee.amount).replace(',00', '')} à parte
                          </span>
                        )}
                        {/* Mini date occupancy pill */}
                        <span
                          className={`mt-1 text-[8px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                            dateOcc?.level === 'closed'
                              ? 'bg-[#201515] text-[#ffb4ab]'
                              : dateOcc?.level === 'full'
                              ? 'bg-red-500/20 text-red-300'
                              : dateOcc?.level === 'partial'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {dateOcc?.level === 'closed'
                            ? 'Fechado'
                            : dateOcc?.level === 'full'
                            ? 'Lotado'
                            : dateOcc?.level === 'partial'
                            ? 'Parcial'
                            : 'Livre'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {specialDateFeeInfo.active && (
                  <div className="mt-2.5 p-3 rounded-xl bg-[#221A10] border border-[#F59E0B]/45 flex items-start gap-2.5 text-xs text-[#FDE68A] animate-in fade-in">
                    <Sparkles className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <strong className="block text-[#FBBF24]">
                        {specialDateFeeInfo.label}: + {formatCurrencyBRL(specialDateFeeInfo.amount)} (À Parte)
                      </strong>
                      <p className="text-[11px] text-[#d8c3ad] leading-snug">
                        <strong className="text-white">Importante:</strong> este valor de{' '}
                        <strong className="text-[#FBBF24]">{formatCurrencyBRL(specialDateFeeInfo.amount)}</strong> é cobrado{' '}
                        <strong className="text-white">à parte</strong> apenas para <strong className="text-white">marcar a vez / garantir sua vaga</strong> — ele{' '}
                        <strong className="text-white">NÃO paga nem desconta</strong> do valor do serviço ({formatCurrencyBRL(effectiveServicePrice)})
                        {effectiveServicePrice > 0 && (
                          <> (Total: Serviço {formatCurrencyBRL(effectiveServicePrice)} + Taxa {formatCurrencyBRL(specialDateFeeInfo.amount)} = <strong className="text-[#FBBF24]">{formatCurrencyBRL(totalBookingAmount)}</strong>)</>
                        )}
                        {specialDateFeeInfo.requireUpfrontPix && ', exigindo Pix prévio para confirmar.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Horizontal Time Chips */}
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                  <label className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF]">
                    2. Quadro de Horários (Livres, Ocupados e Folgas)
                  </label>
                  <span className="text-xs text-[#9CA3AF]">Duração: {selectedService.durationMinutes} min</span>
                </div>

                {/* Live Availability & Queue Overview Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3.5 text-[11px]">
                  <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between">
                    <span className="text-emerald-300 font-semibold">Livres / Vagos</span>
                    <strong className="font-mono text-emerald-300 text-xs">{slotSummary.available}</strong>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-between">
                    <span className="text-amber-300 font-semibold">Ocupados</span>
                    <strong className="font-mono text-amber-300 text-xs">{slotSummary.booked}</strong>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-sky-500/10 border border-sky-500/25 flex items-center justify-between">
                    <span className="text-sky-300 font-semibold">Em Atendimento</span>
                    <strong className="font-mono text-sky-300 text-xs">{slotSummary.inProgress}</strong>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-[#201515] border border-[#ffb4ab]/25 flex items-center justify-between">
                    <span className="text-[#ffb4ab] font-semibold">Não Trabalha</span>
                    <strong className="font-mono text-[#ffb4ab] text-xs">{slotSummary.blocked}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {computedSlots.map((slot) => {
                    const isSelected = selectedTime === slot.time && slot.status === 'available';

                    if (slot.status === 'in_progress') {
                      return (
                        <div
                          key={slot.time}
                          className="min-h-[54px] px-2 py-1.5 bg-[#0f1924] border border-sky-400/50 rounded-md flex flex-col items-center justify-center text-sky-300 text-xs font-mono cursor-not-allowed select-none relative shadow-[0_0_12px_rgba(56,189,248,0.12)]"
                          title={`Horário ${slot.time} em atendimento no momento`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
                            <span className="font-bold">{slot.time}</span>
                          </div>
                          <span className="text-[9px] text-sky-300 font-sans uppercase font-bold tracking-tight mt-0.5">
                            Em Andamento
                          </span>
                        </div>
                      );
                    }

                    if (slot.status === 'booked') {
                      return (
                        <div
                          key={slot.time}
                          className="min-h-[54px] px-2 py-1.5 bg-[#1c1610] border border-[#F59E0B]/30 rounded-md flex flex-col items-center justify-center text-[#FBBF24]/80 text-xs font-mono cursor-not-allowed select-none relative"
                          title={`Horário ${slot.time} ocupado por outro cliente`}
                        >
                          <div className="flex items-center gap-1">
                            <Lock className="w-3 h-3 text-[#F59E0B]/70" />
                            <span className="line-through">{slot.time}</span>
                          </div>
                          <span className="text-[9px] text-[#F59E0B] font-sans uppercase font-bold tracking-tight mt-0.5">
                            Ocupado
                          </span>
                        </div>
                      );
                    }

                    if (slot.status === 'blocked') {
                      return (
                        <div
                          key={slot.time}
                          className="min-h-[54px] px-2 py-1.5 bg-[#171214] border border-[#ffb4ab]/25 rounded-md flex flex-col items-center justify-center text-[#ffb4ab]/60 text-xs font-mono cursor-not-allowed select-none"
                          title={slot.blockReason || 'Barbeiro não está trabalhando neste horário'}
                        >
                          <div className="flex items-center gap-1">
                            <Ban className="w-3 h-3 text-[#ffb4ab]/60" />
                            <span className="line-through">{slot.time}</span>
                          </div>
                          <span className="text-[9px] text-[#ffb4ab]/85 font-sans font-semibold tracking-tight truncate max-w-[100px] mt-0.5">
                            Não Trabalha
                          </span>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={slot.time}
                        type="button"
                        onClick={() => setSelectedTime(slot.time)}
                        className={`min-h-[54px] py-1.5 rounded-md flex flex-col items-center justify-center text-xs font-mono tabular-nums font-semibold transition-all border ${
                          isSelected
                            ? 'bg-[#F59E0B]/[0.15] border-[#F59E0B] text-[#F59E0B] shadow-[0_0_12px_rgba(245,158,11,0.25)] ring-1 ring-[#F59E0B]'
                            : 'bg-[#151719] hover:bg-[#1D2125] border-emerald-500/20 hover:border-emerald-400/50 text-[#F3F4F6]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          {isSelected && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] animate-pulse" />
                          )}
                          <span>{slot.time}</span>
                        </div>
                        <span className={`text-[9px] font-sans font-bold uppercase tracking-tight mt-0.5 ${isSelected ? 'text-[#F59E0B]' : 'text-emerald-400'}`}>
                          {isSelected ? 'Selecionado' : 'Livre / Vago'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Queue / Clients Ahead Alert Box */}
                <div className="mt-4 p-3.5 rounded-xl bg-[#121314] border border-[#F59E0B]/30 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center shrink-0 mt-0.5">
                    <Users className="w-4 h-4 text-[#F59E0B]" />
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[#F3F4F6] flex flex-wrap items-center gap-2">
                      <span>Previsão da Fila para {selectedTime}:</span>
                      {queueForSelectedTime.totalAhead === 0 ? (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          Sem fila à frente
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-[#FBBF24] border border-[#F59E0B]/40">
                          {queueForSelectedTime.totalAhead} {queueForSelectedTime.totalAhead === 1 ? 'cliente à sua frente' : 'clientes à sua frente'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                      {queueForSelectedTime.totalAhead === 0 ? (
                        <>
                          Nenhum cliente agendado antes das <strong className="text-[#F3F4F6]">{selectedTime}</strong> com{' '}
                          <strong className="text-[#F3F4F6]">{selectedBarber?.name || 'este profissional'}</strong>. Você será atendido diretamente!
                        </>
                      ) : (
                        <>
                          Ao chegar na barbearia para este horário, há{' '}
                          <strong className="text-[#FBBF24]">
                            {queueForSelectedTime.totalAhead} {queueForSelectedTime.totalAhead === 1 ? 'cliente' : 'clientes'}
                          </strong>{' '}
                          previsto{queueForSelectedTime.totalAhead > 1 ? 's' : ''} na fila antes de você
                          {queueForSelectedTime.inProgressCount > 0 && (
                            <> ({queueForSelectedTime.inProgressCount} em atendimento agora)</>
                          )}
                          .
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Status Legend */}
                <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-[#9CA3AF] pt-2 border-t border-white/[0.04]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span>Livre / Vago</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse" />
                    <span>Em Atendimento Agora</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                    <span>Ocupado (Cliente Agendado)</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ffb4ab]" />
                    <span>Não Trabalha / Pausa</span>
                  </span>
                </div>
              </div>

              {/* Selected Barber Info Ribbon */}
              <div className="bg-[#121314] border border-white/[0.06] rounded-md p-3.5 flex items-center justify-between text-xs text-[#9CA3AF]">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#F59E0B]" />
                  <span>
                    Atendimento com:{' '}
                    <strong className="text-[#F3F4F6]">
                      {selectedBarber ? selectedBarber.name : 'Qualquer Barbeiro Disponível'}
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="text-[#F59E0B] hover:underline"
                >
                  Alterar Barbeiro
                </button>
              </div>

              {/* Actions */}
              {!isSelectedSlotAvailable && (
                <div className="p-3 rounded-xl bg-amber-950/50 border border-[#F59E0B]/40 text-xs text-[#FDE68A] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  <span>
                    Todos os horários deste dia já estão reservados ou bloqueados. Escolha outro dia acima.
                  </span>
                </div>
              )}

              <div className="pt-4 flex items-center justify-between border-t border-white/[0.05]">
                <button
                  onClick={handlePrevStep}
                  className="px-4 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  ← Voltar para Barbeiro
                </button>
                <button
                  onClick={handleNextStep}
                  disabled={!isSelectedSlotAvailable}
                  className={`h-[48px] px-6 rounded-md font-bold text-sm flex items-center gap-2 transition-all ${
                    isSelectedSlotAvailable
                      ? 'bg-[#F59E0B] text-[#0C0D0E] hover:bg-[#D97706] shadow-[0_4px_16px_rgba(245,158,11,0.2)] active:scale-[0.98]'
                      : 'bg-[#1D2125] text-[#9CA3AF] border border-white/10 cursor-not-allowed opacity-70'
                  }`}
                >
                  <span>{isSelectedSlotAvailable ? 'Revisar Agendamento' : 'Escolha um Horário Livre'}</span>
                  <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: SUMMARY & CONFIRMATION */}
          {currentStep === 4 && (() => {
            const depositPercent = pixConfig.depositPercentage || 50;
            const standardDeposit = pixConfig.fixedDepositAmount || totalBookingAmount * (depositPercent / 100);
            const selectedPixPayNow =
              isCoveredByActiveVip && specialFeeAmount === 0
                ? 0
                : isCoveredByActiveVip && specialFeeAmount > 0
                ? specialFeeAmount
                : paymentOption === 'pix-sinal'
                ? specialFeeAmount > 0
                  ? specialFeeAmount
                  : standardDeposit
                : paymentOption === 'pix-total'
                ? totalBookingAmount
                : 0;
            const amountPaidNow = isPixPaid ? selectedPixPayNow : 0;
            const amountToPay = Math.max(0, totalBookingAmount - amountPaidNow);
            const selectedDateLabel = datesList.find((d) => d.dateStr === selectedDate)?.label || selectedDate;

            return (
            <div className="space-y-5">
              {/* Clean Appointment-Only Review Card */}
              <div className="relative p-4 sm:p-5 rounded-xl bg-[#1D2125] border border-[#F59E0B]/40 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.8)] space-y-4">
                <div className="flex items-start justify-between border-b border-white/[0.08] pb-3.5 gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#F59E0B]">
                      Revisão do Agendamento
                    </span>
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#F3F4F6] mt-0.5">
                      {selectedService.name}
                    </h2>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">
                      Duração: {selectedService.durationMinutes} min
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[11px] text-[#9CA3AF] block">
                      {specialFeeAmount > 0 ? 'Total Geral' : 'Valor do Serviço'}
                    </span>
                    <span className="text-2xl font-extrabold text-[#FBBF24] font-mono tabular-nums">
                      {formatCurrencyBRL(totalBookingAmount)}
                    </span>
                  </div>
                </div>

                {/* Core Appointment Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#151719] border border-white/[0.07] flex items-center gap-3">
                    <Calendar className="w-4 h-4 text-[#F59E0B] shrink-0" />
                    <div>
                      <span className="text-[#9CA3AF] block text-[10px] uppercase tracking-wider">Data e Horário</span>
                      <strong className="text-[#F3F4F6] font-mono text-sm">
                        {selectedDateLabel} · {selectedTime}
                      </strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#151719] border border-white/[0.07] flex items-center gap-3">
                    <Star className="w-4 h-4 text-[#F59E0B] shrink-0" />
                    <div>
                      <span className="text-[#9CA3AF] block text-[10px] uppercase tracking-wider">Barbeiro</span>
                      <strong className="text-[#F3F4F6] text-sm">
                        {selectedBarber ? selectedBarber.name : 'Qualquer Barbeiro Disponível'}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Financial Breakdown: Service Price, Fee (if any), Paid vs To Pay */}
                <div className="p-3.5 rounded-lg bg-[#151719] border border-white/[0.07] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9CA3AF]">Valor do serviço ({selectedService.name}):</span>
                    <strong className="font-mono text-[#F3F4F6]">
                      {isCoveredByActiveVip ? 'R$ 0,00 (Plano VIP)' : formatCurrencyBRL(selectedService.price)}
                    </strong>
                  </div>

                  {specialFeeAmount > 0 && (
                    <div className="flex items-center justify-between text-[#FBBF24]">
                      <span>Taxa p/ marcar a vez (à parte, não abate o serviço):</span>
                      <strong className="font-mono">+ {formatCurrencyBRL(specialFeeAmount)}</strong>
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/[0.06] grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-md bg-[#111913] border border-[#25D366]/25">
                      <span className="text-[10px] uppercase font-bold text-[#86efac] block">Valor Pago (Pix)</span>
                      <strong className="text-sm font-black font-mono text-[#86efac]">
                        {formatCurrencyBRL(amountPaidNow)}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-md bg-[#1c1610] border border-[#F59E0B]/30">
                      <span className="text-[10px] uppercase font-bold text-[#FBBF24] block">Valor a Pagar</span>
                      <strong className="text-sm font-black font-mono text-[#FBBF24]">
                        {formatCurrencyBRL(amountToPay)}
                      </strong>
                    </div>
                  </div>

                  {totalBookingAmount > 0 && (
                    <div className="pt-2 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">
                          Chave / Número do Pix ({pixConfig.keyType === 'phone' ? 'Celular' : pixConfig.keyType.toUpperCase()}):
                        </span>
                        <strong className="font-mono text-xs text-[#FBBF24] break-all">
                          {pixConfig.key}
                        </strong>
                        {pixConfig.merchantName && (
                          <span className="text-[10px] text-[#9CA3AF] block">
                            Titular: {pixConfig.merchantName}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(pixConfig.key);
                          setCopiedPixKeySummary(true);
                          setTimeout(() => setCopiedPixKeySummary(false), 2500);
                        }}
                        className="px-3 py-1.5 rounded-md bg-[#1D2125] hover:bg-[#25292e] border border-[#F59E0B]/40 text-[#FBBF24] text-[11px] font-bold flex items-center gap-1.5 shrink-0 self-start sm:self-center"
                      >
                        {copiedPixKeySummary ? <Check className="w-3.5 h-3.5 text-[#25D366]" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedPixKeySummary ? 'Pix Copiado!' : 'Copiar Pix'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Visual VIP Plan Coverage Banner */}
                {bookingVipValidation.hasActivePlan && (
                  <div className="pt-1">
                    <VipValidationBadge validation={bookingVipValidation} />
                  </div>
                )}
              </div>

              {/* Mandatory Registered Client Gate + Ultra-Fast Inline Registration */}
              {currentUser ? (
                <div className="space-y-3">
                  <div className="bg-[#142318] border border-[#25D366]/35 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-[#25D366] shrink-0" />
                      <div className="min-w-0 truncate">
                        <strong className="text-[#86efac] font-bold">{currentUser.name}</strong>
                        <span className="text-[#A7F3D0]/80 font-mono ml-2">
                          · {currentUser.phone || currentUser.email}
                        </span>
                      </div>
                    </div>
                    {onLogoutClient && (
                      <button
                        type="button"
                        onClick={() => {
                          onLogoutClient();
                          setClientName('');
                          setClientPhone('');
                          setClientEmail('');
                          setQuickAuthError(null);
                        }}
                        className="text-[11px] text-[#9CA3AF] hover:text-white underline underline-offset-2 shrink-0"
                      >
                        Trocar conta
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block mb-1.5">
                      Observações (Opcional)
                    </label>
                    <input
                      type="text"
                      value={clientNotes}
                      onChange={(e) => setClientNotes(e.target.value)}
                      placeholder="Ex: Degradê na zero, não aparar muito o topo..."
                      className="w-full h-[46px] px-3.5 bg-[#151719] border border-white/[0.09] rounded-md text-base sm:text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-all"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-[#181a1c] border border-[#F59E0B]/40 rounded-xl p-4 sm:p-5 space-y-4 shadow-[0_8px_24px_rgba(245,158,11,0.08)]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/[0.06] pb-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B] shrink-0">
                          <UserPlus className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <strong className="text-sm text-[#F3F4F6] font-extrabold">
                              Cadastro Rápido Obrigatório
                            </strong>
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30">
                              10 seg
                            </span>
                          </div>
                          <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                            Cadastre-se em segundos usando seu celular ou e-mail para confirmar sua vaga.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Fast Toggle: Novo Cliente vs Já Tenho Cadastro */}
                    <div className="grid grid-cols-2 bg-[#121314] p-1 rounded-lg border border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAuthTab('register');
                          setQuickAuthError(null);
                        }}
                        className={`py-2 px-3 rounded-md text-xs font-bold transition-all ${
                          quickAuthTab === 'register'
                            ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-sm'
                            : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                        }`}
                      >
                        Novo Cliente (Celular ou E-mail)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAuthTab('login');
                          setQuickAuthError(null);
                        }}
                        className={`py-2 px-3 rounded-md text-xs font-bold transition-all ${
                          quickAuthTab === 'login'
                            ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-sm'
                            : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                        }`}
                      >
                        Já Tenho Cadastro
                      </button>
                    </div>

                    {quickAuthError && (
                      <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-500/40 text-[11px] text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                          <span>{quickAuthError}</span>
                        </div>
                        {quickAuthTab === 'login' && (
                          <button
                            type="button"
                            onClick={() => {
                              setQuickAuthTab('register');
                              setQuickAuthError(null);
                            }}
                            className="text-[#FBBF24] hover:underline font-bold whitespace-nowrap self-end sm:self-center"
                          >
                            Cadastrar agora →
                          </button>
                        )}
                      </div>
                    )}

                    {quickAuthTab === 'register' ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="quick-register-name" className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block mb-1.5">
                              Nome Completo *
                            </label>
                            <input
                              id="quick-register-name"
                              name="name"
                              type="text"
                              autoComplete="section-client name"
                              value={clientName}
                              onChange={(e) => {
                                setClientName(e.target.value);
                                if (quickAuthError) setQuickAuthError(null);
                              }}
                              placeholder="Ex: João Silva"
                              className="w-full h-[48px] px-3.5 bg-[#121314] border border-white/[0.1] rounded-md text-base sm:text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-all"
                            />
                          </div>

                          <div>
                            <label htmlFor="quick-register-whatsapp" className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block mb-1.5">
                              Celular / WhatsApp com DDD
                            </label>
                            <div className="relative">
                              <Phone className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                id="quick-register-whatsapp"
                                name="tel"
                                type="tel"
                                inputMode="tel"
                                autoComplete="section-client tel"
                                value={clientPhone}
                                onChange={(e) => {
                                  setClientPhone(formatBrazilPhone(e.target.value));
                                  if (quickAuthError) setQuickAuthError(null);
                                }}
                                placeholder="(21) 99999-9999"
                                className="w-full h-[48px] pl-9 pr-3.5 bg-[#121314] border border-white/[0.1] rounded-md text-base sm:text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-all font-mono"
                              />
                            </div>
                          </div>

                          <div>
                            <label htmlFor="quick-register-email" className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block mb-1.5">
                              E-mail <span className="font-normal text-[#6B7280] lowercase">(ou use só o celular)</span>
                            </label>
                            <div className="relative">
                              <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                id="quick-register-email"
                                name="email"
                                type="email"
                                inputMode="email"
                                autoComplete="section-client email"
                                value={clientEmail}
                                onChange={(e) => {
                                  setClientEmail(e.target.value);
                                  if (quickAuthError) setQuickAuthError(null);
                                }}
                                placeholder="seu@email.com"
                                className="w-full h-[48px] pl-9 pr-3.5 bg-[#121314] border border-white/[0.1] rounded-md text-base sm:text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-all"
                              />
                            </div>
                          </div>

                          <div>
                            <label htmlFor="quick-register-password" className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block mb-1.5">
                              Crie sua Senha (mín. 4) *
                            </label>
                            <div className="relative">
                              <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                id="quick-register-password"
                                name="new-password"
                                type={showQuickPassword ? 'text' : 'password'}
                                autoComplete="section-client new-password"
                                value={quickPassword}
                                onChange={(e) => {
                                  setQuickPassword(e.target.value);
                                  if (quickAuthError) setQuickAuthError(null);
                                }}
                                placeholder="Ex: 1234"
                                className="w-full h-[48px] pl-9 pr-10 bg-[#121314] border border-white/[0.1] rounded-md text-base sm:text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-all"
                              />
                              <button
                                type="button"
                                onClick={() => setShowQuickPassword((prev) => !prev)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#F3F4F6]"
                                tabIndex={-1}
                              >
                                {showQuickPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                          <span className="text-[11px] text-[#9CA3AF] flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                            <span>Cadastro apenas para agendamento (Clube VIP é plano pago à parte)</span>
                          </span>
                          <button
                            type="button"
                            disabled={quickAuthBusy}
                            onClick={handleQuickRegister}
                            className="w-full sm:w-auto px-5 h-[44px] bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-lg transition-all shadow-[0_6px_18px_rgba(245,158,11,0.22)] flex items-center justify-center gap-1.5 disabled:opacity-60"
                          >
                            <span>{quickAuthBusy ? 'Verificando...' : 'Concluir Cadastro e Liberar'}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="quick-login-whatsapp" className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block mb-1.5">
                              Celular / WhatsApp ou E-mail *
                            </label>
                            <div className="relative">
                              <Phone className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                id="quick-login-whatsapp"
                                name="username"
                                type="text"
                                inputMode="text"
                                autoComplete="section-client username"
                                value={clientPhone}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (/^[\d\s().+-]*$/.test(raw)) {
                                    setClientPhone(formatBrazilPhone(raw));
                                  } else {
                                    setClientPhone(raw);
                                  }
                                  if (quickAuthError) setQuickAuthError(null);
                                }}
                                placeholder="(21) 99999-9999 ou seu@email.com"
                                className="w-full h-[48px] pl-9 pr-3.5 bg-[#121314] border border-white/[0.1] rounded-md text-base sm:text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-all"
                              />
                            </div>
                          </div>

                          <div>
                            <label htmlFor="quick-login-password" className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block mb-1.5">
                              Senha de Acesso
                            </label>
                            <div className="relative">
                              <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                id="quick-login-password"
                                name="password"
                                type={showQuickPassword ? 'text' : 'password'}
                                autoComplete="section-client current-password"
                                value={quickPassword}
                                onChange={(e) => {
                                  setQuickPassword(e.target.value);
                                  if (quickAuthError) setQuickAuthError(null);
                                }}
                                placeholder="Sua senha (ou deixe em branco se antiga)"
                                className="w-full h-[48px] pl-9 pr-10 bg-[#121314] border border-white/[0.1] rounded-md text-base sm:text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-all"
                              />
                              <button
                                type="button"
                                onClick={() => setShowQuickPassword((prev) => !prev)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#F3F4F6]"
                                tabIndex={-1}
                              >
                                {showQuickPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <a
                            href={buildQuickForgotPasswordUrl()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-bold text-[#FBBF24] hover:underline"
                          >
                            Esqueceu a senha? Pedir nova ao barbeiro →
                          </a>
                          <button
                            type="button"
                            disabled={quickAuthBusy}
                            onClick={handleQuickLogin}
                            className="w-full sm:w-auto px-5 h-[46px] bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider rounded-lg transition-all shadow-[0_6px_18px_rgba(245,158,11,0.22)] flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                          >
                            <span>{quickAuthBusy ? 'Verificando...' : 'Entrar Rápido'}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF] block mb-1.5">
                      Observações ou Preferências de Estilo (Opcional)
                    </label>
                    <input
                      type="text"
                      value={clientNotes}
                      onChange={(e) => setClientNotes(e.target.value)}
                      placeholder="Ex: Não aparar muito o topo, toalha extra quente, degradê na zero..."
                      className="w-full h-[50px] px-3.5 bg-[#151719] border border-white/[0.09] rounded-md text-base sm:text-sm text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition-all"
                    />
                  </div>
                </div>
              )}

              {/* Payment Method / Pix Selection */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <label className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B] flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>Forma de Pagamento & Garantia</span>
                  </label>
                  <span className="text-[10px] text-[#9CA3AF]">
                    {isCoveredByActiveVip && specialFeeAmount === 0
                      ? 'Coberto pela assinatura VIP mensal'
                      : isPaymentRequiredForBooking
                      ? specialFeeAmount > 0
                        ? `Exige Pix de ${formatCurrencyBRL(specialFeeAmount)} p/ reservar nesta data`
                        : 'Agendamento liberado após pagamento via Pix'
                      : 'Liberado: pague na barbearia ou adiante no Pix'}
                  </span>
                </div>

                {isCoveredByActiveVip && specialFeeAmount === 0 ? (
                  <div className="p-4 rounded-xl bg-[#142318] border border-[#25D366]/40 flex items-center gap-3 text-xs text-[#d1fae5]">
                    <ShieldCheck className="w-5 h-5 text-[#25D366] shrink-0" />
                    <div>
                      <strong className="text-white block">
                        Serviço coberto pelo seu plano {bookingVipValidation.planName}!
                      </strong>
                      <span className="text-[11px] text-[#A7F3D0]/90">
                        Nenhuma cobrança necessária agora — basta clicar em &ldquo;Confirmar Horário&rdquo;.
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    {isCoveredByActiveVip && specialFeeAmount > 0 && (
                      <div className="p-3.5 rounded-xl bg-[#142318] border border-[#25D366]/40 flex items-start gap-2.5 text-xs text-[#d1fae5]">
                        <ShieldCheck className="w-4 h-4 text-[#25D366] shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-white block">
                            Corte coberto pelo plano {bookingVipValidation.planName} (R$ 0,00)
                          </strong>
                          <span className="text-[11px] text-[#A7F3D0]/90">
                            Para marcar a vez nesta data, aplica-se a taxa à parte ({specialDateFeeInfo.label}) no valor de{' '}
                            <strong className="text-[#FBBF24]">{formatCurrencyBRL(specialFeeAmount)}</strong> via Pix (não referente ao corte).
                          </span>
                        </div>
                      </div>
                    )}

                    {isPaymentRequiredForBooking ? (
                      <div className="p-3 rounded-xl bg-[#221A10] border border-[#F59E0B]/40 flex items-start gap-2.5 text-xs text-[#FDE68A]">
                        <Lock className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                        <div>
                          <strong className="block text-[#FBBF24]">
                            {specialFeeAmount > 0
                              ? `Taxa p/ Marcar a Vez: ${formatCurrencyBRL(specialFeeAmount)} (Cobrada À Parte — não paga o serviço)`
                              : 'Agendamento mediante pagamento antecipado'}
                          </strong>
                          <span className="text-[11px] text-[#d8c3ad]">
                            {specialFeeAmount > 0 && effectiveServicePrice > 0 ? (
                              <>
                                Esse valor de <strong className="text-white">{formatCurrencyBRL(specialFeeAmount)}</strong> é apenas para marcar a vez e garantir seu horário —{' '}
                                <strong className="text-white">ele NÃO abate nem paga o serviço</strong> ({formatCurrencyBRL(effectiveServicePrice)}, que continua pago à parte na barbearia, ou pague tudo junto de{' '}
                                <strong className="text-white">{formatCurrencyBRL(totalBookingAmount)}</strong> no Pix). Após transferir, toque em{' '}
                                <strong>&ldquo;Informar Pix Realizado&rdquo;</strong> e envie o comprovante no WhatsApp.
                              </>
                            ) : (
                              <>
                                Para confirmar este horário, faça o Pix abaixo, toque em{' '}
                                <strong>&ldquo;Informar Pix Realizado&rdquo;</strong> e envie o comprovante no WhatsApp (a confirmação de pago é feita após conferência no banco).
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-[#142318]/70 border border-[#25D366]/30 flex items-start gap-2.5 text-xs text-[#d1fae5]">
                        <Check className="w-4 h-4 text-[#25D366] shrink-0 mt-0.5" />
                        <div>
                          <strong className="block text-[#86efac]">
                            Agendamento liberado sem pagamento prévio
                          </strong>
                          <span className="text-[11px] text-[#A7F3D0]/80">
                            Você pode marcar seu horário e pagar presencialmente após o corte, ou adiantar via Pix se preferir.
                          </span>
                        </div>
                      </div>
                    )}

                    {!(isCoveredByActiveVip && specialFeeAmount > 0) && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {/* Option 1: Pix Sinal / Taxa Simbólica da Data */}
                        <div
                          onClick={() => {
                            setPaymentOption('pix-sinal');
                            setIsPixPaid(false);
                          }}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                            paymentOption === 'pix-sinal'
                              ? 'bg-[#1D2125] border-[#F59E0B] ring-1 ring-[#F59E0B]/40 shadow-lg'
                              : 'bg-[#151719] border-white/10 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B] bg-[#F59E0B]/10 px-2 py-0.5 rounded">
                              {specialFeeAmount > 0 ? 'Só p/ Marcar a Vez' : isPaymentRequiredForBooking ? 'Pix Reserva' : 'Opcional'}
                            </span>
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              paymentOption === 'pix-sinal' ? 'border-[#F59E0B] bg-[#F59E0B]' : 'border-white/30'
                            }`}>
                              {paymentOption === 'pix-sinal' && <Check className="w-3 h-3 text-[#0C0D0E] stroke-[3]" />}
                            </div>
                          </div>
                          <strong className="text-xs text-[#F3F4F6] block">
                            {specialFeeAmount > 0
                              ? 'Pagar Só a Taxa de Agendamento (À Parte)'
                              : `Sinal de Reserva (${pixConfig.depositPercentage}%)`}
                          </strong>
                          <span className="text-sm font-black text-[#FBBF24] font-mono block mt-0.5">
                            {formatCurrencyBRL(
                              specialFeeAmount > 0
                                ? specialFeeAmount
                                : selectedService.price * ((pixConfig.depositPercentage || 50) / 100)
                            )}
                          </span>
                          <span className="text-[10px] text-[#9CA3AF] mt-1 block leading-tight">
                            {specialFeeAmount > 0
                              ? `NÃO paga o serviço · Pague + ${formatCurrencyBRL(effectiveServicePrice)} do serviço no dia`
                              : 'Garante a vaga prioritária'}
                          </span>
                        </div>

                        {/* Option 2: Pix Total */}
                        <div
                          onClick={() => {
                            setPaymentOption('pix-total');
                            setIsPixPaid(false);
                          }}
                          className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                            paymentOption === 'pix-total'
                              ? 'bg-[#1D2125] border-[#F59E0B] ring-1 ring-[#F59E0B]/40 shadow-lg'
                              : 'bg-[#151719] border-white/10 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded">
                              {specialFeeAmount > 0 ? 'Serviço + Taxa' : '100% Quitado'}
                            </span>
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              paymentOption === 'pix-total' ? 'border-[#F59E0B] bg-[#F59E0B]' : 'border-white/30'
                            }`}>
                              {paymentOption === 'pix-total' && <Check className="w-3 h-3 text-[#0C0D0E] stroke-[3]" />}
                            </div>
                          </div>
                          <strong className="text-xs text-[#F3F4F6] block">
                            {specialFeeAmount > 0 ? 'Serviço + Taxa de Agendamento (Pix Total)' : 'Valor Total via Pix'}
                          </strong>
                          <span className="text-sm font-black text-[#FBBF24] font-mono block mt-0.5">
                            {formatCurrencyBRL(totalBookingAmount)}
                          </span>
                          <span className="text-[10px] text-[#9CA3AF] mt-1 block leading-tight">
                            {specialFeeAmount > 0
                              ? `Serviço (${formatCurrencyBRL(effectiveServicePrice)}) + Taxa à parte (${formatCurrencyBRL(specialFeeAmount)})`
                              : 'Atendimento sem espera'}
                          </span>
                        </div>

                        {/* Option 3: Presencial */}
                        <div
                          onClick={() => {
                            if (isPaymentRequiredForBooking) return;
                            setPaymentOption('presencial');
                            setIsPixPaid(false);
                          }}
                          aria-disabled={isPaymentRequiredForBooking}
                          className={`p-3.5 rounded-xl border transition-all ${
                            isPaymentRequiredForBooking
                              ? 'bg-[#111214] border-white/[0.06] opacity-45 cursor-not-allowed'
                              : paymentOption === 'presencial'
                              ? 'bg-[#1D2125] border-[#F59E0B] ring-1 ring-[#F59E0B]/40 shadow-lg cursor-pointer'
                              : 'bg-[#151719] border-white/10 hover:border-white/20 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                              isPaymentRequiredForBooking
                                ? 'text-red-300 bg-red-950/60'
                                : 'text-[#86efac] bg-[#25D366]/10'
                            }`}>
                              {isPaymentRequiredForBooking ? 'Bloqueado' : 'Sem Pagar Agora'}
                            </span>
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                              paymentOption === 'presencial' && !isPaymentRequiredForBooking
                                ? 'border-[#F59E0B] bg-[#F59E0B]'
                                : 'border-white/30'
                            }`}>
                              {paymentOption === 'presencial' && !isPaymentRequiredForBooking && (
                                <Check className="w-3 h-3 text-[#0C0D0E] stroke-[3]" />
                              )}
                            </div>
                          </div>
                          <strong className="text-xs text-[#F3F4F6] block">Pagar na Recepção</strong>
                          <span className="text-sm font-black text-[#F3F4F6] font-mono block mt-0.5">
                            {isPaymentRequiredForBooking ? 'Indisponível' : 'Cartão / Dinheiro / Pix'}
                          </span>
                          <span className="text-[10px] text-[#9CA3AF] mt-1 block">
                            {isPaymentRequiredForBooking
                              ? specialFeeAmount > 0
                                ? 'Exige Pix da taxa simbólica'
                                : 'Exige pagamento prévio via Pix'
                              : 'Pague após o corte na barbearia'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Embedded Pix QR Code in checkout if customer selects Pix */}
                    {(paymentOption !== 'presencial' || (isCoveredByActiveVip && specialFeeAmount > 0)) && (
                      <div className="mt-2 animate-in fade-in duration-200">
                        <PixPaymentCard
                          totalAmount={totalBookingAmount}
                          appointmentId={`PRE-${Date.now().toString().slice(-4)}`}
                          pixConfig={pixConfig}
                          initialPaymentType={
                            isCoveredByActiveVip && specialFeeAmount > 0
                              ? 'total'
                              : paymentOption === 'pix-total'
                              ? 'total'
                              : 'sinal'
                          }
                          customDepositAmount={
                            specialFeeAmount > 0 && effectiveServicePrice > 0 ? specialFeeAmount : undefined
                          }
                          customDepositLabel={
                            specialFeeAmount > 0 && effectiveServicePrice > 0
                              ? 'Taxa p/ Marcar a Vez (À Parte do Serviço)'
                              : undefined
                          }
                          customTotalLabel={
                            specialFeeAmount > 0
                              ? effectiveServicePrice > 0
                                ? 'Total (Serviço + Taxa à Parte)'
                                : specialDateFeeInfo.label
                              : undefined
                          }
                          depositNotice={
                            specialFeeAmount > 0
                              ? 'Atenção: esta taxa é cobrada à parte apenas para marcar a vez — ela NÃO paga nem desconta o valor do serviço.'
                              : undefined
                          }
                          hideSinalToggle={isCoveredByActiveVip && specialFeeAmount > 0}
                          onPaymentConfirmed={(type) => {
                            if (isCoveredByActiveVip && specialFeeAmount > 0) {
                              setPaymentOption('pix-total');
                            } else {
                              setPaymentOption(type === 'total' ? 'pix-total' : 'pix-sinal');
                            }
                            setIsPixPaid(true);
                          }}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Blocked Client Restriction Banner */}
              {isClientBlocked && (
                <div className="p-4 rounded-xl bg-red-950/70 border border-red-500/60 text-red-200 space-y-2 animate-in fade-in duration-200">
                  <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
                    <Ban className="w-5 h-5 text-red-400 shrink-0" />
                    <span>Restrição de Agendamento Ativa</span>
                  </div>
                  <p className="text-xs text-red-300 leading-relaxed">
                    Identificamos uma restrição de atendimento ativa para o número <strong>{clientPhone}</strong>.
                    {isClientBlocked.reason === 'falta_pagamento' && ' Motivo: Pendência de pagamento ou sinal de atendimento.'}
                    {isClientBlocked.reason === 'falta_respeito' && ' Motivo: Falta de respeito ou infração com a equipe.'}
                    {isClientBlocked.reason === 'no_show' && ' Motivo: Histórico recorrente de faltas sem aviso.'}
                    {isClientBlocked.reason === 'outro' && ' Motivo: Restrição cadastral administrativa.'}
                    {isClientBlocked.reasonDetails ? ` ("${isClientBlocked.reasonDetails}")` : ''}
                  </p>
                  <p className="text-xs text-red-400 font-semibold">
                    Por favor, entre em contato diretamente com a administração da barbearia pelo WhatsApp ou na recepção para regularizar sua situação.
                  </p>
                </div>
              )}

              {!isSelectedSlotAvailable && (
                <div className="p-3.5 rounded-xl bg-amber-950/60 border border-[#F59E0B]/50 text-xs text-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#F59E0B] shrink-0" />
                    <span>
                      O horário <strong>{selectedTime}</strong> acabou de ser reservado. Escolha outro horário livre para continuar.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToStepFast(3)}
                    className="px-3 py-1.5 rounded-lg bg-[#F59E0B] text-[#0C0D0E] font-black text-[11px] uppercase shrink-0"
                  >
                    Escolher Horário
                  </button>
                </div>
              )}

              {/* Primary Action Button */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="px-4 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  ← Alterar Data ou Horário
                </button>

                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={
                    isSubmitting ||
                    !currentUser ||
                    !!isClientBlocked ||
                    !isSelectedSlotAvailable ||
                    (isPaymentRequiredForBooking && !isPixPaid)
                  }
                  className={`w-full sm:w-auto h-[52px] px-8 rounded-md font-bold text-sm tracking-wide uppercase transition-all flex items-center justify-center gap-2 ${
                    isClientBlocked
                      ? 'bg-red-950/50 text-red-400 border border-red-500/40 cursor-not-allowed opacity-80'
                      : !currentUser || !isSelectedSlotAvailable || (isPaymentRequiredForBooking && !isPixPaid)
                      ? 'bg-[#1D2125] text-[#FBBF24] border border-[#F59E0B]/40 cursor-not-allowed opacity-90'
                      : 'bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] shadow-[0_8px_24px_rgba(245,158,11,0.25)] active:scale-[0.98]'
                  }`}
                >
                  {isClientBlocked ? (
                    <>
                      <Ban className="w-4 h-4 text-red-400" />
                      <span>Agendamento Bloqueado</span>
                    </>
                  ) : !currentUser ? (
                    <>
                      <Lock className="w-4 h-4 text-[#F59E0B]" />
                      <span>Cadastre-se Acima para Confirmar</span>
                    </>
                  ) : !isSelectedSlotAvailable ? (
                    <>
                      <Lock className="w-4 h-4 text-[#F59E0B]" />
                      <span>Horário Já Reservado</span>
                    </>
                  ) : isPaymentRequiredForBooking && !isPixPaid ? (
                    <>
                      <Lock className="w-4 h-4 text-[#F59E0B]" />
                      <span>Informe o Envio do Pix Acima</span>
                    </>
                  ) : isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-[#0C0D0E] border-t-transparent rounded-full animate-spin" />
                      Confirmando sua reserva...
                    </span>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Confirmar Horário</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
