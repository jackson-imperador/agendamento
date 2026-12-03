import React, { useState } from 'react';
import { TrendingUp, DollarSign, Calendar, Clock, Scissors, Users, Award, CheckCircle2, MessageCircle, Bell, RotateCcw, AlertTriangle, ArrowUpRight, BarChart3, ShieldCheck } from 'lucide-react';
import { formatCurrencyBRL } from '../utils/formatters';

interface MetricsScreenProps {
  onOpenBookingQueue?: () => void;
}

export const MetricsScreen: React.FC<MetricsScreenProps> = () => {
  const [period, setPeriod] = useState<'diario' | 'semanal' | 'mensal'>('diario');
  const [extraShiftOpen, setExtraShiftOpen] = useState(false);
  const [breakShiftBlocked, setBreakShiftBlocked] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const showAction = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3000);
  };

  // Metrics Data by Period
  const metricsData = {
    diario: {
      label: 'Hoje, ' + new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }),
      revenue: 1480.0,
      metaPercent: 88,
      ticketMedio: 82.2,
      growth: '+14.8%',
      cutsCount: 18,
      cutsMetaProgress: '82% do dia',
      newClients: 5,
      activeVips: 42,
      barberBreakdown: [
        { name: 'NEM BARBEIRO', alias: 'Barbeiro 01', revenue: 1480.0, cuts: 18 }
      ]
    },
    semanal: {
      label: 'Esta Semana (Ter - Dom)',
      revenue: 8940.0,
      metaPercent: 94,
      ticketMedio: 86.0,
      growth: '+19.2%',
      cutsCount: 104,
      cutsMetaProgress: '94% da semana',
      newClients: 28,
      activeVips: 48,
      barberBreakdown: [
        { name: 'NEM BARBEIRO', alias: 'Barbeiro 01', revenue: 8940.0, cuts: 104 }
      ]
    },
    mensal: {
      label: 'Este Mês (' + new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) + ')',
      revenue: 38650.0,
      metaPercent: 96,
      ticketMedio: 89.5,
      growth: '+22.5%',
      cutsCount: 432,
      cutsMetaProgress: '96% da meta',
      newClients: 114,
      activeVips: 52,
      barberBreakdown: [
        { name: 'NEM BARBEIRO', alias: 'Barbeiro 01', revenue: 38650.0, cuts: 432 }
      ]
    }
  };

  const current = metricsData[period];

  const getWhatsAppLink = (client: string) => {
    const text = encodeURIComponent(`Olá ${client}! Confirmamos seu atendimento na Barbearia IMPERADOR (Rio de Janeiro). Estamos prontos para recebê-lo!`);
    return `https://api.whatsapp.com/send?text=${text}`;
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6 pb-16">
      {/* Toast Notice */}
      {actionNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-[#F59E0B] text-[#0C0D0E] font-bold text-xs rounded-full shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Header Context & Live Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B] shadow-[0_0_8px_#f59e0b] animate-pulse" />
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B]">
              Painel de Desempenho & Faturamento
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#F3F4F6] tracking-tight mt-0.5">
            Métricas Financeiras do Atelier
          </h1>
        </div>

        <span className="text-xs text-[#9CA3AF] font-mono flex items-center gap-1.5 self-start sm:self-auto bg-[#151719] px-3 py-1.5 rounded-md border border-white/[0.08]">
          <Clock className="w-3.5 h-3.5 text-[#F59E0B]" />
          Sincronizado em tempo real
        </span>
      </div>

      {/* Interactive Period Switcher Bar */}
      <div className="bg-[#151719] p-1.5 rounded-xl border border-white/[0.07] shadow-md">
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          <button
            onClick={() => setPeriod('diario')}
            className={`py-2 sm:py-2.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              period === 'diario'
                ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-[0_2px_12px_rgba(245,158,11,0.3)]'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1D2125]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate"><span className="hidden sm:inline">Faturamento </span>Diário</span>
          </button>

          <button
            onClick={() => setPeriod('semanal')}
            className={`py-2 sm:py-2.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              period === 'semanal'
                ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-[0_2px_12px_rgba(245,158,11,0.3)]'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1D2125]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate"><span className="hidden sm:inline">Faturamento </span>Semanal</span>
          </button>

          <button
            onClick={() => setPeriod('mensal')}
            className={`py-2 sm:py-2.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              period === 'mensal'
                ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-[0_2px_12px_rgba(245,158,11,0.3)]'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1D2125]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="truncate"><span className="hidden sm:inline">Faturamento </span>Mensal</span>
          </button>
        </div>
      </div>

      {/* Main Highlight Metric: Total Revenue Hero Card */}
      <div className="relative overflow-hidden rounded-2xl bg-[#151719] border border-[#F59E0B]/30 p-6 md:p-8 shadow-2xl">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#F59E0B]/12 blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#9CA3AF]">
            Faturamento Líquido ({current.label})
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1D2125] text-[#FBBF24] text-xs font-mono font-bold border border-[#F59E0B]/20">
            <ArrowUpRight className="w-3.5 h-3.5 text-[#F59E0B]" />
            {current.growth} vs período ant.
          </span>
        </div>

        <div className="flex items-baseline gap-2 mb-4">
          <h2 className="text-3xl md:text-5xl font-black text-[#F3F4F6] font-mono tracking-tight tabular-nums">
            {formatCurrencyBRL(current.revenue)}
          </h2>
        </div>

        {/* Micro Submetrics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 bg-[#1D2125] rounded-xl p-4 border border-white/[0.05]">
          <div>
            <span className="text-xs text-[#9CA3AF] block">Média por Atendimento (Ticket Médio)</span>
            <span className="text-base font-bold text-[#F3F4F6] font-mono mt-0.5 block">
              {formatCurrencyBRL(current.ticketMedio)}
            </span>
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="text-[#9CA3AF]">Meta Atingida</span>
              <span className="text-[#F59E0B] font-bold font-mono">{current.metaPercent}%</span>
            </div>
            <div className="w-full bg-[#121314] h-2 rounded-full mt-2 overflow-hidden border border-white/10">
              <div
                className="bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] h-full rounded-full transition-all duration-500"
                style={{ width: `${current.metaPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Micro KPI Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* KPI 1: Cortes Realizados */}
        <div className="bg-[#151719] border border-white/[0.07] p-5 rounded-xl flex flex-col justify-between shadow-lg relative overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-[#1D2125] flex items-center justify-center text-[#F59E0B] mb-3 border border-white/10">
            <Scissors className="w-5 h-5" />
          </div>
          <div>
            <span className="text-3xl font-extrabold text-[#F3F4F6] font-mono tabular-nums">
              {current.cutsCount}
            </span>
            <span className="text-xs text-[#9CA3AF] block font-medium mt-0.5">
              Cortes & Serviços Realizados
            </span>
          </div>
          <div className="mt-3 pt-2 border-t border-white/[0.05] text-[#F59E0B] text-xs font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{current.cutsMetaProgress}</span>
          </div>
        </div>

        {/* KPI 2: Novos Clientes */}
        <div className="bg-[#151719] border border-white/[0.07] p-5 rounded-xl flex flex-col justify-between shadow-lg relative overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-[#1D2125] flex items-center justify-center text-[#ffb77d] mb-3 border border-white/10">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-3xl font-extrabold text-[#F3F4F6] font-mono tabular-nums">
              +{current.newClients}
            </span>
            <span className="text-xs text-[#9CA3AF] block font-medium mt-0.5">
              Novos Clientes Cadastrados
            </span>
          </div>
          <div className="mt-3 pt-2 border-t border-white/[0.05] text-[#ffb77d] text-xs font-semibold flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>1º Atendimento no Atelier</span>
          </div>
        </div>

        {/* KPI 3: VIPs Ativos */}
        <div className="bg-[#151719] border border-white/[0.07] p-5 rounded-xl flex flex-col justify-between shadow-lg relative overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-[#1D2125] flex items-center justify-center text-[#F59E0B] mb-3 border border-white/10">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <span className="text-3xl font-extrabold text-[#F3F4F6] font-mono tabular-nums">
              {current.activeVips}
            </span>
            <span className="text-xs text-[#9CA3AF] block font-medium mt-0.5">
              Membros Clube Black Ativos
            </span>
          </div>
          <div className="mt-3 pt-2 border-t border-white/[0.05] text-[#F59E0B] text-xs font-semibold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Assinaturas Recorrentes</span>
          </div>
        </div>
      </div>

      {/* Fluxo & Horários de Pico (Combined Histogram & Trendline) */}
      <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#F3F4F6]">
              Fluxo de Clientes & Horários de Pico
            </h3>
            <span className="text-xs text-[#9CA3AF]">
              Densidade de agendamentos por faixa de horário do dia
            </span>
          </div>
          <span className="px-2.5 py-1 rounded bg-[#1D2125] text-xs font-mono font-bold text-[#F59E0B] border border-[#F59E0B]/20">
            Pico Máximo: 17h - 19h
          </span>
        </div>

        {/* SVG Histogram & Curve matching stitch code */}
        <div className="w-full h-40 relative flex items-end pt-4 pb-2">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 320 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="barGradientMetrics" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.15" />
              </linearGradient>
            </defs>

            {/* Gridlines */}
            <line x1="0" y1="20" x2="320" y2="20" stroke="#343536" strokeDasharray="2,3" strokeWidth="0.75" />
            <line x1="0" y1="55" x2="320" y2="55" stroke="#343536" strokeDasharray="2,3" strokeWidth="0.75" />
            <line x1="0" y1="90" x2="320" y2="90" stroke="#343536" strokeWidth="0.75" />

            {/* Bars: 09h to 20h */}
            <rect x="10" y="65" width="18" height="25" rx="3" fill="#292A2B" />
            <rect x="55" y="45" width="18" height="45" rx="3" fill="#292A2B" />
            <rect x="100" y="35" width="18" height="55" rx="3" fill="url(#barGradientMetrics)" />
            <rect x="145" y="50" width="18" height="40" rx="3" fill="#292A2B" />
            <rect x="190" y="12" width="18" height="78" rx="3" fill="url(#barGradientMetrics)" />
            <rect x="235" y="8" width="18" height="82" rx="3" fill="url(#barGradientMetrics)" />
            <rect x="280" y="40" width="18" height="50" rx="3" fill="#292A2B" />

            {/* Spline curve */}
            <path
              d="M 19 62 Q 64 42, 109 30 T 154 45 T 199 10 T 244 6 T 289 36"
              fill="none"
              stroke="#FFC174"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="199" cy="10" r="3.5" fill="#F59E0B" stroke="#121314" strokeWidth="1.5" />
            <circle cx="244" cy="6" r="4.5" fill="#FFC174" stroke="#121314" strokeWidth="2" />
          </svg>
        </div>

        <div className="grid grid-cols-7 text-center text-[11px] text-[#9CA3AF] font-mono pt-1 border-t border-white/[0.05]">
          <span>09h</span>
          <span>11h</span>
          <span className="text-[#FBBF24] font-bold">13h</span>
          <span>15h</span>
          <span className="text-[#F59E0B] font-bold">17h</span>
          <span className="text-[#F59E0B] font-bold">18h</span>
          <span>20h</span>
        </div>
      </div>

      {/* Faturamento por Barbeiro */}
      <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-6 shadow-xl space-y-4">
        <h3 className="text-base font-bold text-[#F3F4F6] flex items-center justify-between">
          <span>Desempenho por Barbeiro</span>
          <span className="text-xs text-[#9CA3AF] font-normal">{current.label}</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {current.barberBreakdown.map((b, idx) => (
            <div
              key={idx}
              className="p-4 rounded-lg bg-[#1D2125] border border-white/[0.06] flex items-center justify-between"
            >
              <div>
                <span className="text-xs font-bold text-[#F3F4F6] block">{b.name}</span>
                <span className="text-[11px] text-[#F59E0B]">{b.alias}</span>
                <span className="text-[10px] text-[#9CA3AF] block mt-0.5">{b.cuts} atendimentos</span>
              </div>
              <div className="text-right">
                <span className="text-base font-black text-[#FBBF24] font-mono tabular-nums">
                  {formatCurrencyBRL(b.revenue)}
                </span>
                <span className="text-[10px] text-[#9CA3AF] block">
                  {Math.round((b.revenue / current.revenue) * 100)}% do total
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Shift / Schedule Controls (Controle de Expediente do Proprietário) */}
      <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-5 shadow-xl space-y-4">
        <h3 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
          <span>Controle de Expediente & Encaixes Rápidos</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#1D2125] border border-white/[0.05]">
            <div>
              <span className="text-xs font-bold text-[#F3F4F6] block">Liberar Horário Extra VIP</span>
              <span className="text-[11px] text-[#9CA3AF]">Abrir encaixe noturno às 20:30</span>
            </div>
            <button
              onClick={() => {
                const next = !extraShiftOpen;
                setExtraShiftOpen(next);
                showAction(next ? 'Horário extra das 20:30 liberado na agenda!' : 'Horário extra desativado.');
              }}
              className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                extraShiftOpen ? 'bg-[#F59E0B]' : 'bg-[#292A2B]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-[#0C0D0E] transition-transform ${
                  extraShiftOpen ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#1D2125] border border-white/[0.05]">
            <div>
              <span className="text-xs font-bold text-[#F3F4F6] block">Bloquear Pausa / Café</span>
              <span className="text-[11px] text-[#9CA3AF]">Travar intervalo de 30 min</span>
            </div>
            <button
              onClick={() => {
                const next = !breakShiftBlocked;
                setBreakShiftBlocked(next);
                showAction(next ? 'Intervalo de café bloqueado na grade.' : 'Intervalo liberado.');
              }}
              className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                breakShiftBlocked ? 'bg-[#d97706]' : 'bg-[#292A2B]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-[#0C0D0E] transition-transform ${
                  breakShiftBlocked ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Próximos Clientes Agendados da Fila */}
      <div className="bg-[#151719] border border-white/[0.07] rounded-xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-[#F3F4F6]">
              Próximos Clientes da Fila Hoje
            </h3>
            <span className="w-5 h-5 rounded-full bg-[#F59E0B] text-[#0C0D0E] text-[11px] font-bold flex items-center justify-center">
              3
            </span>
          </div>
          <span className="text-xs text-[#9CA3AF]">Agenda em tempo real</span>
        </div>

        <div className="space-y-3">
          {[
            {
              name: 'Rodrigo Silveira',
              tier: 'VIP OURO',
              service: 'Barba Terapia Imperial + Corte Clássico',
              time: '16:45',
              countdown: 'Em 20 min',
              barber: 'NEM BARBEIRO'
            },
            {
              name: 'Carlos Eduardo Mendes',
              tier: 'CLIENTE REGULAR',
              service: 'Corte Assinatura Imperial',
              time: '17:30',
              countdown: 'Em 1h 05min',
              barber: 'NEM BARBEIRO'
            },
            {
              name: 'Marcos Vinicius Antunes',
              tier: 'VIP OURO',
              service: 'Combo Imperial VIP Completo',
              time: '18:00',
              countdown: 'Em 1h 50min',
              barber: 'NEM BARBEIRO'
            }
          ].map((client, idx) => (
            <div
              key={idx}
              className="p-3.5 sm:p-4 rounded-xl bg-[#1D2125] border border-white/[0.06] flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#F3F4F6]">{client.name}</span>
                  <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-sm bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30">
                    {client.tier}
                  </span>
                </div>
                <p className="text-xs text-[#9CA3AF]">
                  {client.service} · Barbeiro: <strong className="text-[#E3E2E3]">{client.barber}</strong>
                </p>
              </div>

              <div className="flex items-center justify-between md:justify-end gap-3 pt-2 md:pt-0 border-t md:border-t-0 border-white/[0.05]">
                <div className="text-left md:text-right md:pr-2">
                  <span className="text-sm font-bold text-[#F59E0B] font-mono block">{client.time}</span>
                  <span className="text-[10px] text-[#ffbea0] block">{client.countdown}</span>
                </div>

                <a
                  href={getWhatsAppLink(client.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 md:h-8 px-3.5 rounded-xl md:rounded-lg bg-[#151719] hover:bg-[#25282c] border border-white/10 text-xs font-semibold text-[#F3F4F6] flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
