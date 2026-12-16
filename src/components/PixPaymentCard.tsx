import React, { useState, useEffect } from 'react';
import { Copy, Check, ShieldCheck, Clock, MessageCircle } from 'lucide-react';
import { formatCurrencyBRL } from '../utils/formatters';
import { generatePixPayload, DEFAULT_PIX_CONFIG, PixConfig } from '../utils/pix';

interface PixPaymentCardProps {
  totalAmount: number;
  appointmentId: string;
  pixConfig?: PixConfig;
  initialPaymentType?: 'sinal' | 'total';
  alreadyPaid?: boolean;
  isConfirmed?: boolean;
  whatsappReceiptUrl?: string;
  onPaymentConfirmed?: (type: 'sinal' | 'total', amount: number) => void;
  onPaymentTypeChange?: (type: 'sinal' | 'total', amount: number) => void;
  compact?: boolean;
  customDepositAmount?: number;
  customDepositLabel?: string;
  customTotalLabel?: string;
  hideSinalToggle?: boolean;
  depositNotice?: string;
  confirmedText?: string;
}

export const PixPaymentCard: React.FC<PixPaymentCardProps> = ({
  totalAmount,
  appointmentId,
  pixConfig = DEFAULT_PIX_CONFIG,
  initialPaymentType,
  alreadyPaid = false,
  isConfirmed = false,
  whatsappReceiptUrl,
  onPaymentConfirmed,
  onPaymentTypeChange,
  customDepositAmount,
  customDepositLabel,
  customTotalLabel,
  hideSinalToggle = false,
  depositNotice,
  confirmedText = 'Comprovante enviado no WhatsApp.'
}) => {
  const depositPercent = pixConfig.depositPercentage || 50;
  const hasCustomDeposit = typeof customDepositAmount === 'number' && customDepositAmount > 0;
  const depositAmount = hasCustomDeposit
    ? Math.min(customDepositAmount, totalAmount)
    : pixConfig.fixedDepositAmount || totalAmount * (depositPercent / 100);
  const showSinalToggle = !hideSinalToggle && depositAmount < totalAmount;

  const [paymentType, setPaymentType] = useState<'sinal' | 'total'>(
    !showSinalToggle ? 'total' : initialPaymentType || (depositPercent >= 100 && !hasCustomDeposit ? 'total' : 'sinal')
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [pixPayload, setPixPayload] = useState<string>('');
  const [pixReported, setPixReported] = useState(false);

  useEffect(() => {
    if (!showSinalToggle) {
      setPaymentType('total');
      return;
    }
    if (initialPaymentType) {
      setPaymentType(initialPaymentType);
    }
  }, [initialPaymentType, showSinalToggle]);

  const currentAmount = showSinalToggle && paymentType === 'sinal' ? depositAmount : totalAmount;

  useEffect(() => {
    if (pixConfig.customPayload && pixConfig.customPayload.trim().length > 10) {
      setPixPayload(pixConfig.customPayload.trim());
    } else {
      const payload = generatePixPayload({
        key: pixConfig.key,
        keyType: pixConfig.keyType,
        merchantName: pixConfig.merchantName,
        merchantCity: pixConfig.merchantCity,
        amount: currentAmount,
        txId: appointmentId.replace(/[^A-Za-z0-9]/g, '') || 'IMP'
      });
      setPixPayload(payload);
    }
  }, [currentAmount, pixConfig, appointmentId]);

  const handleCopyCode = () => {
    if (!pixPayload) return;
    navigator.clipboard.writeText(pixPayload);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleCopyKey = () => {
    if (!pixConfig.key) return;
    navigator.clipboard.writeText(pixConfig.key);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2500);
  };

  const handleReportPixSent = () => {
    setPixReported(true);
    onPaymentConfirmed?.(paymentType, currentAmount);
  };

  const keyTypeLabel =
    pixConfig.keyType === 'phone'
      ? 'Celular'
      : pixConfig.keyType === 'cpf'
      ? 'CPF'
      : pixConfig.keyType === 'cnpj'
      ? 'CNPJ'
      : pixConfig.keyType === 'email'
      ? 'E-mail'
      : 'Aleatória';

  return (
    <div className="rounded-xl bg-[#121417] border border-[#F59E0B]/35 p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#F59E0B]">
          Pagamento via Pix
        </span>
        <span className="text-[11px] text-[#9CA3AF]">
          Copie a chave ou o código abaixo
        </span>
      </div>

      {/* Toggle: Taxa / Sinal vs Valor Total */}
      {showSinalToggle && (
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0C0D0E] rounded-lg border border-white/[0.08] text-xs">
          <button
            type="button"
            onClick={() => {
              setPaymentType('sinal');
              setPixReported(false);
              onPaymentTypeChange?.('sinal', depositAmount);
            }}
            className={`min-h-[44px] px-2.5 py-1.5 rounded-md flex flex-col items-center justify-center transition-all ${
              paymentType === 'sinal'
                ? 'bg-[#F59E0B] text-[#0C0D0E] font-black'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6] font-semibold'
            }`}
          >
            <span className="text-[11px] leading-tight truncate max-w-full">
              {customDepositLabel || `Sinal (${depositPercent}%)`}
            </span>
            <span className="font-mono tabular-nums text-xs font-black">
              {formatCurrencyBRL(depositAmount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPaymentType('total');
              setPixReported(false);
              onPaymentTypeChange?.('total', totalAmount);
            }}
            className={`min-h-[44px] px-2.5 py-1.5 rounded-md flex flex-col items-center justify-center transition-all ${
              paymentType === 'total'
                ? 'bg-[#F59E0B] text-[#0C0D0E] font-black'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6] font-semibold'
            }`}
          >
            <span className="text-[11px] leading-tight truncate max-w-full">
              {customTotalLabel || 'Valor Total'}
            </span>
            <span className="font-mono tabular-nums text-xs font-black">
              {formatCurrencyBRL(totalAmount)}
            </span>
          </button>
        </div>
      )}

      {/* Beneficiary & Exact Amount */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-white/[0.06]">
        <div className="min-w-0">
          <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF] block">
            Destinatário
          </span>
          <strong className="text-sm font-bold text-[#F3F4F6] block truncate">
            {pixConfig.merchantName}
          </strong>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF] block">
            {showSinalToggle && paymentType === 'sinal'
              ? customDepositLabel || `Sinal (${depositPercent}%)`
              : customTotalLabel || 'Valor a Pagar'}
          </span>
          <strong className="text-xl font-black text-[#FBBF24] font-mono tabular-nums">
            {formatCurrencyBRL(currentAmount)}
          </strong>
        </div>
      </div>

      {depositNotice && ((showSinalToggle && paymentType === 'sinal') || hideSinalToggle) && (
        <p className="text-[11px] text-[#FDE68A] leading-snug">
          {depositNotice}
        </p>
      )}

      {/* 1. Raw Pix Key */}
      <div className="space-y-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block">
          Chave Pix ({keyTypeLabel})
        </span>
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0 h-11 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg flex items-center">
            <span className="font-mono font-bold text-sm text-[#FBBF24] truncate select-all">
              {pixConfig.key}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyKey}
            className="h-11 px-4 bg-[#1D2125] hover:bg-[#272c32] border border-[#F59E0B]/40 text-[#FBBF24] font-bold text-xs rounded-lg flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
          >
            {copiedKey ? <Check className="w-3.5 h-3.5 text-[#25D366]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey ? 'Copiada!' : 'Copiar Chave'}</span>
          </button>
        </div>
      </div>

      {/* 2. Pix Copia e Cola Code */}
      {pixPayload && (
        <div className="space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block">
            Código Pix (Copia e Cola)
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={pixPayload}
              onClick={handleCopyCode}
              className="flex-1 min-w-0 h-11 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:outline-none focus:border-[#F59E0B] truncate cursor-pointer select-all"
            />
            <button
              type="button"
              onClick={handleCopyCode}
              className="h-11 px-4 bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs rounded-lg flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Copiado!' : 'Copiar Código'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Action */}
      {alreadyPaid ? (
        <div className="pt-1 flex items-center gap-2 text-xs text-[#86efac] font-semibold">
          <ShieldCheck className="w-4 h-4 text-[#25D366] shrink-0" />
          <span>Pagamento confirmado pela barbearia.</span>
        </div>
      ) : pixReported || isConfirmed ? (
        <div className="pt-1 space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#86efac] font-semibold">
            <Check className="w-4 h-4 text-[#25D366] shrink-0" />
            <span>{confirmedText}</span>
          </div>
          {whatsappReceiptUrl && (
            <a
              href={whatsappReceiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 px-3 rounded-lg bg-[#142318] hover:bg-[#1b3021] border border-[#25D366]/45 text-[#86efac] font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Reabrir WhatsApp para Enviar Comprovante</span>
            </a>
          )}
        </div>
      ) : whatsappReceiptUrl ? (
        <div className="pt-1 space-y-1.5">
          <p className="text-[11px] text-[#FDE68A] leading-snug">
            Após pagar no seu banco, clique abaixo para abrir o WhatsApp, enviar o comprovante e liberar a finalização:
          </p>
          <a
            href={whatsappReceiptUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleReportPixSent}
            className="w-full h-11 px-4 rounded-lg bg-[#25D366] hover:bg-[#20ba59] active:scale-[0.99] text-[#052e16] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
          >
            <MessageCircle className="w-4 h-4 fill-current shrink-0" />
            <span>Enviar Comprovante no WhatsApp</span>
          </a>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleReportPixSent}
          className="w-full h-11 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] active:scale-[0.99] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
        >
          <Clock className="w-4 h-4" />
          <span>Informar Pix Realizado</span>
        </button>
      )}
    </div>
  );
};
