import React, { useState, useEffect } from 'react';
import { QrCode, Copy, Check, ShieldCheck, Clock, Sparkles, AlertCircle, CheckCircle2, MessageCircle } from 'lucide-react';
import { formatCurrencyBRL } from '../utils/formatters';
import { generatePixPayload, generatePixQrCodeDataUrl, DEFAULT_PIX_CONFIG, PixConfig } from '../utils/pix';

interface PixPaymentCardProps {
  totalAmount: number;
  appointmentId: string;
  pixConfig?: PixConfig;
  initialPaymentType?: 'sinal' | 'total';
  alreadyPaid?: boolean;
  whatsappReceiptUrl?: string;
  onPaymentConfirmed?: (type: 'sinal' | 'total', amount: number) => void;
  onPaymentTypeChange?: (type: 'sinal' | 'total', amount: number) => void;
  compact?: boolean;
  customDepositAmount?: number;
  customDepositLabel?: string;
  customTotalLabel?: string;
  hideSinalToggle?: boolean;
  depositNotice?: string;
}

export const PixPaymentCard: React.FC<PixPaymentCardProps> = ({
  totalAmount,
  appointmentId,
  pixConfig = DEFAULT_PIX_CONFIG,
  initialPaymentType,
  alreadyPaid = false,
  whatsappReceiptUrl,
  onPaymentConfirmed,
  onPaymentTypeChange,
  customDepositAmount,
  customDepositLabel,
  customTotalLabel,
  hideSinalToggle = false,
  depositNotice
}) => {
  const depositPercent = pixConfig.depositPercentage || 50;
  const hasCustomDeposit = typeof customDepositAmount === 'number' && customDepositAmount > 0;
  const depositAmount = hasCustomDeposit
    ? Math.min(customDepositAmount, totalAmount)
    : pixConfig.fixedDepositAmount || (totalAmount * (depositPercent / 100));
  const showSinalToggle = !hideSinalToggle && depositAmount < totalAmount;

  const [paymentType, setPaymentType] = useState<'sinal' | 'total'>(
    !showSinalToggle ? 'total' : initialPaymentType || (depositPercent >= 100 && !hasCustomDeposit ? 'total' : 'sinal')
  );
  const [copied, setCopied] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [pixPayload, setPixPayload] = useState<string>('');
  const [pixReported, setPixReported] = useState(false);
  const [timeLeft, setTimeLeft] = useState(900); // 15 minutes timer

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

  const isCustomImageActive = (pixConfig.useCustomImage || !qrCodeDataUrl) && !!pixConfig.customQrImageUrl;
  const [copiedKey, setCopiedKey] = useState(false);

  // Generate payload & QR Code whenever amount, key or type changes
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

    if (!pixConfig.useCustomImage || !pixConfig.customQrImageUrl) {
      const payloadForQr = (pixConfig.customPayload && pixConfig.customPayload.trim().length > 10)
        ? pixConfig.customPayload.trim()
        : generatePixPayload({
            key: pixConfig.key,
            keyType: pixConfig.keyType,
            merchantName: pixConfig.merchantName,
            merchantCity: pixConfig.merchantCity,
            amount: currentAmount,
            txId: appointmentId.replace(/[^A-Za-z0-9]/g, '') || 'IMP'
          });

      generatePixQrCodeDataUrl(payloadForQr).then((url) => {
        setQrCodeDataUrl(url);
      });
    }
  }, [currentAmount, pixConfig, appointmentId]);

  // Countdown timer for Pix expiration
  useEffect(() => {
    if (alreadyPaid || pixReported) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [alreadyPaid, pixReported]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(pixPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleCopyRawKey = () => {
    navigator.clipboard.writeText(pixConfig.key);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 3000);
  };

  const handleReportPixSent = () => {
    setPixReported(true);
    if (onPaymentConfirmed) {
      onPaymentConfirmed(paymentType, currentAmount);
    }
  };

  const displayQrSrc = isCustomImageActive ? pixConfig.customQrImageUrl! : qrCodeDataUrl;

  return (
    <div className="relative rounded-2xl bg-[#121417] border border-[#F59E0B]/40 p-4 sm:p-5 shadow-2xl space-y-4 overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-[radial-gradient(ellipse_at_top_right,rgba(245,158,11,0.12),transparent_70%)] pointer-events-none" />

      {/* Header with Title and Mode */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B] shrink-0">
            <QrCode className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#F3F4F6] flex flex-wrap items-center gap-1.5">
              <span>Pagamento Instantâneo Pix</span>
              <span className="text-[10px] font-mono text-[#F59E0B] bg-[#F59E0B]/10 px-1.5 py-0.2 rounded border border-[#F59E0B]/20">
                {isCustomImageActive ? 'QR Code Oficial (Foto)' : 'Oficial Banco Central'}
              </span>
            </h3>
            <p className="text-[10px] sm:text-xs text-[#9CA3AF]">
              Pague pelo app do seu banco e envie o comprovante para conferência
            </p>
          </div>
        </div>

        {/* Expiration Timer */}
        <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#FBBF24] bg-[#0C0D0E] px-2.5 py-1 rounded-lg border border-white/[0.08] self-start sm:self-auto shrink-0">
          <Clock className="w-3 h-3 text-[#F59E0B]" />
          <span>Válido por: <strong>{formatTimer(timeLeft)}</strong></span>
        </div>
      </div>

      {/* Toggle: Sinal vs Total */}
      {showSinalToggle && (
        <div className="grid grid-cols-2 gap-2 p-1 bg-[#0C0D0E] rounded-xl border border-white/[0.08] text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setPaymentType('sinal');
              setPixReported(false);
              onPaymentTypeChange?.('sinal', depositAmount);
            }}
            className={`py-2 px-2 rounded-lg flex flex-col sm:flex-row items-center justify-center gap-1 transition-all ${
              paymentType === 'sinal'
                ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md font-black'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <span className="truncate">{customDepositLabel || `Pagar Sinal (${depositPercent}%)`}</span>
            <span className="font-mono text-xs font-black">{formatCurrencyBRL(depositAmount)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPaymentType('total');
              setPixReported(false);
              onPaymentTypeChange?.('total', totalAmount);
            }}
            className={`py-2 px-2 rounded-lg flex flex-col sm:flex-row items-center justify-center gap-1 transition-all ${
              paymentType === 'total'
                ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md font-black'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <span className="truncate">{customTotalLabel || 'Valor Total (100%)'}</span>
            <span className="font-mono text-xs font-black">{formatCurrencyBRL(totalAmount)}</span>
          </button>
        </div>
      )}

      {/* Main QR Code & Copia e Cola Container */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* QR Code Canvas / Custom Image Frame */}
        <div className="md:col-span-5 flex flex-col items-center justify-center">
          <div className="relative p-2.5 rounded-2xl bg-white shadow-2xl border-2 border-[#F59E0B] group">
            {displayQrSrc ? (
              <img
                src={displayQrSrc}
                alt="QR Code Pix Oficial"
                className="w-40 h-40 sm:w-44 sm:h-44 object-contain rounded-lg"
              />
            ) : (
              <div className="w-40 h-40 flex items-center justify-center text-xs text-neutral-500 font-mono">
                Carregando QR Code...
              </div>
            )}

            {alreadyPaid ? (
              <div className="absolute inset-0 bg-emerald-950/90 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center text-center p-3 animate-in fade-in">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mb-1" />
                <span className="text-white font-black text-xs uppercase">Pago & Conferido!</span>
                <span className="text-[10px] text-emerald-300">Confirmado pela barbearia</span>
              </div>
            ) : pixReported ? (
              <div className="absolute inset-0 bg-[#1B150B]/92 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center text-center p-3 animate-in fade-in border border-[#F59E0B]/40">
                <Clock className="w-10 h-10 text-[#F59E0B] mb-1.5" />
                <span className="text-[#FDE68A] font-black text-xs uppercase">Aguardando Conferência</span>
                <span className="text-[10px] text-[#9CA3AF] mt-0.5 leading-snug">
                  Envie o comprovante no WhatsApp para dar baixa
                </span>
              </div>
            ) : null}
          </div>
          <span className="text-[10px] text-[#9CA3AF] mt-1.5 flex items-center gap-1 text-center">
            <Sparkles className="w-3 h-3 text-[#F59E0B] shrink-0" />
            <span>Abra o app do seu banco e aponte a câmera</span>
          </span>
        </div>

        {/* Copia e Cola & Actions */}
        <div className="md:col-span-7 space-y-3 min-w-0">
          {/* Amount & Beneficiary Callout */}
          <div className="bg-[#181B1E] p-3 rounded-xl border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">
                  {showSinalToggle && paymentType === 'sinal'
                    ? customDepositLabel || `Sinal de Reserva (${depositPercent}%)`
                    : customTotalLabel || 'Valor Total do Atendimento'}
                </span>
                <strong className="text-xl sm:text-2xl font-black text-[#FBBF24] font-mono tabular-nums">
                  {formatCurrencyBRL(currentAmount)}
                </strong>
              </div>
              <div className="text-right text-[10px] text-[#9CA3AF] min-w-0">
                <span className="block font-black text-[#F3F4F6] uppercase truncate">{pixConfig.merchantName}</span>
                <span className="font-mono text-[#FBBF24] break-all">Chave: {pixConfig.key}</span>
                <span className="block text-[9px] text-[#9CA3AF]">{pixConfig.merchantCity}</span>
              </div>
            </div>
            {depositNotice && (showSinalToggle && paymentType === 'sinal' || hideSinalToggle) && (
              <p className="text-[10px] font-bold text-[#FDE68A] bg-[#221A10] border border-[#F59E0B]/35 rounded-lg px-2.5 py-1.5 leading-snug">
                {depositNotice}
              </p>
            )}
          </div>

          {/* Pix Copia e Cola Input Box */}
          {pixPayload && (
            <div>
              <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1 flex items-center justify-between">
                <span>Código Pix Copia e Cola</span>
                {copied && <span className="text-[#25D366] font-bold">Código copiado!</span>}
              </label>
              <div className="relative">
                <input
                  type="text"
                  readOnly
                  value={pixPayload}
                  onClick={handleCopy}
                  className="w-full h-10 pl-3 pr-24 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs font-mono focus:outline-none focus:border-[#F59E0B] truncate cursor-pointer select-all"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="absolute right-1 top-1 bottom-1 px-3 bg-[#F59E0B] hover:bg-[#D97706] active:scale-95 text-[#0C0D0E] font-black text-xs rounded-md flex items-center gap-1 transition-all"
                >
                  {copied ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Direct Raw Key Copy button (Alternative for manual bank transfer) */}
          <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#0C0D0E] border border-white/[0.08] text-xs">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] text-[#9CA3AF] font-bold uppercase">Ou transfira pela Chave Pix:</span>
              <span className="font-mono font-bold text-[#FBBF24] text-xs truncate">
                {pixConfig.key} ({pixConfig.keyType === 'phone' ? 'Celular' : pixConfig.keyType.toUpperCase()})
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyRawKey}
              className="px-2.5 py-1.5 bg-[#1F2429] hover:bg-[#2A3138] text-white border border-white/10 rounded-md text-[11px] font-bold flex items-center gap-1 active:scale-95 transition-all shrink-0"
            >
              {copiedKey ? <Check className="w-3 h-3 text-[#25D366]" /> : <Copy className="w-3 h-3 text-[#F59E0B]" />}
              <span>{copiedKey ? 'Chave Copiada!' : 'Copiar Chave'}</span>
            </button>
          </div>

          {/* Honest Status & Verification Trigger (NO fake paid checkmark for clients) */}
          {alreadyPaid ? (
            <div className="p-3 rounded-xl bg-[#142318] border border-[#25D366]/40 text-xs flex items-center gap-2.5 text-[#86efac]">
              <ShieldCheck className="w-5 h-5 text-[#25D366] shrink-0" />
              <div>
                <strong className="block text-white">Pagamento Confirmado pela Barbearia!</strong>
                <span className="text-[11px] text-[#A7F3D0]/80">
                  O recebimento do Pix foi conferido pelo barbeiro/administração.
                </span>
              </div>
            </div>
          ) : pixReported ? (
            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-[#221A10] border border-[#F59E0B]/45 text-xs flex items-start gap-2.5 text-[#FDE68A]">
                <AlertCircle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-[#FBBF24]">
                    Pix Informado · Aguardando Conferência Bancária
                  </strong>
                  <span className="text-[11px] text-[#d8c3ad] leading-snug block mt-0.5">
                    O status só muda para <strong className="text-white">PAGO</strong> depois que o barbeiro ou proprietário conferir o valor no banco e enviar/receber o comprovante.
                  </span>
                </div>
              </div>
              {whatsappReceiptUrl && (
                <a
                  href={whatsappReceiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-10 px-3 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all shadow-md"
                >
                  <MessageCircle className="w-4 h-4 fill-current" />
                  <span>Enviar Comprovante no WhatsApp</span>
                </a>
              )}
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              <div className="p-2.5 rounded-lg bg-[#1A1610] border border-[#F59E0B]/25 text-[11px] text-[#d8c3ad] flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                <span>
                  O app não confirma pagamento automático no banco. Após transferir pelo seu banco, informe abaixo e envie o comprovante no WhatsApp.
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={handleReportPixSent}
                  className="flex-1 h-10 px-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] active:scale-95 text-[#0C0D0E] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all shadow-md"
                >
                  <Clock className="w-4 h-4" />
                  <span>Informar Pix Realizado (Sujeito à Conferência)</span>
                </button>
              </div>
            </div>
          )}

          {/* Security footnote */}
          <div className="flex items-center gap-1.5 text-[10px] text-[#9CA3AF] pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
            <span>
              A baixa como PAGO é feita exclusivamente após conferência do comprovante pelo barbeiro ou proprietário.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
