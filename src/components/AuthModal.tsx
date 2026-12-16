import React, { useState } from 'react';
import { Crown, Scissors, ShieldCheck, X, Check, ArrowRight, Lock, Phone, Mail, User, Eye, EyeOff, Smartphone } from 'lucide-react';
import { Barber, ClientUser, AuthModalMode } from '../types';
import { MASTER_BARBERS } from '../data/barberData';
import { phonesMatch } from '../utils/vipValidation';
import { formatBrazilPhone } from '../utils/formatters';
import { signInWithEmail, signInWithGoogle, signOutFirebase } from '../firebase';
import {
  findClientByCredentialsInCloud,
  getClientPrimaryCloudId,
  isBootstrappedAdminEmail,
} from '../services/firestoreSync';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
  onClientLogin: (user: ClientUser) => void;
  onBarberLogin: (barber: Barber) => void;
  onAdminLogin: () => void;
  barbers?: Barber[];
  registeredClients?: ClientUser[];
  contextHint?: 'vip' | 'booking' | null;
  shopWhatsApp?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'client-login',
  onClose,
  onClientLogin,
  onBarberLogin,
  onAdminLogin,
  barbers = MASTER_BARBERS,
  registeredClients = [],
  contextHint = null,
  shopWhatsApp = '(21) 97425-6339',
}) => {
  const [activeTab, setActiveTab] = useState<'client' | 'barber' | 'admin'>(() => {
    if (initialMode === 'admin-login') return 'admin';
    if (initialMode === 'barber-login') return 'barber';
    return 'client';
  });

  const [isRegisterMode, setIsRegisterMode] = useState<boolean>(initialMode === 'client-register');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorAction, setErrorAction] = useState<'complete-register' | 'reset-password' | 'switch-login' | null>(null);
  const [googleBusy, setGoogleBusy] = useState<boolean>(false);
  const [clientBusy, setClientBusy] = useState<boolean>(false);

  // Client Form State
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPassword, setClientPassword] = useState('');
  const [showClientPassword, setShowClientPassword] = useState(false);

  // Barber Form State
  const [selectedBarberId, setSelectedBarberId] = useState<string>(barbers[0]?.id || '');
  const [barberPin, setBarberPin] = useState<string>('');

  // Admin Form State
  const [adminUser, setAdminUser] = useState<string>('');
  const [adminPass, setAdminPass] = useState<string>('');

  React.useEffect(() => {
    setErrorMsg(null);
    setErrorAction(null);
    if (initialMode === 'admin-login') {
      setActiveTab('admin');
    } else if (initialMode === 'barber-login') {
      setActiveTab('barber');
    } else if (initialMode === 'client-register') {
      setActiveTab('client');
      setIsRegisterMode(true);
    } else {
      setActiveTab('client');
      setIsRegisterMode(false);
    }
  }, [initialMode, isOpen]);

  if (!isOpen) return null;

  const formatGoogleAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('popup-blocked')) {
      return 'O navegador bloqueou a janela do Google. Se estiver dentro do Instagram/WhatsApp, abra o link no Chrome ou Safari.';
    }
    if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
      return 'Login com Google cancelado. Tente novamente quando quiser.';
    }
    return 'Não foi possível conectar com o Google agora. Tente novamente no navegador principal.';
  };

  const handleGoogleBarberAuth = async () => {
    setErrorMsg(null);
    setGoogleBusy(true);
    try {
      const cred = await signInWithGoogle();
      const fbEmail = (cred.user.email || '').trim().toLowerCase();
      const selectedProfile = barbers.find((b) => b.id === selectedBarberId) || barbers[0];
      const pinMatchesSelected =
        Boolean(selectedProfile) &&
        barberPin.trim().length > 0 &&
        barberPin.trim().toLowerCase() === (selectedProfile?.pin || '1234').trim().toLowerCase();

      const matchedBarber =
        barbers.find((b) => (b.email || '').trim().toLowerCase() === fbEmail) ||
        (isBootstrappedAdminEmail(fbEmail) ? selectedProfile : undefined) ||
        (pinMatchesSelected ? selectedProfile : undefined);

      if (!matchedBarber) {
        setErrorMsg(
          `O e-mail ${fbEmail} ainda não foi reconhecido neste aparelho. Digite seu PIN abaixo junto com seu perfil ou peça ao Dono para confirmar seu Gmail no ADM.`
        );
        return;
      }

      onBarberLogin(matchedBarber);
      setBarberPin('');
      onClose();
    } catch (err) {
      setErrorMsg(formatGoogleAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGoogleAdminAuth = async () => {
    setErrorMsg(null);
    setGoogleBusy(true);
    try {
      const cred = await signInWithGoogle();
      const fbEmail = (cred.user.email || '').trim().toLowerCase();
      if (!isBootstrappedAdminEmail(fbEmail) || !cred.user.emailVerified) {
        await signOutFirebase().catch(() => {});
        setErrorMsg('Acesso negado. Esta conta Google não possui permissão de proprietário.');
        return;
      }
      onAdminLogin();
      onClose();
    } catch (err) {
      setErrorMsg(formatGoogleAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const buildForgotPasswordWhatsAppUrl = () => {
    const cleanShopPhone = (shopWhatsApp || '(21) 97425-6339').replace(/\D/g, '');
    const fullPhone = cleanShopPhone.length <= 11 ? `55${cleanShopPhone}` : cleanShopPhone;
    const identifier = clientPhone.trim() || clientEmail.trim() || 'meu cadastro';
    const msg = `Olá! Esqueci minha senha de acesso na Barbearia IMPERADOR (${identifier}). Pode definir uma nova senha no painel ADM pra mim?`;
    return `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
  };

  const handleClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clientBusy) return;
    setErrorMsg(null);
    setErrorAction(null);

    if (isRegisterMode) {
      const cleanName = clientName.trim();
      const rawPhone = clientPhone.trim();
      const cleanPhoneDigits = rawPhone.replace(/\D/g, '');
      const cleanEmail = clientEmail.trim().toLowerCase();
      const cleanPass = clientPassword.trim();
      const hasValidPhone = cleanPhoneDigits.length >= 8 && !rawPhone.includes('@');
      const hasValidEmail = cleanEmail.includes('@') && cleanEmail.includes('.');

      if (cleanName.length < 2) {
        setErrorMsg('Por favor, informe seu nome completo.');
        return;
      }
      if (!hasValidPhone && !hasValidEmail) {
        setErrorMsg('Informe pelo menos um Celular/WhatsApp com DDD ou um E-mail válido para cadastrar.');
        return;
      }
      if (cleanPhoneDigits.length > 0 && cleanPhoneDigits.length < 8) {
        setErrorMsg('Digite o número completo do celular/WhatsApp com DDD (ex: 21 99999-9999).');
        return;
      }
      if (cleanEmail.length > 0 && !hasValidEmail) {
        setErrorMsg('Digite um e-mail válido (ex: nome@gmail.com).');
        return;
      }
      if (cleanPass.length < 4) {
        setErrorMsg('Crie uma senha de acesso com pelo menos 4 caracteres para poder entrar depois.');
        return;
      }

      setClientBusy(true);
      try {
        const localMatch = registeredClients.find(
          (c) =>
            (hasValidPhone && phonesMatch(c.phone, rawPhone)) ||
            (hasValidEmail && c.email && c.email.trim().toLowerCase() === cleanEmail)
        );
        const cloudMatch = await findClientByCredentialsInCloud({
          phone: hasValidPhone ? rawPhone : undefined,
          email: hasValidEmail ? cleanEmail : undefined,
        });
        const existingMatch = cloudMatch || localMatch || null;

        if (existingMatch && existingMatch.password) {
          if (cleanPass === existingMatch.password) {
            onClientLogin({
              ...existingMatch,
              name: cleanName || existingMatch.name,
              phone: hasValidPhone ? formatBrazilPhone(rawPhone) || rawPhone : existingMatch.phone,
              email: hasValidEmail ? cleanEmail : existingMatch.email,
            });
            setClientPassword('');
            onClose();
            return;
          }
          setErrorMsg(
            'Já existe uma conta cadastrada com este celular ou e-mail. Clique em "Já Tenho Conta" para entrar ou peça ao barbeiro para redefinir sua senha.'
          );
          setErrorAction('switch-login');
          return;
        }

        const formattedPhone = hasValidPhone ? formatBrazilPhone(rawPhone) || rawPhone : existingMatch?.phone || '';
        const finalEmail = hasValidEmail ? cleanEmail : existingMatch?.email || '';
        const deterministicId = getClientPrimaryCloudId({
          id: existingMatch?.id,
          phone: formattedPhone,
          email: finalEmail,
          name: cleanName,
        });

        const userToSave: ClientUser = existingMatch
          ? {
              ...existingMatch,
              id: deterministicId,
              name: cleanName,
              phone: formattedPhone,
              email: finalEmail,
              password: cleanPass,
            }
          : {
              id: deterministicId,
              name: cleanName,
              email: finalEmail,
              phone: formattedPhone,
              password: cleanPass,
              memberCode: `IMP-${Math.floor(1000 + Math.random() * 9000)}`,
              tier: 'Cliente Cadastrado',
              points: 0,
              joinedDate: new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date()),
            };

        onClientLogin(userToSave);
        setClientPassword('');
        onClose();
      } finally {
        setClientBusy(false);
      }
    } else {
      const rawIdentifier = clientPhone.trim();
      const isEmailAttempt = rawIdentifier.includes('@');
      const cleanPhone = isEmailAttempt ? '' : rawIdentifier;
      const cleanEmail = isEmailAttempt ? rawIdentifier.toLowerCase() : clientEmail.trim().toLowerCase();
      const cleanPass = clientPassword.trim();

      if (!cleanPhone && !cleanEmail) {
        setErrorMsg('Digite seu Celular/WhatsApp com DDD ou E-mail cadastrado para entrar.');
        return;
      }

      if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 8) {
        setErrorMsg('Digite o número completo do Celular/WhatsApp com DDD (ex: 21 99999-9999) ou seu E-mail.');
        return;
      }

      setClientBusy(true);
      try {
        const localMatched = registeredClients.find(
          (c) =>
            (cleanPhone && phonesMatch(c.phone, cleanPhone)) ||
            (cleanEmail && c.email && c.email.trim().toLowerCase() === cleanEmail)
        );
        const cloudMatched = await findClientByCredentialsInCloud({
          phone: cleanPhone || undefined,
          email: cleanEmail || undefined,
        });

        const matched: ClientUser | null = cloudMatched
          ? {
              ...(localMatched || cloudMatched),
              ...cloudMatched,
              password: cloudMatched.password || localMatched?.password,
            }
          : localMatched || null;

        if (!matched) {
          setErrorMsg(
            'Cadastro ainda não encontrado. Confira seu celular/e-mail ou clique em "Criar Cadastro" abaixo.'
          );
          setErrorAction('complete-register');
          return;
        }

        if (matched.password) {
          if (!cleanPass) {
            setErrorMsg('Digite sua senha de acesso para entrar.');
            setErrorAction('reset-password');
            return;
          }
          if (cleanPass !== matched.password) {
            setErrorMsg('Senha incorreta para este celular/e-mail.');
            setErrorAction('reset-password');
            return;
          }
          onClientLogin(matched);
        } else {
          if (cleanPass.length > 0 && cleanPass.length < 4) {
            setErrorMsg('Crie uma senha com pelo menos 4 dígitos para proteger sua conta.');
            return;
          }
          const updatedMatched = cleanPass.length >= 4 ? { ...matched, password: cleanPass } : matched;
          onClientLogin(updatedMatched);
        }

        setClientPassword('');
        onClose();
      } finally {
        setClientBusy(false);
      }
    }
  };

  const handleBarberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedBarberId) {
      setErrorMsg('Por favor, selecione seu perfil de barbeiro.');
      return;
    }

    const foundBarber = barbers.find((b) => b.id === selectedBarberId);
    if (!foundBarber) {
      setErrorMsg('Perfil de barbeiro não encontrado.');
      return;
    }

    if (!barberPin.trim()) {
      setErrorMsg('Senha/PIN de acesso obrigatório. Digite seu PIN para acessar.');
      return;
    }

    // Expected PIN from barber data (configured in Admin panel)
    const expectedPin = (foundBarber.pin || '1234').trim().toLowerCase();
    const enteredPin = barberPin.trim().toLowerCase();

    if (enteredPin !== expectedPin) {
      setErrorMsg('Senha/PIN de acesso incorreto para este profissional. Acesso negado.');
      return;
    }

    onBarberLogin(foundBarber);
    setBarberPin('');
    onClose();
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = adminUser.trim().toLowerCase();
    if (!cleanEmail || !adminPass) {
      setErrorMsg('Informe o e-mail e a senha do proprietário para entrar.');
      return;
    }

    if (!isBootstrappedAdminEmail(cleanEmail)) {
      setErrorMsg('Acesso negado. Somente o e-mail oficial do proprietário pode acessar o ADM.');
      return;
    }

    setGoogleBusy(true);
    try {
      const cred = await signInWithEmail(cleanEmail, adminPass);
      if (!cred.user.emailVerified || !isBootstrappedAdminEmail(cred.user.email)) {
        await signOutFirebase().catch(() => {});
        setErrorMsg('Conta não verificada para acesso administrativo. Entre pelo botão Google acima.');
        return;
      }
      setAdminUser('');
      setAdminPass('');
      onAdminLogin();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'O login por e-mail/senha ainda não está ativado no Firebase. Use o botão "Entrar com Google" acima (já protegido pela sua conta Google).'
        );
      } else if (
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password') ||
        msg.includes('user-not-found')
      ) {
        setErrorMsg(
          'E-mail ou senha inválidos, ou esta conta utiliza apenas o login seguro via botão "Entrar com Google" acima.'
        );
      } else if (msg.includes('too-many-requests')) {
        setErrorMsg('Muitas tentativas seguidas. Aguarde alguns instantes ou use "Entrar com Google".');
      } else {
        setErrorMsg('Não foi possível validar sua senha. Use o botão "Entrar com Google" acima.');
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className="relative w-full max-w-md max-h-full overflow-y-auto scrollbar-none rounded-2xl bg-[#151719] border border-[#F59E0B]/30 shadow-2xl p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        {/* Amber radial glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-[radial-gradient(ellipse_at_top_right,rgba(245,158,11,0.15),transparent_70%)] pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#1D2125] border border-white/10 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors z-20"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Branding */}
        <div className="text-center space-y-1 pt-0.5">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B] mx-auto shadow-md">
            <Crown className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <span className="text-[10px] font-black uppercase tracking-[0.1em] text-[#F59E0B] block">
            Barbearia IMPERADOR
          </span>
          <h2 className="text-lg sm:text-xl font-black text-[#F3F4F6]">
            {activeTab === 'client'
              ? isRegisterMode
                ? 'Afiliar-se ao Clube VIP'
                : 'Acesso do Cliente'
              : activeTab === 'barber'
              ? 'Área do Barbeiro'
              : 'Portal de Gestão (Proprietário)'}
          </h2>
          <p className="text-[11px] sm:text-xs text-[#9CA3AF] max-w-xs mx-auto">
            {activeTab === 'client'
              ? 'Tenha sua conta vinculada para agendar horários e acumular benefícios VIP.'
              : activeTab === 'barber'
              ? 'Acesse suas chamadas, agenda exclusiva e acompanhe suas comissões.'
              : 'Acesso com controle total de serviços, fotos e finanças.'}
          </p>
        </div>

        {/* Role Segmented Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0C0D0E] border border-white/10 text-[11px] sm:text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setActiveTab('client');
              setErrorMsg(null);
              setErrorAction(null);
            }}
            className={`py-2 rounded-lg flex items-center justify-center gap-1 transition-all ${
              activeTab === 'client'
                ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md font-black'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Cliente</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('barber');
              setErrorMsg(null);
              setErrorAction(null);
            }}
            className={`py-2 rounded-lg flex items-center justify-center gap-1 transition-all ${
              activeTab === 'barber'
                ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md font-black'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Barbeiro</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('admin');
              setErrorMsg(null);
              setErrorAction(null);
            }}
            className={`py-2 rounded-lg flex items-center justify-center gap-1 transition-all ${
              activeTab === 'admin'
                ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-md font-black'
                : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-[#2A1715] border border-[#ffb4ab]/30 text-[#ffb4ab] text-xs font-bold text-center space-y-2">
            <p>{errorMsg}</p>
            {activeTab === 'client' && errorAction === 'complete-register' && (
              <button
                type="button"
                onClick={() => {
                  setIsRegisterMode(true);
                  setErrorMsg(null);
                  setErrorAction(null);
                }}
                className="w-full py-2 px-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-[11px] uppercase tracking-wider transition-all"
              >
                Completar Cadastro Rápido com este Número →
              </button>
            )}
            {activeTab === 'client' && errorAction === 'switch-login' && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsRegisterMode(false);
                    if (!clientPhone.trim() && clientEmail.trim()) {
                      setClientPhone(clientEmail.trim());
                    }
                    setClientPassword('');
                    setErrorMsg(null);
                    setErrorAction(null);
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-[11px] uppercase tracking-wider transition-all"
                >
                  Ir para Login (&ldquo;Já Tenho Conta&rdquo;) →
                </button>
                <a
                  href={buildForgotPasswordWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full py-2 px-3 rounded-lg bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#86efac] font-bold text-[11px] transition-all text-center"
                >
                  Esqueci minha senha · Pedir nova senha no WhatsApp
                </a>
              </div>
            )}
            {activeTab === 'client' && errorAction === 'reset-password' && (
              <a
                href={buildForgotPasswordWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full py-2 px-3 rounded-lg bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#86efac] font-bold text-[11px] transition-all text-center"
              >
                Esqueceu a senha? Pedir nova senha ao barbeiro no WhatsApp →
              </a>
            )}
          </div>
        )}

        {activeTab === 'client' && contextHint === 'vip' && (
          <div className="p-2.5 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/35 text-[#FDE68A] text-[11px] font-semibold text-center">
            Apenas clientes cadastrados podem assinar o Clube VIP. Conclua seu cadastro rápido ou entre para continuar.
          </div>
        )}

        {activeTab === 'client' && contextHint === 'booking' && (
          <div className="p-2.5 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/35 text-[#FDE68A] text-[11px] font-semibold text-center">
            Cadastro obrigatório para agendar: entre na sua conta ou cadastre-se em segundos para liberar seu horário.
          </div>
        )}

        {/* TAB 1: CLIENT LOGIN & REGISTRATION (CELULAR OU E-MAIL) */}
        {activeTab === 'client' && (
          <form
            key={isRegisterMode ? 'client-register-form' : 'client-login-form'}
            onSubmit={handleClientSubmit}
            className="space-y-3 text-xs"
          >
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0C0D0E] border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setIsRegisterMode(false);
                  setErrorMsg(null);
                  setErrorAction(null);
                }}
                className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-all ${
                  !isRegisterMode
                    ? 'bg-[#1D2125] text-[#F59E0B] border border-[#F59E0B]/40'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                Já Tenho Conta
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRegisterMode(true);
                  setErrorMsg(null);
                  setErrorAction(null);
                }}
                className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-all ${
                  isRegisterMode
                    ? 'bg-[#1D2125] text-[#F59E0B] border border-[#F59E0B]/40'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                Criar Cadastro
              </button>
            </div>

            {isRegisterMode ? (
              <>
                <div>
                  <label htmlFor="client-register-name" className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Seu Nome Completo *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3 top-3 sm:top-2.5 text-[#9CA3AF]" />
                    <input
                      id="client-register-name"
                      name="name"
                      type="text"
                      required
                      autoComplete="section-client name"
                      placeholder="Ex: João Pedro Silva"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      className="w-full h-11 sm:h-10 pl-9 pr-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="client-register-whatsapp" className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Celular / WhatsApp com DDD
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-3 sm:top-2.5 text-[#9CA3AF]" />
                    <input
                      id="client-register-whatsapp"
                      name="tel"
                      type="tel"
                      inputMode="tel"
                      autoComplete="section-client tel"
                      placeholder="(21) 99999-9999"
                      value={clientPhone}
                      onChange={(e) => {
                        setClientPhone(formatBrazilPhone(e.target.value));
                        if (errorMsg) {
                          setErrorMsg(null);
                          setErrorAction(null);
                        }
                      }}
                      className="w-full h-11 sm:h-10 pl-9 pr-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="client-register-email" className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    E-mail <span className="text-[#6B7280] font-normal">(ou informe só o celular acima)</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-3 sm:top-2.5 text-[#9CA3AF]" />
                    <input
                      id="client-register-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="section-client email"
                      placeholder="exemplo@gmail.com"
                      value={clientEmail}
                      onChange={(e) => {
                        setClientEmail(e.target.value);
                        if (errorMsg) {
                          setErrorMsg(null);
                          setErrorAction(null);
                        }
                      }}
                      className="w-full h-11 sm:h-10 pl-9 pr-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label htmlFor="client-login-whatsapp" className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                  Celular / WhatsApp ou E-mail *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3 top-3 sm:top-2.5 text-[#9CA3AF]" />
                  <input
                    id="client-login-whatsapp"
                    name="username"
                    type="text"
                    inputMode="text"
                    required
                    autoComplete="section-client username"
                    placeholder="(21) 99999-9999 ou seu@email.com"
                    value={clientPhone}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (/^[\d\s().+-]*$/.test(raw)) {
                        setClientPhone(formatBrazilPhone(raw));
                      } else {
                        setClientPhone(raw);
                      }
                      if (errorMsg) {
                        setErrorMsg(null);
                        setErrorAction(null);
                      }
                    }}
                    className="w-full h-11 sm:h-10 pl-9 pr-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor={isRegisterMode ? 'client-register-password' : 'client-login-password'}
                className="text-[10px] font-bold uppercase text-[#9CA3AF] block"
              >
                {isRegisterMode ? 'Crie sua Senha de Login (mín. 4 dígitos) *' : 'Senha de Acesso *'}
              </label>
              {!isRegisterMode && (
                <a
                  href={buildForgotPasswordWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-bold text-[#FBBF24] hover:underline"
                >
                  Esqueci minha senha
                </a>
              )}
            </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-3 sm:top-2.5 text-[#9CA3AF]" />
                <input
                  id={isRegisterMode ? 'client-register-password' : 'client-login-password'}
                  name={isRegisterMode ? 'new-password' : 'password'}
                  type={showClientPassword ? 'text' : 'password'}
                  required={isRegisterMode}
                  autoComplete={isRegisterMode ? 'section-client new-password' : 'section-client current-password'}
                  placeholder={isRegisterMode ? 'Ex: 1234 ou sua senha' : 'Digite sua senha'}
                  value={clientPassword}
                  onChange={(e) => {
                    setClientPassword(e.target.value);
                    if (errorMsg) {
                      setErrorMsg(null);
                      setErrorAction(null);
                    }
                  }}
                  className="w-full h-11 sm:h-10 pl-9 pr-10 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowClientPassword((prev) => !prev)}
                  className="absolute right-3 top-3 sm:top-2.5 text-[#9CA3AF] hover:text-[#F3F4F6]"
                  tabIndex={-1}
                >
                  {showClientPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isRegisterMode && (
              <div className="p-2.5 rounded-lg bg-[#121314] border border-white/10 text-[#9CA3AF] text-[11px] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#F59E0B]" />
                <span>Cadastro gratuito via celular ou e-mail para agendamentos (Clube VIP é à parte).</span>
              </div>
            )}

            <button
              type="submit"
              disabled={clientBusy}
              className="w-full h-11 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider transition-all shadow-md mt-2 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>
                {clientBusy
                  ? 'Verificando na nuvem...'
                  : isRegisterMode
                  ? 'Concluir Cadastro'
                  : 'Entrar na Minha Conta'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="pt-2 text-center space-y-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  setIsRegisterMode(!isRegisterMode);
                  setErrorMsg(null);
                  setErrorAction(null);
                }}
                className="text-xs text-[#FBBF24] hover:underline"
              >
                {isRegisterMode
                  ? 'Já tem cadastro? Clique para Fazer Login'
                  : 'Ainda não é cadastrado? Clique para Criar Cadastro'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: BARBER LOGIN */}
        {activeTab === 'barber' && (
          <form key="barber-login-form" onSubmit={handleBarberSubmit} className="space-y-4 text-xs">
            <button
              type="button"
              disabled={googleBusy}
              onClick={handleGoogleBarberAuth}
              className="w-full h-11 rounded-xl bg-white hover:bg-gray-100 text-[#0C0D0E] font-black text-xs flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98] disabled:opacity-60"
            >
              <Smartphone className="w-4 h-4 text-[#25D366]" />
              <span>{googleBusy ? 'Conectando...' : 'Entrar com Google (Agenda em Tempo Real)'}</span>
            </button>

            <div>
              <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                Selecione Seu Perfil de Barbeiro *
              </label>
              <div className="space-y-2">
                {barbers.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBarberId(b.id)}
                    className={`p-2.5 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                      selectedBarberId === b.id
                        ? 'bg-[#1D2125] border-[#F59E0B]'
                        : 'bg-[#0C0D0E] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <img
                      src={b.photoUrl}
                      alt={b.name}
                      className="w-9 h-9 rounded-full object-cover border border-[#F59E0B]"
                    />
                    <div className="flex-1">
                      <strong className="text-xs text-[#F3F4F6] block">{b.name}</strong>
                      <span className="text-[10px] text-[#F59E0B] font-mono">{b.nickname} · {b.phone}</span>
                    </div>
                    {selectedBarberId === b.id && (
                      <Check className="w-4 h-4 text-[#F59E0B]" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="barber-login-pin" className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                Senha / PIN de Acesso do Barbeiro *
              </label>
              <input
                id="barber-login-pin"
                name="barber-pin"
                type="password"
                required
                autoComplete="one-time-code"
                value={barberPin}
                onChange={(e) => setBarberPin(e.target.value)}
                placeholder="••••"
                className="w-full h-11 sm:h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-sm font-mono focus:border-[#F59E0B] focus:outline-none text-center tracking-widest"
              />
              <span className="text-[10px] text-[#9CA3AF] mt-1 block text-center">
                Acesso restrito à equipe. Digite o PIN cadastrado no Painel ADM.
              </span>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2"
            >
              <span>Acessar Painel do Barbeiro</span>
              <Scissors className="w-4 h-4" />
            </button>

            <p className="text-[10px] text-[#9CA3AF] text-center leading-relaxed">
              Dica: para receber reservas de outros celulares e liberar/negar horários na nuvem, entre com o botão Google acima ou conecte dentro do painel.
            </p>
          </form>
        )}

        {/* TAB 3: ADMIN LOGIN */}
        {activeTab === 'admin' && (
          <form key="admin-login-form" onSubmit={handleAdminSubmit} className="space-y-3.5 text-xs">
            <div className="p-3 rounded-xl bg-[#1D2125] border border-[#F59E0B]/30 text-xs space-y-1">
              <strong className="text-[#FBBF24] flex items-center gap-1.5 text-xs">
                <Crown className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Acesso Exclusivo do Proprietário</span>
              </strong>
              <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                Área protegida na nuvem. Apenas a conta verificada do proprietário da barbearia tem permissão de acesso.
              </p>
            </div>

            <button
              type="button"
              disabled={googleBusy}
              onClick={handleGoogleAdminAuth}
              className="w-full h-11 rounded-xl bg-white hover:bg-gray-100 text-[#0C0D0E] font-black text-xs flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98] disabled:opacity-60"
            >
              <Crown className="w-4 h-4 text-[#D97706]" />
              <span>{googleBusy ? 'Autenticando...' : 'Entrar com Google (Proprietário)'}</span>
            </button>

            <div className="flex items-center gap-2 text-[10px] text-[#6B7280] uppercase font-bold">
              <div className="h-px flex-1 bg-white/10" />
              <span>ou e-mail e senha</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-login-email" className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block">
                E-mail do Proprietário
              </label>
              <input
                id="admin-login-email"
                name="admin-email"
                type="email"
                required
                autoComplete="section-admin email"
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value)}
                placeholder="seu-email@gmail.com"
                className="w-full h-11 px-3.5 bg-[#0C0D0E] border border-white/10 rounded-xl text-base sm:text-sm text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-login-password" className="text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] block">
                Senha Privada
              </label>
              <input
                id="admin-login-password"
                name="admin-password"
                type="password"
                required
                autoComplete="section-admin current-password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 px-3.5 bg-[#0C0D0E] border border-white/10 rounded-xl text-base sm:text-sm font-mono text-[#F3F4F6] focus:border-[#F59E0B] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={googleBusy}
              className="w-full h-12 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] active:scale-[0.98] text-[#0C0D0E] font-black text-xs uppercase tracking-wider transition-all shadow-lg flex items-center justify-center gap-2 mt-2 disabled:opacity-60"
            >
              <span>{googleBusy ? 'Verificando...' : 'Entrar no Painel ADM'}</span>
              <Crown className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
