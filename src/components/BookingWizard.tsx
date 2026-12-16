import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Check, ChevronRight, Clock, ShieldCheck, Lock, AlertCircle, Ban, AlertTriangle, UserPlus, Phone, ArrowRight, Eye, EyeOff, MessageCircle, Mail } from 'lucide-react';
import { Barber, Service, Appointment, BlockedSlot, SlotAvailability, ClientUser, BlockedClient, VipSubscriber, VipClubConfig } from '../types';
import { SERVICES_CATALOG, MASTER_BARBERS, DEFAULT_VIP_PLANS, INITIAL_CLIENT_USER } from '../data/barberData';
import { formatCurrencyBRL, generateDatesList, computeSlotAvailability, computeAnyBarberSlotAvailability, countClientsAhead, DEFAULT_BASE_TIME_SLOTS, formatBrazilPhone, formatBarberWhatsAppUrl } from '../utils/formatters';
import { validateAppointmentVipCoverage, phonesMatch } from '../utils/vipValidation';
import { VipValidationBadge } from './VipValidationBadge';
import { PixPaymentCard } from './PixPaymentCard';
import { PixConfig, DEFAULT_PIX_CONFIG, getSpecialDateFeeForDate } from '../utils/pix';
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
  onBookingConfirmed: (
    appointment: Appointment
  ) => Promise<{ ok: boolean; error?: string } | void> | { ok: boolean; error?: string } | void;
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
  whatsappDestination?: 'barber' | 'owner' | 'both';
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
  whatsappDestination = 'barber',
}) => {
  const wizardCardRef = useRef<HTMLDivElement | null>(null);

  const [paymentOption, setPaymentOption] = useState<'pix-sinal' | 'pix-total' | 'presencial'>(() => {
    if (pixConfig.bookingPaymentPolicy === 'require_payment') {
      return (pixConfig.depositPercentage || 100) >= 100 ? 'pix-total' : 'pix-sinal';
    }
    return 'presencial';
  });
  const [isPixPaid, setIsPixPaid] = useState<boolean>(false);
  const [bookingSubmitError, setBookingSubmitError] = useState<string | null>(null);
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

  const handleConfirm = async () => {
    setBookingSubmitError(null);
    if (!currentUser) {
      setQuickAuthError('Cadastro obrigatório: conclua o cadastro rápido acima para reservar seu horário.');
      return;
    }
    if (isClientBlocked) {
      return;
    }
    if (!isSelectedSlotAvailable) {
      setBookingSubmitError('Esse horário não está mais livre. Escolha outro horário.');
      goToStepFast(3);
      return;
    }
    const requiresPixWhatsappStep =
      !(isCoveredByActiveVip && specialFeeAmount === 0) &&
      (paymentOption !== 'presencial' || (isCoveredByActiveVip && specialFeeAmount > 0));
    if ((isPaymentRequiredForBooking || requiresPixWhatsappStep) && !isPixPaid) {
      return;
    }

    setIsSubmitting(true);
    try {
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
        status: 'pending_approval',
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
              ? ` [Pix taxa/reserva ${formatCurrencyBRL(pixAmountVal)} informado — conferir comprovante no WhatsApp]`
              : ' [Pix informado pelo cliente — conferir comprovante no WhatsApp]'
            : ''),
        vipPlanId: bookingVipValidation.hasActivePlan ? bookingVipValidation.planId : undefined,
        vipPlanName: bookingVipValidation.hasActivePlan ? bookingVipValidation.planName : undefined,
        coveredByVipPlan: bookingVipValidation.coverageStatus === 'included',
        createdAt: new Date().toISOString()
      };

      const result = await onBookingConfirmed(newAppt);
      if (result && result.ok === false) {
        setBookingSubmitError(
          result.error || 'Esse horário acabou de ser reservado. Escolha outro horário livre.'
        );
        goToStepFast(3);
        return;
      }

      setIsPixPaid(false);
      setCurrentStep(1);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div ref={wizardCardRef} className="w-full max-w-4xl mx-auto space-y-5 scroll-mt-24 min-w-0">
      {/* Step Indicator Header */}
      <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-3.5 sm:p-5 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/[0.05] pb-3.5">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#F3F4F6]">
              {currentStep === 1 && '1. Escolha o Serviço'}
              {currentStep === 2 && '2. Escolha o Barbeiro'}
              {currentStep === 3 && '3. Escolha Data e Horário'}
              {currentStep === 4 && '4. Resumo e Reserva'}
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
                      ? 'bg-[#F59E0B] text-[#0C0D0E]'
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
                    {step === 4 && 'Reservar'}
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
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3.5">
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
                          ? 'bg-[#1D2125] border-[#F59E0B] ring-1 ring-[#F59E0B]'
                          : 'bg-[#121314] hover:bg-[#181a1c] border-white/[0.08]'
                      }`}
                    >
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
                        <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#121314] via-transparent to-black/30 pointer-events-none" />

                        <div className={`absolute top-1.5 right-1.5 z-30 w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center border transition-all ${
                          isSelected
                            ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0C0D0E]'
                            : 'border-white/40 bg-black/60 text-transparent'
                        }`}>
                          <Check className={`w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3] ${isSelected ? 'text-[#0C0D0E]' : 'opacity-0'}`} />
                        </div>

                        <span className="absolute bottom-1.5 right-1.5 z-30 text-[10px] font-mono tabular-nums font-bold bg-black/80 text-[#F59E0B] px-1.5 py-0.5 rounded">
                          {svc.durationMinutes} min
                        </span>
                      </div>

                      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2">
                        <h3 className="text-xs sm:text-sm font-bold text-[#F3F4F6] line-clamp-2 leading-snug">
                          {svc.name}
                        </h3>

                        <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-between gap-1">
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
                              className="px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-semibold text-[#9CA3AF] hover:text-[#F59E0B] transition-colors cursor-pointer shrink-0"
                            >
                              Detalhes
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/[0.05]">
                <div className="text-xs text-[#9CA3AF]">
                  Selecionado: <strong className="text-[#F3F4F6]">{selectedService.name}</strong> · <span className="font-mono tabular-nums text-[#FBBF24]">{formatCurrencyBRL(selectedService.price)}</span>
                </div>
                <button
                  onClick={handleNextStep}
                  className="h-[46px] px-5 rounded-md bg-[#F59E0B] text-[#0C0D0E] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#D97706] transition-all active:scale-[0.98]"
                >
                  <span>{currentUser ? 'Escolher Barbeiro' : 'Entrar e Continuar'}</span>
                  <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: BARBER SELECTION */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#9CA3AF]">
                  Selecione o profissional:
                </span>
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
                  className="text-xs font-semibold text-[#F59E0B] hover:underline whitespace-nowrap"
                >
                  Qualquer Disponível ➔
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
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
                      className={`relative p-3 rounded-lg cursor-pointer transition-all duration-150 border flex items-center gap-3.5 active:scale-[0.98] ${
                        isSelected
                          ? 'bg-[#1D2125] border-[#F59E0B] ring-1 ring-[#F59E0B]/30'
                          : 'bg-[#121314] hover:bg-[#181a1c] border-white/[0.07]'
                      }`}
                    >
                      <div className="relative w-16 h-16 rounded-md overflow-hidden bg-[#292A2B] shrink-0 border border-white/[0.08]">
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
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm md:text-base font-bold text-[#F3F4F6] truncate">
                          {barber.name}
                        </h3>
                        <span className="text-xs text-[#F59E0B] font-medium block truncate">
                          {barber.nickname} · ★ {barber.rating}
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
                  );
                })}
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-white/[0.05]">
                <button
                  onClick={handlePrevStep}
                  className="px-3 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  ← Serviços
                </button>
                <button
                  onClick={handleNextStep}
                  className="h-[44px] px-5 rounded-md bg-[#F59E0B] text-[#0C0D0E] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#D97706] transition-all active:scale-[0.98]"
                >
                  <span>Escolher Horário</span>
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
                        className={`min-w-[78px] py-2 px-2.5 rounded-md flex flex-col items-center justify-center transition-all border shrink-0 ${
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
                          {d.isToday ? 'HOJE' : d.dayOfWeek}
                        </span>
                        <span className="text-lg font-extrabold font-mono tabular-nums leading-tight mt-0.5">
                          {d.dayNum}
                        </span>
                        <span
                          className={`mt-0.5 text-[9px] font-bold uppercase ${
                            dateOcc?.level === 'closed'
                              ? 'text-[#ffb4ab]'
                              : dateOcc?.level === 'full'
                              ? 'text-red-300'
                              : dateOcc?.level === 'partial'
                              ? 'text-amber-300'
                              : 'text-emerald-400'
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
                  <p className="mt-2 text-xs font-semibold text-[#FBBF24]">
                    {specialDateFeeInfo.label}: +{formatCurrencyBRL(specialDateFeeInfo.amount)} (taxa à parte do serviço)
                  </p>
                )}
              </div>

              {/* Clean Time Grid */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <label className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF]">
                    2. Escolha o Horário ({selectedBarber ? selectedBarber.nickname || selectedBarber.name : 'Qualquer Barbeiro'})
                  </label>
                  <span className="text-xs text-[#9CA3AF] font-mono">{selectedService.durationMinutes} min</span>
                </div>

                {bookingSubmitError && (
                  <div className="mb-3 p-3 rounded-xl bg-red-950/60 border border-red-500/50 text-xs text-red-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{bookingSubmitError}</span>
                  </div>
                )}

                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                  {computedSlots.map((slot) => {
                    const isSelected = selectedTime === slot.time && slot.status === 'available';

                    if (slot.status === 'in_progress') {
                      return (
                        <div
                          key={slot.time}
                          className="min-h-[50px] px-2 py-1.5 bg-[#0f1924] border border-sky-400/40 rounded-md flex flex-col items-center justify-center text-sky-300 text-xs font-mono cursor-not-allowed select-none"
                        >
                          <span className="font-bold">{slot.time}</span>
                          <span className="text-[9px] font-sans uppercase font-bold">Em Curso</span>
                        </div>
                      );
                    }

                    if (slot.status === 'booked') {
                      return (
                        <div
                          key={slot.time}
                          className="min-h-[50px] px-2 py-1.5 bg-[#1c1610] border border-[#F59E0B]/30 rounded-md flex flex-col items-center justify-center text-[#FBBF24]/75 text-xs font-mono cursor-not-allowed select-none"
                        >
                          <div className="flex items-center gap-1">
                            <Lock className="w-3 h-3 text-[#F59E0B]/70" />
                            <span className="line-through">{slot.time}</span>
                          </div>
                          <span className="text-[9px] text-[#F59E0B] font-sans uppercase font-bold">Reservado</span>
                        </div>
                      );
                    }

                    if (slot.status === 'blocked') {
                      return (
                        <div
                          key={slot.time}
                          className="min-h-[50px] px-2 py-1.5 bg-[#171214] border border-[#ffb4ab]/20 rounded-md flex flex-col items-center justify-center text-[#ffb4ab]/55 text-xs font-mono cursor-not-allowed select-none"
                        >
                          <span className="line-through">{slot.time}</span>
                          <span className="text-[9px] font-sans font-semibold">Indisponível</span>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={slot.time}
                        type="button"
                        onClick={() => {
                          setBookingSubmitError(null);
                          setSelectedTime(slot.time);
                        }}
                        className={`min-h-[50px] py-1.5 rounded-md flex flex-col items-center justify-center text-xs font-mono tabular-nums font-semibold transition-all border ${
                          isSelected
                            ? 'bg-[#F59E0B]/[0.16] border-[#F59E0B] text-[#F59E0B] ring-1 ring-[#F59E0B]'
                            : 'bg-[#151719] hover:bg-[#1D2125] border-emerald-500/25 hover:border-emerald-400/60 text-[#F3F4F6]'
                        }`}
                      >
                        <span>{slot.time}</span>
                        <span className={`text-[9px] font-sans font-bold uppercase ${isSelected ? 'text-[#F59E0B]' : 'text-emerald-400'}`}>
                          {isSelected ? 'Selecionado' : 'Livre'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {!isSelectedSlotAvailable && (
                <div className="p-3 rounded-xl bg-amber-950/50 border border-[#F59E0B]/40 text-xs text-[#FDE68A] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  <span>
                    Todos os horários deste dia já estão reservados ou fechados. Escolha outro dia acima.
                  </span>
                </div>
              )}

              <div className="pt-3 flex items-center justify-between border-t border-white/[0.05]">
                <button
                  onClick={handlePrevStep}
                  className="px-3 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  ← Barbeiro
                </button>
                <button
                  onClick={() => {
                    setBookingSubmitError(null);
                    handleNextStep();
                  }}
                  disabled={!isSelectedSlotAvailable}
                  className={`h-[46px] px-6 rounded-md font-bold text-sm flex items-center gap-2 transition-all ${
                    isSelectedSlotAvailable
                      ? 'bg-[#F59E0B] text-[#0C0D0E] hover:bg-[#D97706] active:scale-[0.98]'
                      : 'bg-[#1D2125] text-[#9CA3AF] border border-white/10 cursor-not-allowed opacity-70'
                  }`}
                >
                  <span>{isSelectedSlotAvailable ? 'Revisar Reserva' : 'Sem Horário Livre'}</span>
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

            const usesPixPayment =
              !(isCoveredByActiveVip && specialFeeAmount === 0) &&
              (paymentOption !== 'presencial' || (isCoveredByActiveVip && specialFeeAmount > 0));
            const mustConfirmPaymentViaWhatsapp =
              usesPixPayment || (isPaymentRequiredForBooking && !(isCoveredByActiveVip && specialFeeAmount === 0));
            const needsWhatsappReceiptBeforeFinish = mustConfirmPaymentViaWhatsapp && !isPixPaid;

            const resolvedBarberForWa = selectedBarber || barbers[0] || null;
            const targetWaPhone =
              whatsappDestination === 'owner'
                ? shopWhatsApp
                : resolvedBarberForWa?.phone || shopWhatsApp;

            const preBookingWaUrl = formatBarberWhatsAppUrl(targetWaPhone, {
              id: `PRE-${selectedTime.replace(':', '')}`,
              serviceName: selectedService.name,
              barberName: selectedBarber ? selectedBarber.name : 'Qualquer Disponível',
              dateFormatted: selectedDateLabel,
              time: selectedTime,
              price: specialFeeAmount > 0 ? totalBookingAmount : selectedService.price,
              baseServicePrice: specialFeeAmount > 0 ? effectiveServicePrice : undefined,
              specialDateFee: specialFeeAmount > 0 ? specialFeeAmount : undefined,
              clientName: currentUser?.name?.trim() || clientName.trim() || 'Cliente',
              clientPhone: currentUser?.phone?.trim() || currentUser?.email?.trim() || clientPhone.trim() || 'Via App',
              paymentMethod: usesPixPayment ? 'pix' : 'presencial',
              paymentType:
                isCoveredByActiveVip && specialFeeAmount > 0
                  ? 'total'
                  : paymentOption === 'pix-total'
                  ? 'total'
                  : 'sinal',
              pixAmount: selectedPixPayNow,
              clientPaymentChoice: 'paid_with_receipt',
              coveredByVipPlan: bookingVipValidation.coverageStatus === 'included',
              status: 'pending_approval',
            });

            const isFinishDisabled =
              isSubmitting ||
              !currentUser ||
              !!isClientBlocked ||
              !isSelectedSlotAvailable ||
              needsWhatsappReceiptBeforeFinish;

            return (
            <div className="space-y-4">
              {/* TOP VISIBLE ACTION BAR & SUMMARY (NO SCROLL NEEDED TO FINALIZE OR CONFIRM RECEIPT ON WHATSAPP) */}
              <div className="p-4 rounded-xl bg-[#1D2125] border border-[#F59E0B]/40 space-y-3.5 shadow-lg">
                <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] pb-3">
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#F3F4F6] truncate">
                      {selectedService.name}
                    </h2>
                    <span className="text-xs text-[#9CA3AF]">
                      {selectedDateLabel} · {selectedTime} · {selectedBarber ? selectedBarber.name : 'Qualquer Disponível'}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF] block">Total</span>
                    <span className="text-xl font-black text-[#FBBF24] font-mono tabular-nums">
                      {formatCurrencyBRL(totalBookingAmount)}
                    </span>
                  </div>
                </div>

                {/* Essential Values Line */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#9CA3AF]">
                    Serviço: <strong className="font-mono tabular-nums text-[#F3F4F6]">{isCoveredByActiveVip ? 'R$ 0,00 (VIP)' : formatCurrencyBRL(selectedService.price)}</strong>
                    {specialFeeAmount > 0 && (
                      <>
                        {' '}· <span className="text-[#FBBF24]">Taxa: <strong className="font-mono tabular-nums">+{formatCurrencyBRL(specialFeeAmount)}</strong></span>
                      </>
                    )}
                  </span>
                  <span className="font-mono tabular-nums">
                    <span className="text-[#86efac]">Pago: <strong>{formatCurrencyBRL(amountPaidNow)}</strong></span>
                    {' · '}
                    <span className="text-[#FBBF24]">A Pagar: <strong>{formatCurrencyBRL(amountToPay)}</strong></span>
                  </span>
                </div>

                {bookingVipValidation.hasActivePlan && (
                  <VipValidationBadge validation={bookingVipValidation} />
                )}

                {/* TOP MANDATORY WHATSAPP RECEIPT & FINALIZE APPOINTMENT ACTIONS */}
                {currentUser && !isClientBlocked && isSelectedSlotAvailable && (
                  <div className="pt-2 border-t border-white/[0.08] space-y-2.5">
                    {mustConfirmPaymentViaWhatsapp && (
                      needsWhatsappReceiptBeforeFinish ? (
                        <div className="p-3 rounded-lg bg-[#111913] border border-[#25D366]/50 space-y-2">
                          <span className="text-[11px] text-[#d1fae5] block leading-snug">
                            <strong className="text-[#86efac]">Passo 1 (Obrigatório):</strong> Após fazer o Pix de{' '}
                            <strong className="font-mono tabular-nums text-[#FBBF24]">{formatCurrencyBRL(selectedPixPayNow)}</strong> abaixo, toque para enviar o comprovante no WhatsApp e liberar o botão de finalizar:
                          </span>
                          <a
                            href={preBookingWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => setIsPixPaid(true)}
                            className="w-full h-11 px-4 rounded-lg bg-[#25D366] hover:bg-[#20ba59] active:scale-[0.99] text-[#052e16] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                          >
                            <MessageCircle className="w-4 h-4 fill-current shrink-0" />
                            <span>Confirmar Pagamento e Enviar Comprovante no WhatsApp</span>
                          </a>
                        </div>
                      ) : (
                        <div className="px-3 py-2 rounded-lg bg-[#142318] border border-[#25D366]/45 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[#86efac] font-semibold flex items-center gap-1.5">
                            <Check className="w-4 h-4 text-[#25D366] shrink-0" />
                            Comprovante enviado no WhatsApp — toque abaixo para finalizar
                          </span>
                          <a
                            href={preBookingWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-bold text-[#FBBF24] hover:underline shrink-0"
                          >
                            Reabrir WhatsApp
                          </a>
                        </div>
                      )
                    )}

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={isFinishDisabled}
                        className={`w-full sm:flex-1 h-12 px-6 rounded-lg font-black text-sm tracking-wide uppercase transition-all flex items-center justify-center gap-2 ${
                          isFinishDisabled
                            ? 'bg-[#151719] text-[#FBBF24]/80 border border-[#F59E0B]/30 cursor-not-allowed'
                            : 'bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] shadow-[0_8px_24px_rgba(245,158,11,0.28)] active:scale-[0.98]'
                        }`}
                      >
                        {isSubmitting ? (
                          <span className="flex items-center gap-2">
                            <span className="w-4 h-4 border-2 border-[#0C0D0E] border-t-transparent rounded-full animate-spin" />
                            Finalizando...
                          </span>
                        ) : needsWhatsappReceiptBeforeFinish ? (
                          <>
                            <Lock className="w-4 h-4 text-[#F59E0B]" />
                            <span>Envie o Comprovante no Zap Acima</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4 stroke-[3]" />
                            <span>Finalizar Agendamento</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handlePrevStep}
                        className="h-11 px-4 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6] shrink-0"
                      >
                        ← Alterar Horário
                      </button>
                    </div>
                  </div>
                )}

                {(!currentUser || isClientBlocked || !isSelectedSlotAvailable) && (
                  <div className="pt-2 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleConfirm}
                      disabled={isFinishDisabled}
                      className="w-full sm:flex-1 h-12 px-6 rounded-lg bg-[#151719] text-[#FBBF24] border border-[#F59E0B]/35 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-not-allowed"
                    >
                      <Lock className="w-4 h-4 text-[#F59E0B]" />
                      <span>
                        {isClientBlocked
                          ? 'Agendamento Bloqueado'
                          : !currentUser
                          ? 'Entre ou Cadastre-se Abaixo para Finalizar'
                          : 'Horário Já Reservado — Altere o Horário'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrevStep}
                      className="h-11 px-4 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6] shrink-0"
                    >
                      ← Alterar Horário
                    </button>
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

              {/* Clean Payment Method Selection */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B]">
                    Forma de Pagamento
                  </label>
                  {isCoveredByActiveVip && specialFeeAmount === 0 && (
                    <span className="text-xs font-semibold text-[#86efac]">
                      Incluso no Plano VIP
                    </span>
                  )}
                </div>

                {isCoveredByActiveVip && specialFeeAmount === 0 ? (
                  <p className="text-xs text-[#86efac] bg-[#142318] border border-[#25D366]/35 rounded-lg px-3.5 py-2.5">
                    Serviço coberto pelo plano {bookingVipValidation.planName}. Clique em &ldquo;Reservar Horário&rdquo;.
                  </p>
                ) : (
                  <>
                    {!(isCoveredByActiveVip && specialFeeAmount > 0) && (
                      <div className={`grid gap-2 ${isPaymentRequiredForBooking ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
                        {/* Option 1: Pix Sinal / Taxa da Data */}
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentOption('pix-sinal');
                            setIsPixPaid(false);
                          }}
                          className={`p-3 rounded-lg border text-left transition-all flex items-center justify-between gap-2 ${
                            paymentOption === 'pix-sinal'
                              ? 'bg-[#1D2125] border-[#F59E0B] ring-1 ring-[#F59E0B]/40'
                              : 'bg-[#151719] border-white/10 hover:border-white/20'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#F3F4F6] block truncate">
                              {specialFeeAmount > 0 ? 'Taxa de Reserva' : `Sinal (${pixConfig.depositPercentage}%)`}
                            </span>
                            <span className="text-sm font-black text-[#FBBF24] font-mono tabular-nums">
                              {formatCurrencyBRL(
                                specialFeeAmount > 0
                                  ? specialFeeAmount
                                  : selectedService.price * ((pixConfig.depositPercentage || 50) / 100)
                              )}
                            </span>
                          </div>
                          <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            paymentOption === 'pix-sinal' ? 'border-[#F59E0B] bg-[#F59E0B]' : 'border-white/30'
                          }`}>
                            {paymentOption === 'pix-sinal' && <Check className="w-3 h-3 text-[#0C0D0E] stroke-[3]" />}
                          </div>
                        </button>

                        {/* Option 2: Pix Total */}
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentOption('pix-total');
                            setIsPixPaid(false);
                          }}
                          className={`p-3 rounded-lg border text-left transition-all flex items-center justify-between gap-2 ${
                            paymentOption === 'pix-total'
                              ? 'bg-[#1D2125] border-[#F59E0B] ring-1 ring-[#F59E0B]/40'
                              : 'bg-[#151719] border-white/10 hover:border-white/20'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#F3F4F6] block truncate">
                              {specialFeeAmount > 0 ? 'Serviço + Taxa' : 'Valor Total (Pix)'}
                            </span>
                            <span className="text-sm font-black text-[#FBBF24] font-mono tabular-nums">
                              {formatCurrencyBRL(totalBookingAmount)}
                            </span>
                          </div>
                          <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            paymentOption === 'pix-total' ? 'border-[#F59E0B] bg-[#F59E0B]' : 'border-white/30'
                          }`}>
                            {paymentOption === 'pix-total' && <Check className="w-3 h-3 text-[#0C0D0E] stroke-[3]" />}
                          </div>
                        </button>

                        {/* Option 3: Presencial (only shown when allowed) */}
                        {!isPaymentRequiredForBooking && (
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentOption('presencial');
                              setIsPixPaid(false);
                            }}
                            className={`p-3 rounded-lg border text-left transition-all flex items-center justify-between gap-2 ${
                              paymentOption === 'presencial'
                                ? 'bg-[#1D2125] border-[#F59E0B] ring-1 ring-[#F59E0B]/40'
                                : 'bg-[#151719] border-white/10 hover:border-white/20'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-[#F3F4F6] block truncate">
                                Pagar na Barbearia
                              </span>
                              <span className="text-[11px] text-[#9CA3AF] block truncate">
                                Cartão, dinheiro ou Pix
                              </span>
                            </div>
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              paymentOption === 'presencial' ? 'border-[#F59E0B] bg-[#F59E0B]' : 'border-white/30'
                            }`}>
                              {paymentOption === 'presencial' && <Check className="w-3 h-3 text-[#0C0D0E] stroke-[3]" />}
                            </div>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Clean Code & Key Only Pix Card (no QR image) */}
                    {usesPixPayment && (
                      <div className="animate-in fade-in duration-150">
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
                              ? 'Taxa p/ Marcar a Vez (À Parte)'
                              : undefined
                          }
                          customTotalLabel={
                            specialFeeAmount > 0
                              ? effectiveServicePrice > 0
                                ? 'Serviço + Taxa'
                                : specialDateFeeInfo.label
                              : undefined
                          }
                          depositNotice={
                            specialFeeAmount > 0
                              ? 'Taxa à parte apenas para marcar a vez — não abate o valor do serviço.'
                              : undefined
                          }
                          hideSinalToggle={isCoveredByActiveVip && specialFeeAmount > 0}
                          isConfirmed={isPixPaid}
                          whatsappReceiptUrl={preBookingWaUrl}
                          confirmedText='Comprovante enviado no WhatsApp — clique em "Finalizar Agendamento" acima.'
                          onPaymentTypeChange={(type) => {
                            if (isCoveredByActiveVip && specialFeeAmount > 0) {
                              setPaymentOption('pix-total');
                            } else {
                              setPaymentOption(type === 'total' ? 'pix-total' : 'pix-sinal');
                            }
                            setIsPixPaid(false);
                          }}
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
            </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
