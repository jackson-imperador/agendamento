import React, { useState } from 'react';
import { Scissors, Clock, Sparkles, CheckCircle2, X, GlassWater } from 'lucide-react';
import { SERVICES_CATALOG } from '../data/barberData';
import { Service } from '../types';
import { formatCurrencyBRL } from '../utils/formatters';

interface ServicesScreenProps {
  onSelectServiceForBooking: (serviceId: string) => void;
  activeModalService?: Service | null;
  onCloseModal?: () => void;
  services?: Service[];
}

export const ServicesScreen: React.FC<ServicesScreenProps> = ({
  onSelectServiceForBooking,
  activeModalService: externalModalService,
  onCloseModal: externalCloseModal,
  services = SERVICES_CATALOG
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [localModalService, setLocalModalService] = useState<Service | null>(null);

  const activeService = externalModalService || localModalService;
  const handleClose = () => {
    if (externalCloseModal) externalCloseModal();
    setLocalModalService(null);
  };

  const categories = [
    { id: 'todos', label: 'Todos os Serviços' },
    { id: 'Cortes', label: 'Cortes & Estilo' },
    { id: 'Barba', label: 'Barba & Cuidados' },
    { id: 'Combos', label: 'Combos VIP' },
    { id: 'Tratamentos', label: 'Tratamentos Capilares' }
  ];

  const filteredServices = services.filter((s) => {
    if (selectedCategory === 'todos') return true;
    return s.category === selectedCategory;
  });

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 pb-12">
      {/* Title & Introduction */}
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B]">
          Menu de Serviços & Cuidados
        </span>
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#F3F4F6]">
          Catálogo Imperial
        </h1>
        <p className="text-sm text-[#9CA3AF] leading-relaxed">
          Cada serviço é uma cerimônia de cuidado masculino com toalhas quentes aromáticas, cosméticos de procedência e conforto sem pressa.
        </p>

        {/* Categories Tab Bar */}
        <div className="pt-4 flex items-center justify-center gap-2 flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 ${
                selectedCategory === cat.id
                  ? 'bg-[#F59E0B] text-[#0C0D0E] font-bold shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                  : 'bg-[#151719] hover:bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/[0.06]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Services List / Grid (2-column side-by-side on mobile, 3-column on tablet/desktop) */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-2.5 sm:gap-4 md:gap-5">
        {filteredServices.map((service) => (
          <div
            key={service.id}
            className="group relative bg-[#151719] hover:bg-[#181b1e] border border-white/[0.08] hover:border-[#F59E0B]/50 rounded-xl overflow-hidden transition-all duration-300 shadow-xl flex flex-col justify-between"
          >
            {/* Top Photo Visual (Identificação Imediata do Corte) */}
            <div className="relative w-full aspect-[4/3] sm:h-40 md:h-48 bg-[#0C0D0E] overflow-hidden">
              {service.imageFit === 'contain' && (
                <img
                  src={service.imageUrl}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-md opacity-30 scale-125"
                />
              )}
              <img
                src={service.imageUrl}
                alt={service.name}
                className={`relative z-10 w-full h-full ${
                  service.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                } ${
                  service.imagePosition === 'top' ? 'object-top' : service.imagePosition === 'bottom' ? 'object-bottom' : 'object-center'
                } group-hover:scale-105 transition-transform duration-500`}
                loading="lazy"
              />
              {/* Vignette Overlay */}
              <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#151719] via-transparent to-black/35 pointer-events-none" />

              {/* Category & Top Badges */}
              <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 flex items-center gap-1 flex-wrap max-w-[85%]">
                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider bg-black/80 backdrop-blur-md text-[#F3F4F6] px-1.5 py-0.5 rounded border border-white/10 truncate">
                  {service.category}
                </span>
                {service.popular && (
                  <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-[#F59E0B] text-[#0C0D0E] px-1.5 py-0.5 rounded shadow-sm">
                    Top
                  </span>
                )}
              </div>

              {/* Duration Badge */}
              <div className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 flex items-center gap-1 text-[9px] sm:text-[11px] font-mono font-bold bg-black/80 backdrop-blur-md text-[#F59E0B] px-1.5 py-0.5 rounded border border-[#F59E0B]/30">
                <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#F59E0B]" />
                <span>{service.durationMinutes}m</span>
              </div>
            </div>

            {/* Content & Details (Zero clutter, sem etapas do atendimento) */}
            <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between space-y-2 sm:space-y-3">
              <div>
                <h3 className="text-xs sm:text-sm md:text-base font-bold text-[#F3F4F6] group-hover:text-[#F59E0B] transition-colors line-clamp-2 leading-tight">
                  {service.name}
                </h3>
                <p className="text-[10px] sm:text-xs text-[#9CA3AF] line-clamp-2 mt-1 leading-snug">
                  {service.shortDesc || service.description}
                </p>
              </div>

              {/* Price & Actions */}
              <div className="pt-2 border-t border-white/[0.06] space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-[10px] sm:text-xs text-[#9CA3AF] uppercase tracking-wider font-semibold">Valor</span>
                  <span className="text-sm sm:text-base md:text-lg font-black text-[#FBBF24] font-mono tabular-nums">
                    {formatCurrencyBRL(service.price)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    onClick={() => onSelectServiceForBooking(service.id)}
                    className="w-full h-8 sm:h-9 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-[11px] sm:text-xs uppercase tracking-wider transition-all shadow-[0_2px_10px_rgba(245,158,11,0.2)] active:scale-95 flex items-center justify-center gap-1"
                  >
                    <Scissors className="w-3 h-3 stroke-[2.5]" />
                    <span>Agendar</span>
                  </button>

                  <button
                    onClick={() => setLocalModalService(service)}
                    className="w-full text-center text-[10px] sm:text-xs text-[#9CA3AF] hover:text-[#F59E0B] transition-colors py-0.5 truncate"
                  >
                    Ver Detalhes do Corte
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Ritual Details Modal Drawer */}
      {activeService && (
        <ServiceDetailModal
          service={activeService}
          onClose={handleClose}
          onSelectServiceForBooking={onSelectServiceForBooking}
        />
      )}
    </div>
  );
};

interface ServiceDetailModalProps {
  service: Service;
  onClose: () => void;
  onSelectServiceForBooking: (serviceId: string) => void;
}

export const ServiceDetailModal: React.FC<ServiceDetailModalProps> = ({
  service,
  onClose,
  onSelectServiceForBooking
}) => {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto scrollbar-none rounded-2xl bg-[#151719] border border-[#F59E0B]/30 shadow-2xl overflow-hidden"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full bg-black/75 backdrop-blur-md border border-white/20 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors"
          aria-label="Fechar detalhes da foto"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Large Photo Header in Modal */}
        <div className="relative w-full h-56 sm:h-72 bg-[#0C0D0E] overflow-hidden">
          {service.imageFit === 'contain' && (
            <img
              src={service.imageUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover blur-md opacity-30 scale-125"
            />
          )}
          <img
            src={service.imageUrl}
            alt={service.name}
            className={`relative z-10 w-full h-full ${
              service.imageFit === 'contain' ? 'object-contain' : 'object-cover'
            } ${
              service.imagePosition === 'top' ? 'object-top' : service.imagePosition === 'bottom' ? 'object-bottom' : 'object-center'
            }`}
          />
          <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#151719] via-transparent to-black/40 pointer-events-none" />
          <div className="absolute bottom-3 left-4 right-4 z-20">
            <span className="text-[10px] font-bold tracking-[0.08em] uppercase text-[#F59E0B] bg-black/80 px-2 py-0.5 rounded border border-[#F59E0B]/30 inline-block mb-1">
              {service.category}
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#F3F4F6] drop-shadow-md">
              {service.name}
            </h2>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#9CA3AF] font-mono border-b border-white/[0.08] pb-3">
            <span className="flex items-center gap-1.5 text-[#F3F4F6]">
              <Clock className="w-3.5 h-3.5 text-[#F59E0B]" />
              Duração: {service.durationMinutes} minutos
            </span>
            <span className="text-base font-black text-[#FBBF24]">
              {formatCurrencyBRL(service.price)}
            </span>
          </div>

          {/* Mensagem Inspiradora Simples & Chamada para o Corte/Serviço */}
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-gradient-to-br from-[#F59E0B]/10 via-[#1D2125] to-[#121314] border border-[#F59E0B]/30 space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F59E0B]">
                <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Sua Melhor Versão Começa Aqui</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-[#F3F4F6] leading-snug italic">
                {service.category === 'Barba'
                  ? '"Barba alinhada é assinatura de respeito. Reserve seu momento e saia com a confiança renovada."'
                  : service.category === 'Combos'
                  ? '"Visual completo da cabeça à barba: saia pronto para impressionar em qualquer ocasião."'
                  : service.category === 'Tratamentos'
                  ? '"Cuidar de você é o melhor investimento. Renove seu visual com conforto e leveza."'
                  : '"Um bom corte muda mais que o espelho — transforma sua postura, sua presença e o seu dia."'}
              </p>
              <p className="text-xs text-[#9CA3AF]">
                Garanta sua cadeira com <strong className="text-[#FBBF24]">{service.name}</strong> e aproveite um atendimento sem pressa.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#1D2125] border border-white/[0.06] flex items-center gap-2 text-[#E3E2E3]">
                <CheckCircle2 className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>Corte e acabamento no seu estilo</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#1D2125] border border-white/[0.06] flex items-center gap-2 text-[#E3E2E3]">
                <CheckCircle2 className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>Atendimento pontual sem fila de espera</span>
              </div>
            </div>
          </div>

          {/* Atelier Amenities Included */}
          <div className="p-3 rounded-lg bg-[#121314] border border-white/[0.06] flex items-center justify-between text-xs text-[#9CA3AF]">
            <div className="flex items-center gap-2">
              <GlassWater className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span className="text-[11px] sm:text-xs">Inclui: Café espresso moído na hora ou dose de Whisky Single Malt</span>
            </div>
            <span className="text-[#F59E0B] font-bold text-[9px] uppercase shrink-0">Cortesia</span>
          </div>

          {/* CTA */}
          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6]"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectServiceForBooking(service.id);
              }}
              className="flex-1 h-11 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2"
            >
              <Scissors className="w-4 h-4" />
              <span>Agendar este Serviço</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
