import React from 'react';
import { Crown, Smartphone, Monitor, User, LogOut, Scissors, Bell, Sparkles, QrCode } from 'lucide-react';
import { Barber, ClientUser, UserRole, AuthModalMode } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isMobileFrame: boolean;
  onToggleFrame: () => void;
  onStartBooking: () => void;
  onOpenAdmin: () => void;
  brandName?: string;
  currentUser?: ClientUser | null;
  clientStatusLabel?: string;
  loggedBarber?: Barber | null;
  userRole?: UserRole;
  unreadNotificationsCount?: number;
  onOpenAuthModal?: (mode?: AuthModalMode) => void;
  onOpenBarberPortal?: () => void;
  onLogout?: () => void;
  onOpenSharePhones?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSelectTab,
  isMobileFrame,
  onToggleFrame,
  onStartBooking,
  onOpenAdmin,
  brandName = 'Barbearia IMPERADOR',
  currentUser,
  clientStatusLabel,
  loggedBarber,
  userRole = 'client',
  unreadNotificationsCount = 0,
  onOpenAuthModal,
  onOpenBarberPortal,
  onLogout,
  onOpenSharePhones
}) => {
  // Split name for gilded typography styling
  const words = brandName.trim().split(' ');
  const firstWord = words[0] || 'Barbearia';
  const restWords = words.slice(1).join(' ') || 'IMPERADOR';

  return (
    <header
      className="sticky top-0 z-50 w-full max-w-full overflow-x-clip bg-[#0C0D0E]/95 backdrop-blur-md border-b border-white/[0.08] transition-colors shadow-lg"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 py-2 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-4 min-w-0">
        {/* Zone 1: Brand wordmark */}
        <div
          onClick={() => onSelectTab('booking')}
          className="cursor-pointer flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 lg:flex-initial group select-none overflow-hidden"
        >
          <div className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-lg bg-[#151719] border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B] shadow-[0_0_14px_rgba(245,158,11,0.2)] group-hover:border-[#F59E0B] transition-all">
            <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
          <span className="text-[12px] sm:text-base md:text-lg font-black tracking-tight text-[#F3F4F6] uppercase truncate">
            {firstWord} <span className="text-[#F59E0B] font-serif font-light">{restWords}</span>
          </span>
        </div>

        {/* Zone 2: clean desktop nav links */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#9CA3AF]">
          {[
            { id: 'booking', label: 'Início & Agendamento' },
            { id: 'services', label: 'Serviços' },
            { id: 'barbers', label: 'Barbeiros' },
            { id: 'vip', label: 'Clube VIP' },
            { id: 'gallery', label: 'Galeria' },
            { id: 'courses', label: 'Cursos & Academia' },
            { id: 'appointments', label: 'Horários' },
            { id: 'profile', label: 'Perfil' }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#F3F4F6] ${
                currentTab === item.id ? 'text-[#F59E0B] font-semibold' : ''
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Action Buttons (Barbeiro, Login, ADM) */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {currentUser ? (
            /* CLIENT VIEW */
            <div
              className={`flex items-center gap-1 sm:gap-2 bg-[#151719] rounded-lg px-1.5 sm:px-2.5 py-1 text-xs border transition-colors ${
                currentTab === 'profile'
                  ? 'border-[#F59E0B] ring-1 ring-[#F59E0B]/30'
                  : 'border-[#F59E0B]/30 hover:border-[#F59E0B]/60'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTab('profile')}
                title="Abrir Meu Perfil"
                className="flex items-center gap-1.5 sm:gap-2 text-left cursor-pointer"
              >
                <div className="w-6 h-6 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] font-bold flex items-center justify-center text-[10px]">
                  {currentUser.name.charAt(0)}
                </div>
                <div className="hidden sm:flex flex-col text-left leading-none">
                  <span className="font-bold text-[#F3F4F6] truncate max-w-[100px]">{currentUser.name}</span>
                  <span className="text-[9px] text-[#F59E0B]">
                    {clientStatusLabel || 'Cliente Cadastrado'} · Ver Perfil
                  </span>
                </div>
              </button>
              {onLogout && (
                <button
                  onClick={onLogout}
                  title="Sair da conta"
                  className="text-[#9CA3AF] hover:text-[#EF4444] p-1 transition-colors flex items-center"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Barber Portal CTA */}
              <button
                onClick={() => (onOpenAuthModal ? onOpenAuthModal('barber-login') : onOpenBarberPortal && onOpenBarberPortal())}
                title="Portal do Barbeiro"
                className="relative flex items-center justify-center gap-1 h-7 sm:h-9 px-1.5 sm:px-2.5 text-xs font-bold text-[#A7F3D0] bg-[#142318] hover:bg-[#1a3222] border border-[#25D366]/40 rounded-lg transition-all shadow-sm shrink-0 active:scale-95"
              >
                <Scissors className="w-3.5 h-3.5 text-[#25D366]" />
                <span className="hidden sm:inline">Barbeiro</span>
                {unreadNotificationsCount > 0 && (
                  <span className="flex items-center justify-center min-w-[14px] h-[14px] px-1 bg-[#EF4444] text-white text-[9px] font-black rounded-full animate-pulse shadow-md">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {/* Client Login CTA */}
              <button
                onClick={() => onOpenAuthModal && onOpenAuthModal('client-login')}
                title="Entrar / Cadastrar"
                className="flex items-center justify-center gap-1 h-7 sm:h-9 px-1.5 sm:px-2.5 text-xs font-semibold text-[#F3F4F6] bg-[#151719] hover:bg-[#1D2125] border border-white/[0.12] rounded-lg transition-colors shrink-0 active:scale-95"
              >
                <User className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span className="hidden sm:inline">Entrar</span>
              </button>

              {/* Owner ADM Button (Protected by Firebase Owner Auth) */}
              <button
                onClick={() => (onOpenAuthModal ? onOpenAuthModal('admin-login') : onOpenAdmin())}
                title="Acesso Administrativo"
                className="flex items-center justify-center gap-1 h-7 sm:h-9 px-1.5 sm:px-2.5 text-xs font-bold text-[#F59E0B] bg-[#F59E0B]/10 hover:bg-[#F59E0B] hover:text-[#0C0D0E] border border-[#F59E0B]/40 rounded-lg transition-all shadow-sm shrink-0 active:scale-95"
              >
                <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="text-[10px] sm:text-[11px] font-black">ADM</span>
              </button>
            </>
          )}

          <PWAInstallButton />

          {onOpenSharePhones && (
            <button
              type="button"
              onClick={onOpenSharePhones}
              title="Abrir em outros celulares (QR Code e Link)"
              className="flex items-center justify-center gap-1 h-7 sm:h-9 px-1.5 sm:px-2 text-xs font-bold text-[#F3F4F6] bg-[#151719] hover:bg-[#1D2125] border border-white/[0.12] rounded-lg transition-colors shrink-0 active:scale-95"
            >
              <QrCode className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span className="hidden xl:inline">Celulares</span>
            </button>
          )}

          {/* Primary Action Button (Desktop/Tablet) */}
          <button
            onClick={onStartBooking}
            className="hidden sm:flex items-center justify-center h-9 px-3.5 text-xs font-bold text-[#0C0D0E] bg-[#F59E0B] hover:bg-[#D97706] active:scale-[0.98] rounded-lg transition-all shadow-[0_4px_16px_rgba(245,158,11,0.2)] whitespace-nowrap shrink-0"
          >
            Agendar
          </button>
        </div>
      </div>

      {/* Mobile Horizontal Quick Navigation Strip (Screens < lg) */}
      <div className="lg:hidden w-full max-w-full border-t border-white/[0.06] px-2.5 py-1.5 overflow-x-auto scrollbar-none flex items-center gap-1.5">
        {[
          { id: 'booking', label: 'Início & Reserva' },
          { id: 'services', label: 'Serviços' },
          { id: 'barbers', label: 'Barbeiros' },
          { id: 'vip', label: 'Clube VIP' },
          { id: 'gallery', label: 'Galeria' },
          { id: 'courses', label: 'Cursos' },
          { id: 'appointments', label: 'Horários' }
        ].map((item) => {
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 active:scale-95 ${
                isActive
                  ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                  : 'bg-[#151719] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/[0.06]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};

