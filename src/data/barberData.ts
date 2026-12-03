import { Barber, Service, LoyaltyProfile, Reward, Appointment, GalleryItem, AtelierConfig, BlockedSlot, Course, VipClubConfig, VipSubscriptionPlan, VipSubscriber, BarberNotification, ClientUser, SpecialtyCategory, BlockedClient } from '../types';

export const INITIAL_COURSES: Course[] = [
  {
    id: 'course-1',
    title: 'Masterclass Fade Cirúrgico & Texturização Avançada',
    instructor: 'NEM BARBEIRO',
    durationHours: 16,
    price: 850.0,
    level: 'Avançado / Master',
    description: 'Imersão prática presencial em técnicas de Skin Fade sem marcação, uso cirúrgico da shaver e texturização em cabelos masculinos.',
    syllabus: [
      'Graduação da lâmina zero até tesoura de desbaste',
      'Harmonização craniana e visagismo masculino',
      'Técnica de toalha quente com óleos essenciais',
      'Fotografia e iluminação para Instagram de barbearia'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=800&q=80',
    availableSpots: 6,
    startDate: 'Próxima Turma · Rio de Janeiro',
    category: 'Cortes & Fade'
  },
  {
    id: 'course-2',
    title: 'Escultura de Barba Imperial & Barboterapia de Alto Padrão',
    instructor: 'NEM BARBEIRO',
    durationHours: 12,
    price: 680.0,
    level: 'Intermediário',
    description: 'Aprenda a criar linhas milimétricas com navalha tradicional, tratamento de foliculite com argiloterapia e massagem facial relaxante.',
    syllabus: [
      'Angulação e pressão correta da navalhete',
      'Protocolo de 4 toalhas quentes e ozonioterapia',
      'Alinhamento com a mandíbula e formato de rosto',
      'Venda consultiva de cosméticos pós-barba'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=800&q=80',
    availableSpots: 8,
    startDate: 'Próxima Turma · Rio de Janeiro',
    category: 'Barba & Visagismo'
  },
  {
    id: 'course-3',
    title: 'Gestão 360° para Donos de Barbearias Lucrativas',
    instructor: 'Jackson do Carmo Caetano',
    durationHours: 20,
    price: 1200.0,
    level: 'Iniciante',
    description: 'Como dobrar o ticket médio da sua barbearia, reter clientes VIP e estruturar um clube de assinaturas recorrente.',
    syllabus: [
      'Precificação estratégica de serviços e cortes',
      'Contratação e comissão de barbeiros',
      'Experiência do cliente com lounge e bebidas',
      'Automação de agendamentos e redução de no-shows'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=800&q=80',
    availableSpots: 12,
    startDate: '01 de Dezembro de 2026',
    category: 'Gestão & Negócios'
  }
];

export const MASTER_BARBERS: Barber[] = [
  {
    id: 'nem-barbeiro',
    name: 'NEM BARBEIRO',
    nickname: 'Barbeiro 01',
    title: 'Barbeiro Titular · Especialista em Degradê & Navalha',
    photoUrl: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=80',
    rating: 5.0,
    reviewCount: 128,
    experienceYears: 8,
    bio: 'Barbeiro titular da Barbearia IMPERADOR no Rio de Janeiro. Especialista em degradê navalhado, acabamento na régua, cortes modernos e barba alinhada com precisão.',
    specialties: ['Degradê & Fade', 'Navalha Tradicional', 'Acabamento & Pezinho', 'Barba Alinhada'],
    signatureService: 'Corte Assinatura Imperial',
    availableNext: 'Terça a Domingo · 09:00 às 20:30',
    instagram: '@imperador.corte11',
    phone: '(21) 97425-6339',
    email: 'jackson.tcrx@gmail.com',
    pin: '1234',
    commissionRate: 50
  }
];

export const DEFAULT_SPECIALTY_CATEGORIES: SpecialtyCategory[] = [
  { id: 'todos', label: 'Todos os Barbeiros', filterKeyword: '' },
  { id: 'navalha', label: 'Navalha Tradicional', filterKeyword: 'navalha' },
  { id: 'fade', label: 'Degradê & Fade', filterKeyword: 'fade' },
  { id: 'visagismo', label: 'Visagismo & Consultoria', filterKeyword: 'visagismo' },
  { id: 'tratamentos', label: 'Terapias & Grisalhos', filterKeyword: 'capilar' }
];

export const SERVICES_CATALOG: Service[] = [
  {
    id: 'corte-assinatura',
    name: 'Corte Assinatura Imperial',
    category: 'Cortes',
    durationMinutes: 45,
    price: 95.0,
    description: 'Diagnóstico visagista personalizado, corte com tesouras alemãs de alta liga ou máquina de precisão, lavagem com xampu esfoliante mentolado e finalização com pomada matte italiana.',
    shortDesc: 'Visagismo, tesoura artesanal e styling com pomada nobre.',
    popular: true,
    rituals: [
      'Análise visagista da estrutura facial e craniana',
      'Lavagem prévia com xampu esfoliante refrescante de menta',
      'Corte de alta precisão com tesoura fio laser',
      'Higienização com toalha refrescante pós-corte',
      'Finalização com pomada matte artesanal de fixação média'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'barba-terapia',
    name: 'Barba Terapia Tradicional',
    category: 'Barba',
    durationMinutes: 40,
    price: 85.0,
    description: 'Cuidado tradicional com toalha quente aromatizada com infusão de eucalipto, aplicação de óleo pré-shave hidratante, navalha descartável japonesa e bálsamo refrescante finalizador.',
    shortDesc: 'Toalhas quentes, navalhete japonês, óleo essencial e bálsamo.',
    popular: true,
    rituals: [
      'Aplicação de toalha quente com vapor de óleos essenciais',
      'Massagem facial com óleo vegetal de semente de uva e jojoba',
      'Espuma densa aquecida batida na tigela de cerâmica',
      'Escultura precisa com lâmina japonesa Feather',
      'Toalha fria para fechamento de poros e loção pós-barba calmante'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'corte-tesoura-toalha',
    name: 'Corte Tesoura & Toalha Quente',
    category: 'Cortes',
    durationMinutes: 50,
    price: 110.0,
    description: 'Executado exclusivamente na tesoura, ideal para comprimentos médios e clássicos. Acompanha toalha quente cervical aromatizada para relaxamento muscular instantâneo.',
    shortDesc: 'Corte 100% tesoura, relaxamento cervical e secagem modelada.',
    rituals: [
      'Mapeamento dos redemoinhos e caimento natural do fio',
      'Corte milimétrico na tesoura fio navalha',
      'Toalha quente aromática posicionada na nuca e ombros',
      'Lavagem capilar nutritiva com massagem de 5 minutos',
      'Secagem e modelagem com tônico fixador texturizador'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'combo-imperial-vip',
    name: 'Combo Imperial VIP Completo',
    category: 'Combos',
    durationMinutes: 80,
    price: 165.0,
    description: 'A experiência definitiva do cavalheiro. Corte Assinatura, Barba Terapia Tradicional, massagem relaxante na cervical, drink de boas-vindas da nossa carta de single malts e charuto opcional.',
    shortDesc: 'Corte Assinatura + Barba Terapia + Single Malt de cortesia.',
    popular: true,
    vipOnly: true,
    rituals: [
      'Boas-vindas no Lounge com dose de Whisky Single Malt 12 anos ou Espresso',
      'Corte Assinatura completo com consultoria visagista',
      'Barba Terapia com dupla toalha quente e massagem facial',
      'Esfoliação suave e hidratação com ácido hialurônico masculino',
      'Massagem cervical vibratória de alívio tensional'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'camuflagem-grisalhos',
    name: 'Alinhamento & Camuflagem de Grisalhos',
    category: 'Tratamentos',
    durationMinutes: 45,
    price: 90.0,
    description: 'Tonalização suave e discreta sem aspecto artificial de tintura. Disfarça os fios brancos na proporção desejada (30%, 50% ou 80%), mantendo a sofisticação natural.',
    shortDesc: 'Disfarce natural de fios brancos com efeito rejuvenescedor sutil.',
    rituals: [
      'Teste de mecha e dosagem personalizada do tom cinza platina/castanho',
      'Aplicação de fórmula semipermanente livre de amônia',
      'Tempo de pausa de 10 minutos com toalha morna',
      'Lavagem antioxidante com protetor térmico e brilho acetinado'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=600&q=80'
  },
  {
    id: 'tratamento-capilar',
    name: 'Tratamento Capilar & Massagem Craniana',
    category: 'Tratamentos',
    durationMinutes: 35,
    price: 75.0,
    description: 'Protocolo de estimulação folicular com tônico de biotina, cafeína vegetal e massagem craniana profunda para desacelerar a queda e revigorar os bulbos capilares.',
    shortDesc: 'Biotina, argila purificante e 20 min de massagem craniana.',
    rituals: [
      'Argiloterapia purificante no couro cabeludo',
      'Vapor de ozônio para desobstrução folicular profunda',
      'Aplicação de sérum enriquecido com cafeína e pantenol',
      'Massagem craniana shiatsu de alta descompressão'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1517832606589-7629c3397143?auto=format&fit=crop&w=600&q=80'
  }
];

export const INITIAL_LOYALTY: LoyaltyProfile = {
  name: 'Jackson do Carmo Caetano',
  phone: '(21) 97425-6339',
  tier: 'Membro Ouro',
  tierBadge: 'CLUBE IMPERADOR',
  points: 0,
  nextTierPoints: 3000,
  memberSince: '2026',
  totalVisits: 14,
  averageFrequencyDays: 14,
  totalSpent: 1680.0,
  history: [
    { month: 'Jun', visits: 2, spent: 230, pointsEarned: 320 },
    { month: 'Jul', visits: 2, spent: 250, pointsEarned: 350 },
    { month: 'Ago', visits: 3, spent: 345, pointsEarned: 480 },
    { month: 'Set', visits: 2, spent: 260, pointsEarned: 370 },
    { month: 'Out', visits: 3, spent: 395, pointsEarned: 550 },
    { month: 'Nov', visits: 2, spent: 200, pointsEarned: 380 }
  ]
};

export const REWARDS_CATALOG: Reward[] = [
  {
    id: 'rew-cerveja',
    title: 'Cerveja Artesanal IPA Reserva',
    pointsCost: 350,
    priceValue: 28.0,
    category: 'Bebidas & Lounge',
    description: 'Uma garrafa gelada da nossa IPA artesanal envelhecida em barril de carvalho no Lounge VIP.',
    claimed: false
  },
  {
    id: 'rew-toalha',
    title: 'Toalha Quente Aromática Extra',
    pointsCost: 600,
    priceValue: 45.0,
    category: 'Tratamentos',
    description: 'Adicional de 15 minutos de toalhas quentes com óleos essenciais pós-corte.',
    claimed: false
  },
  {
    id: 'rew-pomada',
    title: 'Pomada Matte Imperial Noir 100g',
    pointsCost: 950,
    priceValue: 79.0,
    category: 'Produtos Exclusivos',
    description: 'Nossa pomada modeladora artesanal de efeito seco e fragrância amadeirada com noz-moscada.',
    claimed: false
  },
  {
    id: 'rew-barba-free',
    title: 'Escultura de Barba Cortesia',
    pointsCost: 1200,
    priceValue: 85.0,
    category: 'Serviços',
    description: 'Uma sessão completa de Barba Terapia Tradicional totalmente gratuita.',
    claimed: false
  },
  {
    id: 'rew-combo-50',
    title: 'Assinatura Mensal VIP 50% OFF',
    pointsCost: 2000,
    priceValue: 95.0,
    category: 'Assinaturas',
    description: 'Desconto de 50% na primeira mensalidade do Clube VIP com cortes ilimitados.',
    claimed: false
  }
];

export const DEFAULT_VIP_PLANS: VipSubscriptionPlan[] = [
  {
    id: 'bronze',
    name: 'VIP Bronze',
    badge: 'Plano Mensal',
    promoTag: 'Economize até 45% vs. avulso',
    monthlyPrice: 149.90,
    originalPrice: 280.00,
    headline: '1 corte gratuito por semana',
    perks: [
      '1 corte gratuito por semana (até 4 cortes no mês)',
      'Lavagem refrescante e finalização com pomada inclusas',
      'Café espresso ou água cortesia em todas as visitas',
      'Acúmulo de pontos em serviços extras e produtos'
    ],
    popular: false,
    accentColor: 'bronze'
  },
  {
    id: 'prata',
    name: 'VIP Prata',
    badge: 'Mais Escolhido',
    promoTag: 'Melhor custo-benefício mensal',
    monthlyPrice: 189.90,
    originalPrice: 360.00,
    headline: '1 corte por semana + 1 acabamento (Pezinho)',
    perks: [
      '1 corte gratuito por semana (até 4 cortes no mês)',
      '1 acabamento ("Pezinho") gratuito por semana para manter a régua',
      '10% de desconto em Barba Terapia e produtos da casa',
      'Prioridade para escolher horários na sexta e sábado'
    ],
    popular: true,
    accentColor: 'silver'
  },
  {
    id: 'ouro',
    name: 'VIP Ouro',
    badge: 'Ilimitado',
    promoTag: 'Sempre alinhado, todos os dias',
    monthlyPrice: 249.90,
    originalPrice: 520.00,
    headline: 'Quantos cortes quiser na semana',
    perks: [
      'Cortes ilimitados — quantos cortes quiser na semana',
      'Acabamento ("Pezinho") ilimitado sempre que precisar alinhar',
      '1 bebida cortesia por visita (Whisky, Cerveja IPA ou Espresso)',
      '20% de desconto em Barba Terapia, tratamentos e pomadas'
    ],
    popular: false,
    accentColor: 'gold'
  }
];

export const INITIAL_VIP_CONFIG: VipClubConfig = {
  pointsPerReal: 1.0,
  silverMinPoints: 0,
  goldMinPoints: 1000,
  blackMinPoints: 3000,
  goldDiscountPercent: 10,
  blackDiscountPercent: 20,
  monthlyVipSubscriptionPrice: 189.90,
  activePlanTitle: 'Clube VIP Mensal — Planos Bronze, Prata & Ouro',
  plans: DEFAULT_VIP_PLANS
};

const getDynamicDateStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const TODAY_DATE_STR = getDynamicDateStr(0);

export const INITIAL_APPOINTMENTS: Appointment[] = [];

export const INITIAL_VIP_SUBSCRIBERS: VipSubscriber[] = [];

export const INITIAL_ATELIER_CONFIG: AtelierConfig = {
  name: 'Barbearia IMPERADOR',
  tagline: 'Estilo, precisão na navalha e atendimento exclusivo no Rio de Janeiro.',
  phone: '(21) 97425-6339',
  instagram: '@imperador.corte11',
  mainWhatsApp: '(21) 97425-6339',
  whatsappDestination: 'owner',
  autoOpenWhatsAppOnBooking: true,
  address: 'Rio de Janeiro',
  city: 'Rio de Janeiro - RJ',
  valetParking: false,
  whiskyLounge: true,
  hoursWeek: '09:00 - 20:30',
  hoursSaturday: '09:00 - 20:30',
  hoursSunday: '09:00 - 20:30',
  heroImageUrl: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1600&q=80',
  heroTitle: 'Precisão Cirúrgica.',
  heroTitleAccent: 'Estilo de Imperador.',
  heroDescription: 'Agende seu horário específico com NEM BARBEIRO de Terça a Domingo, das 09:00 às 20:30, no Rio de Janeiro. Corte na régua, barba alinhada e Clube VIP mensal.',
  badgeText: 'Barbearia IMPERADOR · Rio de Janeiro',
  statusText: 'Terça a Domingo · 09:00 às 20:30',
  establishedYear: '@imperador.corte11',
  amenity1: 'Horários específicos 09:00 às 20:30',
  amenity2: 'Terça a Domingo · Rio de Janeiro',
  amenity3: 'Clube VIP Bronze, Prata & Ouro'
};

export const INITIAL_GALLERY: GalleryItem[] = [
  {
    id: 'gal-1',
    title: 'Skin Fade Taper & Texturizado',
    category: 'fade',
    barberName: 'NEM BARBEIRO',
    technique: 'Low Skin Fade Cirúrgico + Topo Texturizado',
    description: 'Finalizado com pomada matte e acabamento preciso na navalha.',
    imageUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=800&q=80',
    beforeImageUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80',
    likesCount: 148,
    userLiked: false,
    isWeekHighlight: true,
    isTrending: true,
    tags: ['Skin Fade', 'Corte da Semana', 'Na Régua']
  },
  {
    id: 'gal-2',
    title: 'Degradê Navalhado Americano',
    category: 'fade',
    barberName: 'NEM BARBEIRO',
    technique: 'Mid Fade + Crop Cut na navalha',
    description: 'Transição suave da zero navalhada até o topo com acabamento limpo.',
    imageUrl: 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=800&q=80',
    beforeImageUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
    likesCount: 94,
    userLiked: false,
    tags: ['Mid Fade', 'Degradê', 'Navalhado']
  },
  {
    id: 'gal-3',
    title: 'Alinhamento & Barba na Navalha',
    category: 'barba',
    barberName: 'NEM BARBEIRO',
    technique: 'Escultura de Barba + Toalha Quente',
    description: 'Contornos na lâmina com toalha quente e hidratação pós-barba.',
    imageUrl: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=800&q=80',
    beforeImageUrl: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=800&q=80',
    likesCount: 72,
    userLiked: false,
    tags: ['Barba', 'Toalha Quente']
  },
  {
    id: 'gal-4',
    title: 'Social Executivo & Tesoura',
    category: 'classico',
    barberName: 'NEM BARBEIRO',
    technique: 'Corte Clássico na Tesoura + Pezinho Alinhado',
    description: 'Visual limpo e alinhado com acabamento duradouro.',
    imageUrl: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=800&q=80',
    likesCount: 65,
    userLiked: false,
    tags: ['Clássico', 'Tesoura']
  }
];

export const INITIAL_BLOCKED_SLOTS: BlockedSlot[] = [];

export const INITIAL_CLIENT_USER: ClientUser = {
  id: 'usr-jackson-01',
  name: 'Jackson do Carmo Caetano',
  email: 'jackson.tcrx@gmail.com',
  phone: '(21) 97425-6339',
  memberCode: 'IMP-0001',
  tier: 'Cliente Cadastrado',
  points: 0,
  joinedDate: '2026'
};

export const INITIAL_NOTIFICATIONS: BarberNotification[] = [];

export const INITIAL_BLOCKED_CLIENTS: BlockedClient[] = [];



