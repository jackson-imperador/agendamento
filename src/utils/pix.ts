import QRCode from 'qrcode';
import { PixConfig } from '../types';

export type { PixConfig };

export const DEFAULT_PIX_CONFIG: PixConfig = {
  key: '21974256339',
  keyType: 'phone',
  merchantName: 'JACKSON DO CARMO CAETANO',
  merchantCity: 'RIO DE JANEIRO',
  depositPercentage: 100,
  requireDeposit: true,
  bookingPaymentPolicy: 'free_or_optional',
  useCustomImage: false,
  customQrImageUrl: '',
  customPayload: '',
  specialFeeEnabled: true,
  specialFeeAmount: 20,
  specialFeeStartDate: '2026-12-20',
  specialFeeEndDate: '2026-12-30',
  specialFeeLabel: 'Taxa Especial de Reserva (20/12 a 30/12)',
  specialFeeRequireUpfrontPix: true,
  specialFeeExemptVip: false
};

export function normalizePixConfig(partial?: Partial<PixConfig> | null): PixConfig {
  return {
    ...DEFAULT_PIX_CONFIG,
    ...(partial || {}),
    specialFeeEnabled: partial?.specialFeeEnabled ?? DEFAULT_PIX_CONFIG.specialFeeEnabled,
    specialFeeAmount:
      typeof partial?.specialFeeAmount === 'number'
        ? partial.specialFeeAmount
        : DEFAULT_PIX_CONFIG.specialFeeAmount,
    specialFeeStartDate:
      typeof partial?.specialFeeStartDate === 'string'
        ? partial.specialFeeStartDate
        : DEFAULT_PIX_CONFIG.specialFeeStartDate,
    specialFeeEndDate:
      typeof partial?.specialFeeEndDate === 'string'
        ? partial.specialFeeEndDate
        : DEFAULT_PIX_CONFIG.specialFeeEndDate,
    specialFeeLabel:
      typeof partial?.specialFeeLabel === 'string'
        ? partial.specialFeeLabel
        : DEFAULT_PIX_CONFIG.specialFeeLabel,
    specialFeeRequireUpfrontPix:
      partial?.specialFeeRequireUpfrontPix ?? DEFAULT_PIX_CONFIG.specialFeeRequireUpfrontPix,
    specialFeeExemptVip: partial?.specialFeeExemptVip ?? DEFAULT_PIX_CONFIG.specialFeeExemptVip
  };
}

export interface SpecialDateFeeEvaluation {
  active: boolean;
  amount: number;
  label: string;
  requireUpfrontPix: boolean;
  startDate: string;
  endDate: string;
}

export function getSpecialDateFeeForDate(
  dateStr: string,
  pixConfig?: Partial<PixConfig> | null,
  isCoveredByVip = false
): SpecialDateFeeEvaluation {
  const cfg = normalizePixConfig(pixConfig);
  const startDate = (cfg.specialFeeStartDate || '').trim();
  const endDate = (cfg.specialFeeEndDate || '').trim();
  const amount = Math.max(0, Number(cfg.specialFeeAmount || 0));
  const label = (cfg.specialFeeLabel || 'Taxa Especial de Data').trim();
  const requireUpfrontPix = Boolean(cfg.specialFeeRequireUpfrontPix);
  const exemptVip = Boolean(cfg.specialFeeExemptVip);

  if (!cfg.specialFeeEnabled || amount <= 0 || !dateStr || (!startDate && !endDate)) {
    return { active: false, amount: 0, label, requireUpfrontPix: false, startDate, endDate };
  }

  const afterStart = !startDate || dateStr >= startDate;
  const beforeEnd = !endDate || dateStr <= endDate;

  if (!afterStart || !beforeEnd) {
    return { active: false, amount: 0, label, requireUpfrontPix: false, startDate, endDate };
  }

  if (exemptVip && isCoveredByVip) {
    return { active: false, amount: 0, label, requireUpfrontPix: false, startDate, endDate };
  }

  return {
    active: true,
    amount,
    label,
    requireUpfrontPix,
    startDate,
    endDate
  };
}

/**
 * Calculates CRC16-CCITT checksum for Pix EMV payload
 */
