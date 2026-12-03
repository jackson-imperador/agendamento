import React, { useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        onClick={install}
        title="Instalar aplicativo no celular"
        className="flex items-center gap-1 h-7 sm:h-9 px-1.5 sm:px-2.5 text-xs font-bold text-[#0C0D0E] bg-[#F59E0B] hover:bg-[#D97706] rounded-lg transition-all shadow-sm shrink-0 active:scale-95"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          title="Instalar no iPhone"
          className="flex items-center gap-1 h-7 sm:h-9 px-1.5 sm:px-2 text-xs font-bold text-[#FBBF24] bg-[#151719] hover:bg-[#1D2125] border border-[#F59E0B]/30 rounded-lg transition-colors shrink-0 active:scale-95"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#F59E0B]" />
          <span className="hidden sm:inline">App iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#151719] border border-[#F59E0B]/30 p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-[#F3F4F6] flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#F59E0B]" />
                  <span>Instalar no iPhone / iPad</span>
                </h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg bg-[#1D2125] text-[#9CA3AF] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2.5 text-xs text-[#D1D5DB] leading-relaxed">
                <p className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] font-bold flex items-center justify-center shrink-0">1</span>
                  <span>
                    Toque no botão <strong className="text-white inline-flex items-center gap-1"><Share className="w-3 h-3 text-[#F59E0B]" /> Compartilhar</strong> na barra do Safari.
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] font-bold flex items-center justify-center shrink-0">2</span>
                  <span>
                    Role para baixo e toque em <strong className="text-white">Adicionar à Tela de Início</strong>.
                  </span>
                </p>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider transition-colors"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
