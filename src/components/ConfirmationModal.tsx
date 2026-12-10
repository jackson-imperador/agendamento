import React, { useState, useEffect } from 'react';
import { CheckCircle2, Calendar, MapPin, Share2, Download, Bell, X, ShieldCheck, Clock, Scissors, Crown, MessageCircle, Send, Check, PhoneCall, ExternalLink, Sparkles } from 'lucide-react';
import { Appointment, Barber, AtelierConfig } from '../types';
import { formatCurrencyBRL, formatBarberWhatsAppUrl, formatBarberWhatsAppMessage } from '../utils/formatters';
import { PixPaymentCard } from './PixPaymentCard';
import { PixConfig, DEFAULT_PIX_CONFIG } from '../utils/pix';

interface ConfirmationModalProps {
  appointment: Appointment | null;
  onClose: () => void;
  onViewAppointments: () => void;
  barber?: Barber | null;
  pixConfig?: PixConfig;
  atelierConfig?: AtelierConfig;
  onPixPaymentConfirmed?: (appointmentId: string, type: 'sinal' | 'total', amount: number) => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  appointment,
  onClose,
  onViewAppointments,
  barber,
  pixConfig = DEFAULT_PIX_CONFIG,
  atelierConfig,
  onPixPaymentConfirmed
}) => {
  const [whatsappAlert, setWhatsappAlert] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  useEffect(() => {
    setCopied(false);
    setCopiedMsg(false);
  }, [appointment?.id]);

  if (!appointment) return null;

  const ownerPhone = atelierConfig?.mainWhatsApp || atelierConfig?.phone || '(21) 97425-6339';
  const barberPhone = barber?.phone || ownerPhone;
  const destination = atelierConfig?.whatsappDestination || 'owner';

  // Determine main destination phone
  const primaryPhone = destination === 'barber' ? barberPhone : ownerPhone;

  const primaryWhatsappUrl = formatBarberWhatsAppUrl(primaryPhone, appointment);
  const barberWhatsappUrl = formatBarberWhatsAppUrl(barberPhone, appointment);

  const shopName = atelierConfig?.name || 'Barbearia IMPERADOR';
  const shopLocation = `${atelierConfig?.address || 'Rio de Janeiro'} · ${atelierConfig?.city || 'Rio de Janeiro - RJ'}`;

  const handleShare = () => {
    const text = `Agendamento ${shopName} confirmado! Código: ${appointment.id} em ${appointment.dateFormatted} às ${appointment.time}. Local: ${shopLocation}.`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadCalendar = () => {
    // Generate clean ICS file for calendar integration
    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//${shopName}//Agendamento VIP//PT
BEGIN:VEVENT
SUMMARY:${appointment.serviceName} - ${shopName}
DESCRIPTION:Atendimento com ${appointment.barberName}. Código da reserva: ${appointment.id}
LOCATION:${shopLocation}
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR`;

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `Agendamento_Imperador_${appointment.id}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className="relative w-full max-w-lg max-h-full overflow-y-auto overflow-x-hidden scrollbar-none rounded-2xl bg-[#151719]/95 border border-[#F59E0B]/30 shadow-[0_20px_50px_rgba(0,0,0,0.9)]">
        {/* Amber Luminous Backlight Glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-[radial-gradient(ellipse_at_top_right,rgba(245,158,11,0.18),transparent_70%)] pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 w-9 h-9 rounded-full bg-[#1D2125] border border-white/10 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-5">
          {/* Header Status */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B] mx-auto shadow-[0_0_24px_rgba(245,158,11,0.25)]">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B] block">
              Reserva Confirmada com Sucesso
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#F3F4F6]">
              {shopName}
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Seu horário foi reservado exclusivamente na {shopName} ({atelierConfig?.city || 'Rio de Janeiro - RJ'}).
            </p>
          </div>

          {/* Luxury VIP Pass Card */}
          <div className="relative rounded-xl bg-[#1D2125] border border-[#F59E0B]/30 p-5 space-y-4 shadow-xl">
            {/* Pass Top Ribbon */}
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#F59E0B]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#F3F4F6]">
                  Passe de Atendimento VIP
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-[#FBBF24] bg-[#F59E0B]/10 px-2.5 py-0.5 rounded-sm border border-[#F59E0B]/20">
                {appointment.id}
              </span>
            </div>

            {/* Service & Details */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[#9CA3AF] block text-[10px] uppercase tracking-wider">Serviço Agendado</span>
                  <strong className="text-sm font-bold text-[#F3F4F6]">{appointment.serviceName}</strong>
                  {appointment.specialDateFee && appointment.specialDateFee > 0 && (
                    <span className="block text-[11px] text-[#F59E0B] font-semibold mt-0.5">
                      + {appointment.specialDateFeeLabel || 'Taxa Especial de Data'}:{' '}
                      {formatCurrencyBRL(appointment.specialDateFee)}
                    </span>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <span className="text-base font-extrabold text-[#FBBF24] font-mono tabular-nums block">
                    {formatCurrencyBRL(appointment.price)}
                  </span>
                  {appointment.specialDateFee && appointment.specialDateFee > 0 && (
                    <span className="text-[10px] text-[#9CA3AF] font-mono block">
                      Serviço: {formatCurrencyBRL(appointment.baseServicePrice ?? Math.max(0, appointment.price - appointment.specialDateFee))}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.05]">
                <div>
                  <span className="text-[#9CA3AF] block text-[10px] uppercase tracking-wider">Barbeiro Responsável</span>
                  <strong className="text-[#F3F4F6] flex items-center gap-1 mt-0.5">
                    <Scissors className="w-3 h-3 text-[#F59E0B]" />
                    {appointment.barberName}
                  </strong>
                </div>
                <div>
                  <span className="text-[#9CA3AF] block text-[10px] uppercase tracking-wider">Data & Horário</span>
                  <strong className="text-[#F3F4F6] flex items-center gap-1 mt-0.5 font-mono">
                    <Clock className="w-3 h-3 text-[#F59E0B]" />
                    {appointment.dateFormatted} às {appointment.time}
                  </strong>
                </div>
              </div>

              <div className="pt-2 border-t border-white/[0.05] flex items-center gap-1.5 text-[#9CA3AF]">
                <MapPin className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                <span className="text-[11px]">{shopLocation} · Instagram {atelierConfig?.instagram || '@imperador.corte11'}</span>
              </div>
            </div>

            {/* Dynamic Barcode Simulation */}
            <div className="pt-2 border-t border-white/[0.08] flex flex-col items-center">
              <div className="h-9 w-full flex items-center justify-between px-3 opacity-70">
                {[...Array(38)].map((_, i) => (
                  <div
                    key={i}
                    className="h-full bg-[#E3E2E3]"
                    style={{
                      width: i % 3 === 0 ? '3px' : i % 2 === 0 ? '1.5px' : '1px',
                      opacity: i % 5 === 0 ? 0.9 : 0.6
                    }}
                  />
                ))}
              </div>
              <span className="text-[10px] font-mono text-[#9CA3AF] tracking-widest mt-1">
                {appointment.id} · APRESENTE NO CHECK-IN
              </span>
            </div>
          </div>

          {/* Pix QR Code & Copia e Cola Integration */}
          <PixPaymentCard
            totalAmount={appointment.price}
            appointmentId={appointment.id}
            pixConfig={pixConfig}
            initialPaymentType={appointment.paymentType === 'sinal' ? 'sinal' : 'total'}
            customDepositAmount={
              appointment.specialDateFee && appointment.specialDateFee > 0 && (appointment.baseServicePrice ?? 0) > 0
                ? appointment.specialDateFee
                : undefined
            }
            customDepositLabel={
              appointment.specialDateFee && appointment.specialDateFee > 0
                ? 'Taxa de Reserva (Data Especial)'
                : undefined
            }
            customTotalLabel={
              appointment.specialDateFee && appointment.specialDateFee > 0
                ? (appointment.baseServicePrice ?? 0) > 0
                  ? 'Total (Serviço + Taxa)'
                  : appointment.specialDateFeeLabel || 'Taxa Especial de Reserva'
                : undefined
            }
            hideSinalToggle={Boolean(appointment.coveredByVipPlan && appointment.specialDateFee)}
            alreadyPaid={appointment.pixStatus === 'paid' || appointment.paymentStatus === 'paid'}
            whatsappReceiptUrl={primaryWhatsappUrl}
            onPaymentConfirmed={(type, amount) => {
              if (onPixPaymentConfirmed) {
                onPixPaymentConfirmed(appointment.id, type, amount);
              }
            }}
          />

          {/* Action Strip: Calendar Export & Share */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleDownloadCalendar}
              className="h-10 px-3 rounded-md bg-[#1D2125] hover:bg-[#25292e] text-[#F3F4F6] text-xs font-semibold flex items-center justify-center gap-1.5 border border-white/10 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Salvar na Agenda</span>
            </button>

            <button
              onClick={handleShare}
              className="h-10 px-3 rounded-md bg-[#1D2125] hover:bg-[#25292e] text-[#F3F4F6] text-xs font-semibold flex items-center justify-center gap-1.5 border border-white/10 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>{copied ? 'Copiado!' : 'Compartilhar'}</span>
            </button>
          </div>

          {/* Direct WhatsApp Instant Dispatch Banner */}
          <div className="p-4 rounded-xl bg-gradient-to-b from-[#142318] to-[#0c160f] border-2 border-[#25D366] text-xs space-y-3 shadow-[0_0_25px_rgba(37,211,102,0.15)] animate-in fade-in">
            <div className="flex items-center justify-between border-b border-[#25D366]/20 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-[#25D366]"></span>
                </span>
                <strong className="text-[#86efac] font-black text-xs uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>WhatsApp Conectado aos Agendamentos</span>
                </strong>
              </div>
              <span className="text-[10px] font-mono font-bold text-[#25D366] bg-[#25D366]/10 px-2 py-0.5 rounded border border-[#25D366]/30 flex items-center gap-1">
                <Check className="w-3 h-3 stroke-[3]" />
                <span>Pronto p/ Envio</span>
              </span>
            </div>

            {/* Recipient info pill with registered WhatsApp */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-[#0C0D0E]/80 p-3 rounded-lg border border-[#25D366]/30 gap-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#25D366]/20 text-[#25D366] flex items-center justify-center font-bold shrink-0 border border-[#25D366]/40">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">
                    {destination === 'barber' ? 'WhatsApp do Barbeiro' : 'WhatsApp Principal (Dono / Recepção)'}
                  </span>
                  <strong className="text-sm text-[#F3F4F6] block leading-tight">
                    {destination === 'barber' ? appointment.barberName : shopName}
                  </strong>
                  <span className="text-xs text-[#25D366] font-mono font-bold flex items-center gap-1 mt-0.5">
                    <PhoneCall className="w-3.5 h-3.5" />
                    Destino: {primaryPhone}
                  </span>
                </div>
              </div>
              <div className="text-left sm:text-right pl-13 sm:pl-0">
                <span className="text-[10px] text-[#9CA3AF] block">Status do Disparo</span>
                <span className="text-xs text-[#86efac] font-mono font-bold flex items-center gap-1 sm:justify-end">
                  <span className="w-2 h-2 rounded-full bg-[#25D366] inline-block animate-pulse"></span>
                  Conexão Ativa
                </span>
              </div>
            </div>

            {/* WhatsApp Message Preview Bubble */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#A7F3D0]/70">
                <span className="flex items-center gap-1 font-semibold text-[#86efac]">
                  <MessageCircle className="w-3.5 h-3.5" />
                  Mensagem Formatada Pronta:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(formatBarberWhatsAppMessage(appointment));
                    setCopiedMsg(true);
                    setTimeout(() => setCopiedMsg(false), 2500);
                  }}
                  className="text-[10px] text-[#A7F3D0] hover:text-white underline decoration-white/20"
                >
                  {copiedMsg ? 'Mensagem copiada!' : 'Copiar texto'}
                </button>
              </div>

              <div className="p-3 rounded-lg bg-[#054640]/50 border border-[#25D366]/20 text-[11px] text-[#E3E2E3] font-mono space-y-1 leading-relaxed">
                <p className="font-bold text-[#86efac]">🚨 NOVO AGENDAMENTO CONFIRMADO</p>
                <p>💈 Barbeiro: <strong className="text-white">{appointment.barberName}</strong></p>
                <p>👤 Cliente: <strong className="text-white">{appointment.clientName}</strong> ({appointment.clientPhone})</p>
                <p>✂️ Serviço: <strong className="text-[#FBBF24]">{appointment.serviceName}</strong></p>
                {appointment.specialDateFee && appointment.specialDateFee > 0 && (
                  <p>✨ Taxa Especial da Data: <strong className="text-[#FBBF24]">+ {formatCurrencyBRL(appointment.specialDateFee)}</strong></p>
                )}
                <p>📅 Data: {appointment.dateFormatted} às {appointment.time}</p>
                <p>💰 Valor Total: {formatCurrencyBRL(appointment.price)}</p>
                <p className="text-[10px] text-[#A7F3D0]/60 pt-1 border-t border-white/10">
                  🔖 Código: #{appointment.id}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#A7F3D0]/80 leading-relaxed">
              O agendamento já está confirmado no sistema. Ao tocar no botão abaixo, o WhatsApp abrirá diretamente com a mensagem acima preenchida para o número <strong>{primaryPhone}</strong>:
            </p>

            {/* Direct WhatsApp Action Button */}
            <div className="flex flex-col gap-2">
              <a
                href={primaryWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-12 rounded-xl bg-[#25D366] hover:bg-[#20ba59] active:scale-[0.98] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_4px_25px_rgba(37,211,102,0.45)] transition-all"
              >
                <MessageCircle className="w-4 h-4 fill-current" />
                <span>Abrir WhatsApp Agora ({primaryPhone})</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </a>

              {/* Secondary button if owner and barber numbers are different */}
              {destination === 'owner' && barber?.phone && barber.phone !== ownerPhone && (
                <a
                  href={barberWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-9 rounded-lg bg-[#0C0D0E] hover:bg-[#181a1c] text-[#A7F3D0] border border-[#25D366]/40 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Scissors className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>Notificar também no WhatsApp de {appointment.barberName.split(' ')[0]} ({barber.phone})</span>
                </a>
              )}
            </div>
          </div>

          {/* WhatsApp Reminder Toggle */}
          <div className="flex items-center justify-between bg-[#121314] px-3.5 py-2.5 rounded-md border border-white/[0.05] text-xs">
            <div className="flex items-center gap-2 text-[#9CA3AF]">
              <Bell className="w-4 h-4 text-[#F59E0B]" />
              <span>Lembrete no WhatsApp 2h antes</span>
            </div>
            <button
              type="button"
              onClick={() => setWhatsappAlert(!whatsappAlert)}
              className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                whatsappAlert ? 'bg-[#F59E0B]' : 'bg-[#292A2B]'
              }`}
            >
              <div className={`w-4 h-4 rounded-full bg-[#0C0D0E] transition-transform ${
                whatsappAlert ? 'translate-x-4' : 'translate-x-0'
              }`} />
            </button>
          </div>

          {/* Primary View Action */}
          <div className="pt-2 flex flex-col gap-2">
            <button
              onClick={onViewAppointments}
              className="w-full h-11 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider transition-all shadow-[0_4px_16px_rgba(245,158,11,0.2)]"
            >
              Ver Meus Agendamentos
            </button>
            <button
              onClick={onClose}
              className="text-xs text-[#9CA3AF] hover:text-[#F3F4F6] py-1 text-center"
            >
              Fechar e Voltar ao Início
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