function calculateCRC16(payload: string): string {
  let crc = 0xffff;
  const polynomial = 0x1021;

  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ polynomial) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function formatEmvField(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${id}${len}${value}`;
}

/**
 * Formats a Pix key according to Banco Central do Brasil (BACEN) standards:
 * - Phone keys in DICT MUST be formatted in international E.164 (+55 + DDD + 9 or 8 digits)
 * - CPF: 11 digits only
 * - CNPJ: 14 digits only
 * - Email: lowercase trimmed
 */
export function sanitizePixKey(key: string, keyType: PixConfig['keyType'] = 'phone'): string {
  const trimmed = (key || '').trim();
  if (keyType === 'phone') {
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (trimmed.startsWith('+55')) {
      return trimmed;
    }
    if (digitsOnly.length === 12 || digitsOnly.length === 13) {
      if (digitsOnly.startsWith('55')) {
        return `+${digitsOnly}`;
      }
    }
    if (digitsOnly.length === 10 || digitsOnly.length === 11) {
      return `+55${digitsOnly}`;
    }
    return trimmed.startsWith('+') ? trimmed : `+55${digitsOnly}`;
  }
  if (keyType === 'cpf' || keyType === 'cnpj') {
    return trimmed.replace(/\D/g, '');
  }
  if (keyType === 'email') {
    return trimmed.toLowerCase();
  }
  return trimmed;
}

/**
 * Generates an official standard Pix Copia e Cola (BR Code) string
 */
export function generatePixPayload({
  key,
  keyType = 'phone',
  merchantName,
  merchantCity,
  amount,
  txId = 'BARBERVIP',
  customPayload
}: {
  key: string;
  keyType?: PixConfig['keyType'];
  merchantName: string;
  merchantCity: string;
  amount: number;
  txId?: string;
  customPayload?: string;
}): string {
  // If user provided a real official Copia e Cola code directly from their bank, use it directly!
  if (customPayload && customPayload.trim().length > 10) {
    return customPayload.trim();
  }

  // Sanitize key according to Bacen DICT standards
  const cleanKey = sanitizePixKey(key, keyType);
  const cleanMerchant = (merchantName || 'JACKSON DO CARMO CAETANO')
    .substring(0, 25)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  const cleanCity = (merchantCity || 'RIO DE JANEIRO')
    .substring(0, 15)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  const cleanTxId = (txId.replace(/[^A-Za-z0-9]/g, '') || 'VIP').substring(0, 25);
  const formattedAmount = amount > 0 ? amount.toFixed(2) : '0.00';

  // 26 Merchant Account Info
  const gui = formatEmvField('00', 'br.gov.bcb.pix');
  const pixKey = formatEmvField('01', cleanKey);
  const merchantAccountInfo = formatEmvField('26', `${gui}${pixKey}`);

  // 62 Additional Data Field (TxID)
  const txIdField = formatEmvField('05', cleanTxId);
  const additionalData = formatEmvField('62', txIdField);

  let rawPayload = [
    formatEmvField('00', '01'), // Payload Format Indicator
    merchantAccountInfo,
    formatEmvField('52', '0000'), // Merchant Category Code
    formatEmvField('53', '986'), // Currency BRL
    formatEmvField('54', formattedAmount), // Amount
    formatEmvField('58', 'BR'), // Country
    formatEmvField('59', cleanMerchant), // Merchant Name
    formatEmvField('60', cleanCity), // City
    additionalData,
    '6304' // CRC16 placeholder
  ].join('');

  const crc = calculateCRC16(rawPayload);
  return `${rawPayload}${crc}`;
}

/**
 * Generates QR Code Data URL (Base64) from Pix Payload
 */
export async function generatePixQrCodeDataUrl(payload: string): Promise<string> {
  try {
    return await QRCode.toDataURL(payload, {
      width: 320,
      margin: 1.5,
      color: {
        dark: '#0C0D0E',
        light: '#FFFFFF'
      },
      errorCorrectionLevel: 'M'
    });
  } catch (err) {
    console.error('Error generating Pix QR Code:', err);
    return '';
  }
}
