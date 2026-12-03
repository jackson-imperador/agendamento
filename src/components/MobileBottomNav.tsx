import React from 'react';
import { Calendar, Scissors, Users, Camera, Crown, GraduationCap, Clock, User } from 'lucide-react';

interface MobileBottomNavProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentTab,
  onSelectTab
}) => {
  const navItems = [
    { id: 'booking', label: 'Agendar', icon: Calendar },
    { id: 'services', label: 'Serviços', icon: Scissors },
    { id: 'barbers', label: 'Barbeiros', icon: Users },
    { id: 'vip', label: 'Clube VIP', icon: Crown },
    { id: 'gallery', label: 'Galeria', icon: Camera },
    { id: 'courses', label: 'Cursos', icon: GraduationCap },
    { id: 'appointments', label: 'Horários', icon: Clock },
    { id: 'profile', label: 'Perfil', icon: User }
  ];

  return (
    <nav
      aria-label="Navegação Rápida Mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 w-full max-w-full overflow-hidden z-40 bg-[#0C0D0E]/95 backdrop-blur-xl border-t border-white/[0.08] px-1 py-1.5 shadow-[0_-10px_25px_rgba(0,0,0,0.7)]"
      style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
    >
      <div className="grid grid-cols-8 w-full items-center gap-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
              className={`min-w-0 w-full py-1 px-0.5 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all select-none active:scale-95 ${
                isActive
                  ? 'text-[#F59E0B]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-all ${
                  isActive
                    ? 'bg-[#F59E0B]/15 border border-[#F59E0B]/40 shadow-[0_0_12px_rgba(245,158,11,0.25)] text-[#F59E0B]'
                    : 'text-[#9CA3AF]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
              </div>
              <span
                className={`text-[9px] sm:text-[10px] tracking-tight leading-none truncate w-full text-center ${
                  isActive ? 'font-black text-[#F59E0B]' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
