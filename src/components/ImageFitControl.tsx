import React from 'react';
import { Maximize2, Crop, ArrowUp, Dot, ArrowDown, Check, Eye } from 'lucide-react';
import { ImageFitMode, ImagePositionMode, getImageFitClasses } from '../utils/imageHelpers';

interface ImageFitControlProps {
  label?: string;
  imageUrl: string;
  fit?: ImageFitMode;
  position?: ImagePositionMode;
  aspectRatioClass?: string; // e.g. 'aspect-[4/3]', 'aspect-[16/9]', 'aspect-square'
  isCircle?: boolean;
  onChangeFit: (fit: ImageFitMode) => void;
  onChangePosition: (position: ImagePositionMode) => void;
}

export const ImageFitControl: React.FC<ImageFitControlProps> = ({
  label = 'Ajuste de Enquadramento & Ponto Focal da Foto',
  imageUrl,
  fit = 'cover',
  position = 'top',
  aspectRatioClass = 'aspect-[4/3] h-28 sm:h-32',
  isCircle = false,
  onChangeFit,
  onChangePosition
}) => {
  const currentFit: ImageFitMode = fit || 'cover';
  const currentPos: ImagePositionMode = position || 'top';
  const { combinedClass } = getImageFitClasses({ fit: currentFit, position: currentPos });

  return (
    <div className="p-3 sm:p-3.5 rounded-xl bg-[#0C0D0E] border border-[#F59E0B]/30 space-y-2.5 text-xs">
      <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#F59E0B] flex items-center gap-1.5">
          <Eye className="w-3.5 h-3.5 text-[#F59E0B]" />
          <span>{label}</span>
        </span>
        <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/5 text-[#9CA3AF]">
          {currentFit === 'contain' ? 'Sem Cortes (Inteira)' : 'Preenchimento'} · {currentPos === 'top' ? 'Topo' : currentPos === 'center' ? 'Centro' : 'Base'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        {/* Live Mini Preview */}
        <div className="sm:col-span-4 flex flex-col items-center justify-center">
          <div
            className={`relative overflow-hidden bg-black border-2 ${
              currentFit === 'contain' ? 'border-[#86efac]/60' : 'border-[#F59E0B]/40'
            } shadow-md ${isCircle ? 'w-24 h-24 rounded-full' : `w-full max-w-[160px] ${aspectRatioClass} rounded-lg`}`}
          >
            {/* If contain, subtle blurred backdrop so no ugly voids appear */}
            {currentFit === 'contain' && imageUrl && (
              <img
                src={imageUrl}
                alt="Backdrop blur"
                className="absolute inset-0 w-full h-full object-cover scale-125 blur-md opacity-35"
              />
            )}

            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Prévia de enquadramento"
                className={`relative z-10 w-full h-full ${combinedClass} transition-all duration-200`}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src =
                    'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=80';
                }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[10px] text-[#9CA3AF]">
                Sem imagem
              </div>
            )}

            {currentFit === 'contain' && (
              <span className="absolute bottom-1 right-1 z-20 text-[8px] font-mono font-black uppercase bg-[#86efac] text-[#0C0D0E] px-1 rounded shadow">
                100% Visível
              </span>
            )}
          </div>
          <span className="text-[9px] text-[#9CA3AF] mt-1 text-center font-mono">
            {currentFit === 'contain' ? 'Ajustada sem corte' : 'Preenchendo área'}
          </span>
        </div>

        {/* Controls Column */}
        <div className="sm:col-span-8 space-y-2.5">
          {/* 1. Modo de Encaixe */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
              Como a foto deve se comportar no espaço:
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeFit('contain')}
                className={`h-9 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                  currentFit === 'contain'
                    ? 'bg-[#86efac]/20 border-[#86efac] text-[#86efac] shadow-sm'
                    : 'bg-[#151719] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1D2125]'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Sem Cortar (Inteira)</span>
                {currentFit === 'contain' && <Check className="w-3 h-3 ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={() => onChangeFit('cover')}
                className={`h-9 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                  currentFit === 'cover'
                    ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#FBBF24] shadow-sm'
                    : 'bg-[#151719] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1D2125]'
                }`}
              >
                <Crop className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Preencher Espaço</span>
                {currentFit === 'cover' && <Check className="w-3 h-3 ml-0.5" />}
              </button>
            </div>
            <p className="text-[9px] text-[#9CA3AF] mt-1">
              {currentFit === 'contain'
                ? '✅ Modo seguro ativado: a foto nunca será cortada, adaptando-se perfeitamente.'
                : 'ℹ️ Modo preenchimento: preenche toda a moldura (use os botões de foco abaixo para posicionar o corte).'}
            </p>
          </div>

          {/* 2. Ponto Focal / Alinhamento */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
              Ponto focal da imagem (Onde focar):
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onChangePosition('top')}
                className={`h-8 px-2 rounded-lg border text-[10px] sm:text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                  currentPos === 'top'
                    ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#F59E0B] shadow-sm font-black'
                    : 'bg-[#151719] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
                title="Ideal para cortes de cabelo e fotos de rosto (não corta o topo da cabeça)"
              >
                <ArrowUp className="w-3 h-3 shrink-0" />
                <span className="truncate">Topo (Cabelo)</span>
              </button>

              <button
                type="button"
                onClick={() => onChangePosition('center')}
                className={`h-8 px-2 rounded-lg border text-[10px] sm:text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                  currentPos === 'center'
                    ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#F59E0B] shadow-sm font-black'
                    : 'bg-[#151719] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                <Dot className="w-4 h-4 shrink-0 -mx-1" />
                <span className="truncate">Centro</span>
              </button>

              <button
                type="button"
                onClick={() => onChangePosition('bottom')}
                className={`h-8 px-2 rounded-lg border text-[10px] sm:text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                  currentPos === 'bottom'
                    ? 'bg-[#F59E0B] text-[#0C0D0E] border-[#F59E0B] shadow-sm font-black'
                    : 'bg-[#151719] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                <ArrowDown className="w-3 h-3 shrink-0" />
                <span className="truncate">Base</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
