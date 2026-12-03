import React from 'react';
import { Crown, MapPin, Phone, ShieldCheck, Lock, Instagram, MessageCircle } from 'lucide-react';
import { AtelierConfig } from '../types';
import { INITIAL_ATELIER_CONFIG } from '../data/barberData';

interface AtelierFooterProps {
  atelierConfig?: AtelierConfig;
  onOpenAdminAuth?: () => void;
  isClientLoggedIn?: boolean;
}

export const AtelierFooter: React.FC<AtelierFooterProps> = ({
  atelierConfig = INITIAL_ATELIER_CONFIG,
  onOpenAdminAuth,
  isClientLoggedIn = false
}) => {
  const instagramHandle = (atelierConfig.instagram || '@imperador.corte11').replace(/^@/, '');
  const instagramUrl = `https://instagram.com/${instagramHandle}`;
  const rawPhone = (atelierConfig.mainWhatsApp || atelierConfig.phone || '(21) 97425-6339').replace(/\D/g, '');
  const whatsappUrl = `https://wa.me/${rawPhone.length <= 11 ? `55${rawPhone}` : rawPhone}`;

  return (
    <footer className="border-t border-white/[0.07] bg-[#0C0D0E] text-[#9CA3AF] text-xs pt-12 pb-16 px-4 md:px-8 mt-16">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
        {/* Brand */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded bg-[#151719] border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B]">
              <Crown className="w-3.5 h-3.5" />
            </div>
            <span className="text-sm font-extrabold tracking-tight text-[#F3F4F6] uppercase">
              {atelierConfig.name}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#9CA3AF]">
            {atelierConfig.tagline}
          </p>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-[#FBBF24] hover:text-[#F59E0B] font-mono text-[11px] transition-colors"
          >
            <Instagram className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>@{instagramHandle}</span>
          </a>
        </div>

        {/* Location & Contact */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F3F4F6] block">
            Localização & Contato
          </span>
          <p className="flex items-start gap-2 text-xs">
            <MapPin className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <span>{atelierConfig.address}<br />{atelierConfig.city}</span>
          </p>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-xs text-[#86efac] hover:text-[#25D366] transition-colors"
          >
            <Phone className="w-3.5 h-3.5 text-[#25D366] shrink-0" />
            <span className="font-mono">{atelierConfig.phone} · WhatsApp</span>
          </a>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-xs text-[#9CA3AF] hover:text-[#FBBF24] transition-colors"
          >
            <Instagram className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
            <span className="font-mono">@{instagramHandle}</span>
          </a>
        </div>

        {/* Hours */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F3F4F6] block">
            Horário de Atendimento
          </span>
          <div className="space-y-1 font-mono text-xs">
            <div className="flex justify-between">
              <span>Terça a Sexta:</span>
              <strong className="text-[#F3F4F6]">{atelierConfig.hoursWeek}</strong>
            </div>
            <div className="flex justify-between">
              <span>Sábado:</span>
              <strong className="text-[#F3F4F6]">{atelierConfig.hoursSaturday}</strong>
            </div>
            <div className="flex justify-between">
              <span>Domingo:</span>
              <strong className="text-[#F3F4F6]">{atelierConfig.hoursSunday}</strong>
            </div>
            <div className="flex justify-between text-[#6B7280] pt-0.5">
              <span>Segunda-feira:</span>
              <span>Fechado</span>
            </div>
          </div>
          <span className="text-[10px] text-[#F59E0B] block pt-0.5">
            Atendimento com horários agendados específicos
          </span>
        </div>

        {/* VIP Club & Guarantees */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F3F4F6] block">
            Clube VIP & Assinatura
          </span>
          <p className="text-xs leading-relaxed">
            Assine nossos planos mensais Bronze, Prata ou Ouro e mantenha seu corte sempre alinhado toda semana.
          </p>
          <div className="flex items-center gap-2 text-[11px] text-[#F59E0B] pt-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Qualidade & Precisão no Corte</span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto pt-6 border-t border-white/[0.05] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#9CA3AF]">
        <span>© 2026 {atelierConfig.name} · {atelierConfig.city}. Todos os direitos reservados.</span>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#FBBF24] transition-colors flex items-center gap-1"
          >
            <Instagram className="w-3 h-3 text-[#F59E0B]" />
            <span>@{instagramHandle}</span>
          </a>
          <span>·</span>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#86efac] transition-colors flex items-center gap-1"
          >
            <MessageCircle className="w-3 h-3 text-[#25D366]" />
            <span>WhatsApp {atelierConfig.phone}</span>
          </a>
          {!isClientLoggedIn && onOpenAdminAuth && (
            <>
              <span>·</span>
              <button
                onClick={onOpenAdminAuth}
                className="hover:text-[#F59E0B] text-[#9CA3AF] transition-colors flex items-center gap-1 cursor-pointer font-medium"
              >
                <Lock className="w-3 h-3 text-[#F59E0B]" />
                <span>Acesso Gestor (ADM)</span>
              </button>
            </>
          )}
        </div>
      </div>
    </footer>
  );
};
