import React, { useState } from 'react';
import { Star, Clock, Award, Scissors, Instagram, CheckCircle2, Calendar } from 'lucide-react';
import { MASTER_BARBERS, DEFAULT_SPECIALTY_CATEGORIES } from '../data/barberData';
import { Barber, SpecialtyCategory } from '../types';

interface BarbersScreenProps {
  onSelectBarberForBooking: (barberId: string) => void;
  barbers?: Barber[];
  specialties?: SpecialtyCategory[];
}

export const BarbersScreen: React.FC<BarbersScreenProps> = ({
  onSelectBarberForBooking,
  barbers = MASTER_BARBERS,
  specialties = DEFAULT_SPECIALTY_CATEGORIES
}) => {
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('todos');

  const filteredBarbers = barbers.filter((barber) => {
    if (selectedSpecialty === 'todos') return true;
    const activeCat = specialties.find((s) => s.id === selectedSpecialty);
    const keyword = (activeCat?.filterKeyword || selectedSpecialty).toLowerCase();
    return (
      barber.specialties.some((s) => s.toLowerCase().includes(keyword)) ||
      barber.bio.toLowerCase().includes(keyword) ||
      barber.title.toLowerCase().includes(keyword) ||
      (activeCat && barber.specialties.some(s => s.toLowerCase().includes(activeCat.label.toLowerCase())))
    );
  });

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 pb-12">
      {/* Header section with refined editorial voice */}
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B]">
          Equipe Especializada
        </span>
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#F3F4F6]">
          Nossos Barbeiros
        </h1>
        <p className="text-sm text-[#9CA3AF] leading-relaxed">
          Profissionais de precisão e experiência, dedicados ao cuidado, corte e estilo do cavalheiro moderno.
        </p>

        {/* Filter Segmented Control */}
        <div className="pt-4 flex items-center justify-center gap-1.5 flex-wrap">
          {specialties.map((spec) => (
            <button
              key={spec.id}
              onClick={() => setSelectedSpecialty(spec.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                selectedSpecialty === spec.id
                  ? 'bg-[#F59E0B] text-[#0C0D0E] font-bold shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                  : 'bg-[#151719] hover:bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/[0.06]'
              }`}
            >
              {spec.label}
            </button>
          ))}
        </div>
      </div>

      {/* Barbers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredBarbers.map((barber) => (
          <div
            key={barber.id}
            className="group relative bg-[#151719] hover:bg-[#171a1d] border border-white/[0.07] hover:border-[#F59E0B]/40 rounded-xl p-5 md:p-6 transition-all duration-300 shadow-xl flex flex-col justify-between"
          >
            {/* Ambient subtle amber glow */}
            <div className="absolute top-0 right-0 w-40 h-40 bg-[#F59E0B]/5 rounded-full blur-2xl pointer-events-none group-hover:bg-[#F59E0B]/10 transition-colors" />

            <div>
              {/* Top Row: Photo + Core Details */}
              <div className="flex gap-4 sm:gap-5">
                {/* Barber Portrait */}
                <div className="relative w-24 sm:w-28 h-32 rounded-lg overflow-hidden bg-[#292A2B] border border-white/[0.09] shrink-0 shadow-md">
                  {barber.imageFit === 'contain' && (
                    <img
                      src={barber.photoUrl}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover blur-sm opacity-25 scale-125"
                    />
                  )}
                  <img
                    src={barber.photoUrl}
                    alt={barber.name}
                    referrerPolicy="no-referrer"
                    className={`relative z-10 w-full h-full ${
                      barber.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                    } ${
                      barber.imagePosition === 'center'
                        ? 'object-center'
                        : barber.imagePosition === 'bottom'
                        ? 'object-bottom'
                        : 'object-top'
                    } filter contrast-105 group-hover:scale-105 transition-transform duration-500`}
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  {/* Rating Badge */}
                  <div className="absolute top-2 left-2 z-20 bg-[#0C0D0E]/80 backdrop-blur-sm px-1.5 py-0.5 rounded-sm border border-white/10 flex items-center gap-1">
                    <Star className="w-3 h-3 text-[#F59E0B] fill-[#F59E0B]" />
                    <span className="text-[10px] font-bold text-[#F3F4F6] font-mono">
                      {barber.rating}
                    </span>
                  </div>
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <h2 className="text-lg md:text-xl font-extrabold text-[#F3F4F6] leading-tight truncate">
                        {barber.name}
                      </h2>
                      <span className="text-xs font-semibold text-[#F59E0B] block mt-0.5">
                        "{barber.nickname}"
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#9CA3AF] mt-1 font-medium">
                    {barber.title}
                  </p>

                  <div className="flex items-center gap-3 text-xs text-[#9CA3AF] mt-2">
                    <span className="flex items-center gap-1 font-mono">
                      <Award className="w-3.5 h-3.5 text-[#F59E0B]" />
                      {barber.experienceYears} anos exp.
                    </span>
                    <span>·</span>
                    <span className="text-[#9CA3AF]">
                      {barber.reviewCount} avaliações
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                    <Clock className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                    <span>Disponível: <strong className="text-[#F3F4F6]">{barber.availableNext}</strong></span>
                  </div>
                </div>
              </div>

              {/* Bio and Philosophy */}
              <p className="text-xs text-[#9CA3AF] leading-relaxed mt-4 pt-3 border-t border-white/[0.05]">
                {barber.bio}
              </p>

              {/* Specialties chips */}
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {barber.specialties.map((spec, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-semibold text-[#d8c3ad] bg-[#1D2125] border border-white/[0.06] px-2.5 py-1 rounded-sm"
                  >
                    {spec}
                  </span>
                ))}
              </div>

              {/* Signature Look Highlight */}
              <div className="mt-3.5 p-2.5 rounded-md bg-[#121314] border border-white/[0.04] flex items-center justify-between text-xs">
                <span className="text-[#9CA3AF] flex items-center gap-1.5">
                  <Scissors className="w-3 h-3 text-[#F59E0B]" />
                  Assinatura: <strong className="text-[#F3F4F6]">{barber.signatureService}</strong>
                </span>
                <span className="text-[10px] text-[#F59E0B] font-mono">{barber.instagram}</span>
              </div>
            </div>

            {/* Bottom Book Button */}
            <div className="mt-5 pt-3.5 border-t border-white/[0.06] flex items-center justify-between gap-3">
              <span className="text-xs text-[#9CA3AF]">
                Atendimento individual · 1h
              </span>
              <button
                onClick={() => onSelectBarberForBooking(barber.id)}
                className="h-[42px] px-5 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider transition-all shadow-[0_2px_12px_rgba(245,158,11,0.2)] active:scale-[0.98] flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Agendar com {barber.name.split(' ')[0]}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
