import React from 'react';
import { Calendar, Users, Scissors, Crown, Clock, Wifi, Battery, Signal, GraduationCap, User } from 'lucide-react';

interface MobileDeviceFrameProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  children: React.ReactNode;
}

export const MobileDeviceFrame: React.FC<MobileDeviceFrameProps> = ({
  currentTab,
  onSelectTab,
  children
}) => {
  return (
    <div className="relative mx-auto w-full max-w-[420px] rounded-[44px] bg-[#1B1C1D] p-3 shadow-[0_25px_70px_rgba(0,0,0,0.95)] border-[4px] border-[#2A2B2D]">
      {/* Outer Phone Shell */}
      <div className="relative w-full h-[844px] rounded-[36px] bg-[#0C0D0E] overflow-hidden flex flex-col border border-white/[0.08]">
        
        {/* Top Status Bar & Dynamic Island */}
        <div className="h-10 w-full bg-[#0C0D0E] flex items-center justify-between px-6 pt-1 select-none z-30 shrink-0">
          <span className="text-xs font-semibold text-[#F3F4F6] font-mono">09:41</span>
          
          {/* Dynamic Island Pill */}
          <div className="w-24 h-4 rounded-full bg-black flex items-center justify-center gap-1.5 border border-white/[0.05]">
            <div className="w-2 h-2 rounded-full bg-[#151719]" />
            <div className="w-1.5 h-1.5 rounded-full bg-[#1D2125]" />
          </div>

          <div className="flex items-center gap-1.5 text-[#F3F4F6]">
            <Signal className="w-3.5 h-3.5" />
            <Wifi className="w-3.5 h-3.5" />
            <Battery className="w-4 h-4 text-[#F59E0B]" />
          </div>
        </div>

        {/* Scrollable Mobile Content Feed */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 pb-24 scrollbar-none">
          {children}
        </div>

        {/* Pattern 1: Fixed Bottom Tab Bar (Navigation Anchor) */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-[#151719]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-7 items-center px-1 pb-1 z-40">
          <button
            onClick={() => onSelectTab('booking')}
            className={`flex flex-col items-center justify-center py-1 transition-all ${
              currentTab === 'booking' ? 'text-[#F59E0B]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span className="text-[9px] font-medium tracking-tight mt-1">Agendar</span>
          </button>

          <button
            onClick={() => onSelectTab('services')}
            className={`flex flex-col items-center justify-center py-1 transition-all ${
              currentTab === 'services' ? 'text-[#F59E0B]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <Scissors className="w-4 h-4" />
            <span className="text-[9px] font-medium tracking-tight mt-1">Serviços</span>
          </button>

          <button
            onClick={() => onSelectTab('courses')}
            className={`flex flex-col items-center justify-center py-1 transition-all ${
              currentTab === 'courses' ? 'text-[#F59E0B]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span className="text-[9px] font-medium tracking-tight mt-1">Cursos</span>
          </button>

          <button
            onClick={() => onSelectTab('gallery')}
            className={`flex flex-col items-center justify-center py-1 transition-all ${
              currentTab === 'gallery' ? 'text-[#F59E0B]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span className="text-[9px] font-medium tracking-tight mt-1">Galeria</span>
          </button>

          <button
            onClick={() => onSelectTab('vip')}
            className={`flex flex-col items-center justify-center py-1 transition-all ${
              currentTab === 'vip' ? 'text-[#F59E0B]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <Crown className="w-4 h-4" />
            <span className="text-[9px] font-medium tracking-tight mt-1">Clube VIP</span>
          </button>

          <button
            onClick={() => onSelectTab('appointments')}
            className={`flex flex-col items-center justify-center py-1 transition-all ${
              currentTab === 'appointments' ? 'text-[#F59E0B]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span className="text-[9px] font-medium tracking-tight mt-1">Horários</span>
          </button>

          <button
            onClick={() => onSelectTab('profile')}
            className={`flex flex-col items-center justify-center py-1 transition-all ${
              currentTab === 'profile' ? 'text-[#F59E0B]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <User className="w-4 h-4" />
            <span className="text-[9px] font-medium tracking-tight mt-1">Perfil</span>
          </button>
        </div>

        {/* Home Indicator bar */}
        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-32 h-1 rounded-full bg-white/20 pointer-events-none z-50" />
      </div>
    </div>
  );
};
