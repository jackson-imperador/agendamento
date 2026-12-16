export interface Barber {
  id: string;
  name: string;
  nickname: string;
  title: string;
  photoUrl: string;
  rating: number;
  reviewCount: number;
  experienceYears: number;
  bio: string;
  specialties: string[];
  signatureService: string;
  availableNext: string;
  instagram: string;
  phone?: string; // WhatsApp direto do colaborador/mestre
  email?: string;
  pin?: string; // PIN de acesso rápido
  commissionRate?: number; // % de comissão (ex: 50%)
  imageFit?: 'cover' | 'contain'; // Enquadramento da foto (sem cortar vs preencher)
  imagePosition?: 'center' | 'top' | 'bottom'; // Ponto focal da foto
}

export interface Service {
  id: string;
  name: string;
  category: 'Cortes' | 'Barba' | 'Combos' | 'Tratamentos' | 'Lounge';
  durationMinutes: number;
  price: number;
  description: string;
  shortDesc: string;
  popular?: boolean;
  vipOnly?: boolean;
  rituals: string[];
  imageUrl: string;
  imageFit?: 'cover' | 'contain'; // Enquadramento da foto (sem cortar vs preencher)
  imagePosition?: 'center' | 'top' | 'bottom'; // Ponto focal da foto
}

export interface TimeSlot {
  time: string;
  available: boolean;
}

export interface Appointment {
  id: string;
  serviceId: string;
  serviceName: string;
  barberId: string;
  barberName: string;
  date: string; // YYYY-MM-DD
  dateFormatted: string;
  time: string;
  price: number;
  durationMinutes: number;
  status: 'pending_approval' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  paymentMethod?: 'pix' | 'presencial';
  paymentType?: 'sinal' | 'total' | 'presencial';
  pixAmount?: number;
  pixStatus?: 'pending' | 'paid';
  paymentStatus?: 'pending' | 'partial' | 'paid';
  clientPaymentChoice?: 'paid_with_receipt' | 'not_paid';
  clientName: string;
  clientPhone: string;
  clientNotes?: string;
  vipPlanId?: 'bronze' | 'prata' | 'ouro' | string;
  vipPlanName?: string;
  coveredByVipPlan?: boolean;
  clientRating?: number;
  clientReview?: string;
  reviewedAt?: string;
  resultPhotos?: string[];
  baseServicePrice?: number;
  specialDateFee?: number;
  specialDateFeeLabel?: string;
  createdAt: string;
}

export interface SpecialtyCategory {
  id: string;
  label: string;
  filterKeyword?: string;
}

export interface PixConfig {
  key: string;
  keyType: 'cpf' | 'cnpj' | 'email' | 'phone' | 'random';
  merchantName: string;
  merchantCity: string;
  depositPercentage: number; // e.g. 50% ou 100%
  fixedDepositAmount?: number; // e.g. 30 (R$)
  requireDeposit: boolean;
  bookingPaymentPolicy?: 'free_or_optional' | 'require_payment'; // Liberado sem pagar ou exige pagamento prévio
  // Suporte a foto JPG/PNG oficial do QR Code do banco & código Copia e Cola
  customQrImageUrl?: string; // Imagem do QR Code oficial enviado pelo usuário (Base64 ou URL)
  customPayload?: string; // Código Copia e Cola oficial gerado pelo banco do usuário
  useCustomImage?: boolean; // Se verdadeiro, exibe a foto oficial do usuário em vez do QR Code gerado
  // Taxa adicional simbólica por período / datas específicas (ex: dia 20 ao dia 30)
  specialFeeEnabled?: boolean;
  specialFeeAmount?: number;
  specialFeeStartDate?: string; // YYYY-MM-DD
  specialFeeEndDate?: string; // YYYY-MM-DD
  specialFeeLabel?: string;
  specialFeeRequireUpfrontPix?: boolean;
  specialFeeExemptVip?: boolean;
}

export interface LoyaltyProfile {
  name: string;
  phone: string;
  tier: 'Membro Prata' | 'Membro Ouro' | 'Clube Black Imperial';
  tierBadge: string;
  points: number;
  nextTierPoints: number;
  memberSince: string;
  totalVisits: number;
  averageFrequencyDays: number;
  totalSpent: number;
  history: {
    month: string;
    visits: number;
    spent: number;
    pointsEarned: number;
  }[];
}

export interface Reward {
  id: string;
  title: string;
  pointsCost: number;
  priceValue?: number; // Valor equivalente em R$
  category: string;
  description: string;
  claimed?: boolean;
  voucherCode?: string;
}

export interface VipSubscriptionPlan {
  id: 'bronze' | 'prata' | 'ouro' | string;
  name: string;
  badge: string;
  promoTag?: string;
  monthlyPrice: number;
  originalPrice?: number;
  headline: string;
  perks: string[];
  popular?: boolean;
  accentColor?: 'bronze' | 'silver' | 'gold';
}

