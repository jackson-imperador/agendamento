import React from 'react';
import { Crown, CheckCircle2, AlertTriangle, ShieldCheck, Info } from 'lucide-react';
import { VipAppointmentValidation } from '../utils/vipValidation';

interface VipValidationBadgeProps {
  validation: VipAppointmentValidation;
  compact?: boolean;
}

export const VipValidationBadge: React.FC<VipValidationBadgeProps> = ({
  validation,
  compact = false
}) => {
  if (!validation.hasActivePlan) {
    if (compact) {
      return (
        <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
          <Info className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
          <span>Avulso · Sem plano mensal VIP ativo</span>
        </div>
      );
    }

    return (
      <div className="rounded-lg border border-white/[0.06] bg-[#0C0D0E]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[#9CA3AF]">
          <Info className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
          <span className="font-semibold">Cliente Avulso (Sem Plano VIP)</span>
        </div>
        <span className="text-[11px] text-[#9CA3AF]">Cobrar valor normal do atendimento</span>
      </div>
    );
  }

  const tierTheme = {
    gold: {
      border: 'border-[#F59E0B]/55',
      bg: 'bg-[#1F180D]',
      tierText: 'text-[#FBBF24]',
      iconBg: 'bg-[#F59E0B]/20 border-[#F59E0B]/40 text-[#FBBF24]'
    },
    silver: {
      border: 'border-[#CBD5E1]/45',
      bg: 'bg-[#191D24]',
      tierText: 'text-[#E2E8F0]',
      iconBg: 'bg-[#E2E8F0]/15 border-[#E2E8F0]/35 text-[#F1F5F9]'
    },
    bronze: {
      border: 'border-[#D97706]/50',
      bg: 'bg-[#1D140E]',
      tierText: 'text-[#FDBA74]',
      iconBg: 'bg-[#D97706]/20 border-[#D97706]/40 text-[#FDBA74]'
    },
    none: {
      border: 'border-white/10',
      bg: 'bg-[#121314]',
      tierText: 'text-[#9CA3AF]',
      iconBg: 'bg-white/5 border-white/10 text-[#9CA3AF]'
    }
  }[validation.tierColor];

  const isIncluded = validation.coverageStatus === 'included';
  const isQuotaExceeded = validation.coverageStatus === 'quota_exceeded';

  const CoverageIcon = isIncluded
    ? CheckCircle2
    : isQuotaExceeded
    ? AlertTriangle
    : ShieldCheck;

  const statusTextColor = isIncluded
    ? 'text-[#86efac]'
    : isQuotaExceeded
    ? 'text-[#FBBF24]'
    : 'text-[#FDE68A]';

  if (compact) {
    return (
      <div className={`rounded-lg border ${tierTheme.border} ${tierTheme.bg} px-2.5 py-2 flex flex-col gap-0.5 text-[11px]`}>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className={`font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${tierTheme.tierText}`}>
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span>{validation.planName} Ativo</span>
          </span>
          <span className={`font-bold flex items-center gap-1 ${statusTextColor}`}>
            <CoverageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isIncluded
                ? 'Incluso no Pacote'
                : isQuotaExceeded
                ? 'Cota Semanal Usada'
                : 'Cobertura Parcial / Desconto'}
            </span>
          </span>
        </div>
        <span className="text-[10px] text-[#D1D5DB]">{validation.barberInstruction}</span>
      </div>
    );
  }

  return (
    <div className={`rounded-xl border ${tierTheme.border} ${tierTheme.bg} p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs shadow-sm`}>
      <div className="flex items-start sm:items-center gap-2.5">
        <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${tierTheme.iconBg}`}>
          <Crown className="w-4 h-4" />
        </div>
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`font-black uppercase tracking-wider text-[11px] ${tierTheme.tierText}`}>
              {validation.statusTitle}
            </span>
            {validation.weeklyUsageLabel && (
              <>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-[11px] font-mono text-[#D1D5DB]">
                  {validation.weeklyUsageLabel}
                </span>
              </>
            )}
          </div>
          <p className={`text-[11px] font-medium flex items-center gap-1.5 ${statusTextColor}`}>
            <CoverageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{validation.barberInstruction}</span>
          </p>
        </div>
      </div>

      <div className="sm:text-right shrink-0 pl-10 sm:pl-0">
        <span className={`text-[10px] font-black uppercase tracking-wider ${statusTextColor}`}>
          {isIncluded
            ? 'R$ 0,00 no Balcão'
            : isQuotaExceeded
            ? 'Cobrar Avulso'
            : validation.discountPercent
            ? `Aplicar ${validation.discountPercent}% OFF`
            : 'Validar Extras'}
        </span>
      </div>
    </div>
  );
};
