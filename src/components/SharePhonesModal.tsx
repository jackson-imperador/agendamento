import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Smartphone, Copy, Check, MessageCircle, QrCode, Share2, Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SharePhonesModalProps {
  isOpen: boolean;
  onClose: () => void;
  brandName?: string;
}

export const SharePhonesModal: React.FC<SharePhonesModalProps> = ({
  isOpen,
  onClose,
  brandName = 'Barbearia IMPERADOR',
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const { isInstallable, install } = usePWAInstall();

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!isOpen || !shareUrl) return;
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0C0D0E',
        light: '#FFFFFF',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [isOpen, shareUrl]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Acesse o aplicativo da ${brandName} para agendar seu horário, acompanhar seus pontos e ver suas fotos: ${shareUrl}`
  )}`;

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: brandName,
          text: `Agende seu corte na ${brandName} direto pelo celular!`,
          url: shareUrl,
        });
      } catch {
        // User cancelled
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto scrollbar-none rounded-2xl bg-[#151719] border border-[#F59E0B]/30 shadow-2xl p-4 sm:p-6 space-y-4">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#1D2125] border border-white/10 flex items-center justify-center text-[#9CA3AF] hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B] mx-auto">
            <Smartphone className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-black text-[#F3F4F6]">Abrir em Outros Celulares</h3>
          <p className="text-xs text-[#9CA3AF]">
            Aponte a câmera de qualquer celular (Android ou iPhone) ou envie o link pelo WhatsApp. Tudo sincroniza na nuvem em tempo real.
          </p>
        </div>

        {/* Scannable QR Code */}
        <div className="flex flex-col items-center justify-center bg-white rounded-2xl p-4 mx-auto w-fit shadow-lg">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="QR Code de acesso mobile" className="w-44 h-44" />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center text-gray-500">
              <QrCode className="w-10 h-10 animate-pulse" />
            </div>
          )}
          <span className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-800">
            Escanear com a Câmera
          </span>
        </div>

        {/* Link box + Copy */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 bg-[#0C0D0E] border border-white/10 rounded-xl p-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 bg-transparent text-xs font-mono text-[#FBBF24] outline-none px-1 truncate"
            />
            <button
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg bg-[#1D2125] hover:bg-[#252a2f] text-xs font-bold text-[#F3F4F6] flex items-center gap-1.5 shrink-0 border border-white/10"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#25D366]" /> : <Copy className="w-3.5 h-3.5 text-[#F59E0B]" />}
              <span>{copied ? 'Copiado!' : 'Copiar'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-3 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-[#0C0D0E] font-black text-xs flex items-center justify-center gap-1.5 transition-colors shadow-md"
            >
              <MessageCircle className="w-4 h-4 fill-current" />
              <span>Enviar no WhatsApp</span>
            </a>

            {typeof navigator !== 'undefined' && 'share' in navigator ? (
              <button
                onClick={handleNativeShare}
                className="py-2.5 px-3 rounded-xl bg-[#1D2125] hover:bg-[#252a2f] text-[#F3F4F6] font-bold text-xs flex items-center justify-center gap-1.5 border border-white/10 transition-colors"
              >
                <Share2 className="w-4 h-4 text-[#F59E0B]" />
                <span>Compartilhar Link</span>
              </button>
            ) : isInstallable ? (
              <button
                onClick={install}
                className="py-2.5 px-3 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Instalar Neste Celular</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Multi-phone instructions */}
        <div className="rounded-xl bg-[#0C0D0E] border border-white/[0.07] p-3 text-[11px] text-[#9CA3AF] space-y-1.5">
          <p className="font-bold text-[#F3F4F6]">Como instalar na tela inicial do celular:</p>
          <p>
            <strong className="text-[#F59E0B]">Android (Chrome):</strong> Abra o link e toque em <em>Instalar App</em> ou no menu ⋮ &gt; <em>Adicionar à tela inicial</em>.
          </p>
          <p>
            <strong className="text-[#F59E0B]">iPhone (Safari):</strong> Abra o link no Safari, toque em <em>Compartilhar</em> e depois em <em>Adicionar à Tela de Início</em>.
          </p>
        </div>
      </div>
    </div>
  );
};