export interface VipClubConfig {
  pointsPerReal: number; // ex: 1 ponto por cada R$ 1,00 gasto
  silverMinPoints: number;
  goldMinPoints: number;
  blackMinPoints: number;
  goldDiscountPercent: number; // ex: 10%
  blackDiscountPercent: number; // ex: 20%
  monthlyVipSubscriptionPrice: number; // ex: 189.90
  activePlanTitle: string; // ex: "Plano Black Signature (Cortes Ilimitados)"
  plans?: VipSubscriptionPlan[];
}

export interface VipSubscriber {
  id: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  planId: 'bronze' | 'prata' | 'ouro' | string;
  status: 'active' | 'expired' | 'cancelled';
  startedAt: string;
  validUntil?: string;
  paymentMethod?: 'dinheiro' | 'pix' | 'cartao' | 'cortesia' | string;
  notes?: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: 'fade' | 'barba' | 'classico' | 'freestyle' | 'produtos';
  barberName: string;
  technique: string;
  description: string;
  imageUrl: string;
  beforeImageUrl?: string;
  likesCount: number;
  userLiked?: boolean;
  isWeekHighlight?: boolean;
  isTrending?: boolean;
  price?: number;
  tags: string[];
  imageFit?: 'cover' | 'contain';
  imagePosition?: 'center' | 'top' | 'bottom';
  clientName?: string;
  clientPhone?: string;
  appointmentId?: string;
}

export interface AtelierConfig {
  name: string;
  tagline: string;
  phone: string;
  instagram?: string;
  mainWhatsApp?: string; // WhatsApp do Dono / Recepção para receber todos os agendamentos
  whatsappDestination?: 'owner' | 'barber' | 'both'; // Para onde direcionar os agendamentos
  autoOpenWhatsAppOnBooking?: boolean; // Abrir WhatsApp automaticamente ao concluir reserva
  address: string;
  city: string;
  valetParking: boolean;
  whiskyLounge: boolean;
  hoursWeek: string;
  hoursSaturday: string;
  hoursSunday: string;
  heroImageUrl: string;
  heroImageFit?: 'cover' | 'contain'; // 'cover' para preencher ou 'contain' para foto inteira
  heroImagePosition?: 'center' | 'top' | 'bottom';
  heroTitle: string;
  heroTitleAccent: string;
  heroDescription: string;
  badgeText: string;
  statusText: string;
  establishedYear: string;
  amenity1: string;
  amenity2: string;
  amenity3: string;
}

export interface BlockedSlot {
  id: string;
  date: string; // 'YYYY-MM-DD'
  time: string; // '14:00'
  barberId: string; // 'all' or specific barber ID
  reason?: string;
}

export interface SlotAvailability {
  time: string;
  status: 'available' | 'booked' | 'in_progress' | 'blocked';
  bookedBy?: string;
  serviceName?: string;
  appointmentId?: string;
  blockReason?: string;
}

export interface Course {
  id: string;
  title: string;
  instructor: string;
  durationHours: number;
  price: number;
  level: 'Iniciante' | 'Intermediário' | 'Avançado / Master';
  description: string;
  syllabus: string[];
  imageUrl: string;
  imageFit?: 'cover' | 'contain';
  imagePosition?: 'center' | 'top' | 'bottom';
  availableSpots: number;
  startDate: string;
  category: 'Cortes & Fade' | 'Barba & Visagismo' | 'Gestão & Negócios';
}

export interface BarberNotification {
  id: string;
  barberId: string;
  appointmentId: string;
  clientName: string;
  clientPhone: string;
  serviceName: string;
  date: string;
  dateFormatted: string;
  time: string;
  price: number;
  clientPaymentChoice?: 'paid_with_receipt' | 'not_paid';
  paymentSummary?: string;
  read: boolean;
  createdAt: string;
}

export interface ClientUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  password?: string;
  memberCode: string; // Ex: IMP-7049
  tier: 'Cliente Cadastrado' | 'Membro Prata' | 'Membro Ouro' | 'Clube Black Imperial';
  points: number;
  joinedDate: string;
}

export type BlockReason = 'falta_pagamento' | 'falta_respeito' | 'no_show' | 'outro';

export interface BlockedClient {
  id: string;
  name: string;
  phone: string;
  email?: string;
  reason: BlockReason;
  reasonDetails?: string;
  blockedBy: string; // Ex: "Administrador" ou "Barbeiro Rodrigo Santos"
  blockedAt: string; // Data do bloqueio
}

export type UserRole = 'client' | 'barber' | 'admin';
export type AuthModalMode = 'client-login' | 'client-register' | 'barber-login' | 'admin-login' | null;

