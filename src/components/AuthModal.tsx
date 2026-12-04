import React, { useState } from 'react';
import { Crown, Scissors, ShieldCheck, X, Check, ArrowRight, Lock, Phone, Mail, User, Sparkles, Eye, EyeOff, Smartphone } from 'lucide-react';
import { Barber, ClientUser, AuthModalMode } from '../types';
import { MASTER_BARBERS } from '../data/barberData';
import { phonesMatch } from '../utils/vipValidation';
import { formatBrazilPhone } from '../utils/formatters';
import { signInWithEmail, signInWithGoogle, signOutFirebase } from '../firebase';
import { findClientCloudProfile, isBootstrappedAdminEmail, upsertClientProfileInCloud } from '../services/firestoreSync';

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
  contextHint = null
}) => {
  const [activeTab, setActiveTab] = useState<'client' | 'barber' | 'admin'>(() => {
    if (initialMode === 'admin-login') return 'admin';
    if (initialMode === 'barber-login') return 'barber';
    return 'client';
  });

  const [isRegisterMode, setIsRegisterMode] = useState<boolean>(initialMode === 'client-register');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorAction, setErrorAction] = useState<'complete-register' | 'reset-password' | null>(null);
  const [googleBusy, setGoogleBusy] = useState<boolean>(false);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<{
    uid: string;
    name: string;
    email: string;
  } | null>(null);

  // Client Form State
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPassword, setClientPassword] = useState('');
  const [showClientPassword, setShowClientPassword] = useState(false);
  const [showOptionalFields, setShowOptionalFields] = useState(false);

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

  const handleGoogleClientAuth = async () => {
    setErrorMsg(null);
    setErrorAction(null);
    setGoogleBusy(true);
    try {
      const cred = await signInWithGoogle();
      const fbUser = cred.user;
      const fbEmail = (fbUser.email || '').trim().toLowerCase();

      // Search Firestore clients/{uid}, ownerUid query, and past appointments before prompting
      const cloudProfile = await findClientCloudProfile(fbUser.uid, fbEmail, fbUser.displayName);
      if (cloudProfile) {
        await upsertClientProfileInCloud(cloudProfile, barbers);
        onClientLogin(cloudProfile);
        onClose();
        return;
      }

      // Check already loaded registeredClients by email
      const localMatch = registeredClients.find(
        (c) => c.email && fbEmail && c.email.trim().toLowerCase() === fbEmail && c.phone.replace(/\D/g, '').length >= 8
      );
      if (localMatch) {
        const syncedLocal: ClientUser = { ...localMatch, id: fbUser.uid, email: fbEmail };
        await upsertClientProfileInCloud(syncedLocal, barbers);
        onClientLogin(syncedLocal);
        onClose();
        return;
      }

      // Ask only once for WhatsApp to complete cloud profile
      setPendingGoogleUser({
        uid: fbUser.uid,
        name: fbUser.displayName || '',
        email: fbEmail,
      });
      setClientName(fbUser.displayName || '');
      setClientEmail(fbEmail);
      setIsRegisterMode(true);
    } catch (err) {
      setErrorMsg(formatGoogleAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGoogleBarberAuth = async () => {
    setErrorMsg(null);
    setGoogleBusy(true);
    try {
      const cred = await signInWithGoogle();
      const fbEmail = (cred.user.email || '').trim().toLowerCase();
      const matchedBarber =
        barbers.find((b) => (b.email || '').trim().toLowerCase() === fbEmail) ||
        (isBootstrappedAdminEmail(fbEmail) ? barbers.find((b) => b.id === selectedBarberId) || barbers[0] : undefined);

      if (!matchedBarber) {
        setErrorMsg(`O e-mail ${fbEmail} ainda não está vinculado a nenhum barbeiro. Peça ao Dono para adicionar seu Gmail em ADM -> Barbeiros, ou entre com seu PIN abaixo.`);
        return;
      }

      onBarberLogin(matchedBarber);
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

  const handleClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setErrorAction(null);

    if (pendingGoogleUser) {
      const cleanName = (clientName || pendingGoogleUser.name).trim();
      const cleanPhoneDigits = clientPhone.replace(/\D/g, '');
      if (cleanName.length < 2 || cleanPhoneDigits.length < 8) {
        setErrorMsg('Informe seu nome e WhatsApp com DDD para concluir seu acesso na nuvem.');
        return;
      }
      setGoogleBusy(true);
      try {
        const newGoogleClient: ClientUser = {
          id: pendingGoogleUser.uid,
          name: cleanName,
          email: pendingGoogleUser.email,
          phone: formatBrazilPhone(clientPhone) || clientPhone.trim(),
          memberCode: `IMP-${Math.floor(1000 + Math.random() * 9000)}`,
          tier: 'Cliente Cadastrado',
          points: 0,
          joinedDate: new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date()),
        };
        const cloudRes = await upsertClientProfileInCloud(newGoogleClient, barbers);
        if (!cloudRes.ok) {
          setErrorMsg('Não foi possível salvar seu cadastro na nuvem agora. Verifique sua conexão e tente novamente.');
          return;
        }
        setPendingGoogleUser(null);
        onClientLogin(newGoogleClient);
        onClose();
      } finally {
        setGoogleBusy(false);
      }
      return;
    }

    if (isRegisterMode) {
      const cleanName = clientName.trim();
      const rawPhone = clientPhone.trim();
      const cleanPhoneDigits = rawPhone.replace(/\D/g, '');
      const cleanPass = clientPassword.trim();
      if (cleanName.length < 2 || rawPhone.includes('@') || cleanPhoneDigits.length < 8) {
        setErrorMsg('Por favor, informe seu nome completo e um WhatsApp válido com DDD (somente números).');
        return;
      }
      if (cleanPass.length < 4) {
        setErrorMsg('Crie uma senha de acesso com pelo menos 4 caracteres para poder entrar depois.');
        return;
      }

      const existingByPhone = registeredClients.find((c) => phonesMatch(c.phone, rawPhone));
      if (existingByPhone) {
        const updatedExisting: ClientUser = {
          ...existingByPhone,
          name: cleanName,
          phone: formatBrazilPhone(rawPhone) || rawPhone,
          email: clientEmail.trim() || existingByPhone.email,
          password: cleanPass
        };
        onClientLogin(updatedExisting);
        setClientPassword('');
        onClose();
        return;
      }

      const newUser: ClientUser = {
        id: `usr-${Date.now()}`,
        name: cleanName,
        email: clientEmail.trim(),
        phone: formatBrazilPhone(rawPhone) || rawPhone,
        password: cleanPass,
        memberCode: `IMP-${Math.floor(1000 + Math.random() * 9000)}`,
        tier: 'Cliente Cadastrado',
        points: 0,
        joinedDate: new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date())
      };
      onClientLogin(newUser);
      setClientPassword('');
      onClose();
    } else {
      const rawIdentifier = clientPhone.trim();
      const isEmailAttempt = rawIdentifier.includes('@');
      const cleanPhone = isEmailAttempt ? '' : rawIdentifier;
      const cleanEmail = isEmailAttempt ? rawIdentifier.toLowerCase() : clientEmail.trim().toLowerCase();
      const cleanPass = clientPassword.trim();

      if (!cleanPhone && !cleanEmail) {
        setErrorMsg('Digite seu WhatsApp com DDD ou E-mail cadastrado para entrar.');
        return;
      }

      if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 8) {
        setErrorMsg('Digite o número completo do WhatsApp com DDD (ex: 21 99999-9999).');
        return;
      }

      const matched = registeredClients.find(
        (c) =>
          (cleanPhone && phonesMatch(c.phone, cleanPhone)) ||
          (cleanEmail && c.email && c.email.trim().toLowerCase() === cleanEmail)
      );

      if (!matched) {
        setErrorMsg(
          'Se você já se cadastrou pelo Google em outro celular, toque em "Continuar com Google" acima que seu nome e WhatsApp entram automaticamente. Senão, conclua o cadastro rápido abaixo.'
        );
        setErrorAction('complete-register');
        return;
      }

      if (matched.password) {
        if (!cleanPass) {
          setErrorMsg('Digite sua senha de acesso para entrar.');
          return;
        }
        if (cleanPass !== matched.password) {
          setErrorMsg('Senha incorreta para este WhatsApp neste navegador.');
          setErrorAction('reset-password');
          return;
        }
        onClientLogin(matched);
      } else {
        const updatedMatched = cleanPass.length >= 4 ? { ...matched, password: cleanPass } : matched;
        onClientLogin(updatedMatched);
      }

      setClientPassword('');
      onClose();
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
            {activeTab === 'client' && errorAction === 'reset-password' && (
              <button
                type="button"
                onClick={() => {
                  setIsRegisterMode(true);
                  setClientPassword('');
                  setErrorMsg(null);
                  setErrorAction(null);
                }}
                className="w-full py-2 px-3 rounded-lg bg-[#F59E0B]/20 hover:bg-[#F59E0B]/30 border border-[#F59E0B]/50 text-[#FDE68A] font-bold text-[11px] transition-all"
              >
                Esqueceu a senha? Criar nova senha para este WhatsApp →
              </button>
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

        {/* TAB 1: CLIENT LOGIN & REGISTRATION */}
        {activeTab === 'client' && (
          <form
            key={pendingGoogleUser ? 'client-google-complete' : isRegisterMode ? 'client-register-form' : 'client-login-form'}
            onSubmit={handleClientSubmit}
            className="space-y-3 text-xs"
          >
            {pendingGoogleUser ? (
              <div className="space-y-3 p-3.5 rounded-xl bg-[#111913] border border-[#25D366]/35">
                <div className="flex items-center gap-2 text-[#86efac] font-bold">
                  <Sparkles className="w-4 h-4 text-[#25D366]" />
                  <span>Google conectado ({pendingGoogleUser.email})</span>
                </div>
                <p className="text-[11px] text-[#A7F3D0]/80">
                  Informe seu WhatsApp abaixo para concluir seu cadastro na nuvem e sincronizar seus horários em todos os celulares.
                </p>
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    Seu Nome Completo *
                  </label>
                  <input
                    id="client-google-name"
                    name="name"
                    type="text"
                    required
                    autoComplete="section-client name"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full h-10 px-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                    WhatsApp com DDD *
                  </label>
                  <input
                    id="client-google-whatsapp"
                    name="tel"
                    type="tel"
                    inputMode="tel"
                    required
                    autoFocus
                    autoComplete="section-client tel"
                    placeholder="(21) 99999-9999"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(formatBrazilPhone(e.target.value))}
                    className="w-full h-11 px-3 bg-[#0C0D0E] border border-[#F59E0B]/40 rounded-lg text-[#F3F4F6] text-base sm:text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={googleBusy}
                  className="w-full h-11 rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#0C0D0E] font-black text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <span>{googleBusy ? 'Salvando na Nuvem...' : 'Concluir e Sincronizar'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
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

                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={handleGoogleClientAuth}
                  className="w-full h-11 rounded-xl bg-white hover:bg-gray-100 text-[#0C0D0E] font-black text-xs flex items-center justify-center gap-2.5 shadow-lg transition-all active:scale-[0.98] disabled:opacity-60"
                >
                  <Smartphone className="w-4 h-4 text-[#D97706]" />
                  <span>{googleBusy ? 'Conectando Google...' : 'Continuar com Google (Sincroniza Celulares)'}</span>
                </button>

                <div className="flex items-center gap-2 text-[10px] text-[#6B7280] uppercase font-bold">
                  <div className="h-px flex-1 bg-white/10" />
                  <span>ou com WhatsApp e senha</span>
                  <div className="h-px flex-1 bg-white/10" />
                </div>

                {isRegisterMode && (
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
                )}

                <div>
                  <label
                    htmlFor={isRegisterMode ? 'client-register-whatsapp' : 'client-login-whatsapp'}
                    className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1"
                  >
                    {isRegisterMode ? 'WhatsApp com DDD *' : 'WhatsApp com DDD (ou E-mail) *'}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-3 sm:top-2.5 text-[#9CA3AF]" />
                    <input
                      id={isRegisterMode ? 'client-register-whatsapp' : 'client-login-whatsapp'}
                      name="username"
                      type="tel"
                      inputMode="tel"
                      required
                      autoComplete="section-client username"
                      placeholder="(21) 99999-9999"
                      value={clientPhone}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (!isRegisterMode && raw.includes('@')) {
                          setClientPhone(raw);
                        } else {
                          setClientPhone(formatBrazilPhone(raw));
                        }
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
                  <label
                    htmlFor={isRegisterMode ? 'client-register-password' : 'client-login-password'}
                    className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1"
                  >
                    {isRegisterMode ? 'Crie sua Senha de Login (mín. 4 dígitos) *' : 'Senha de Acesso (se já cadastrada)'}
                  </label>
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
                  {!isRegisterMode && (
                    <p className="text-[10px] text-[#9CA3AF] mt-1">
                      O login com WhatsApp fica salvo neste navegador. Para sincronizar em qualquer celular ou navegador, use <strong className="text-white">Continuar com Google</strong> acima.
                    </p>
                  )}
                </div>

                {isRegisterMode && (
                  showOptionalFields ? (
                    <div className="space-y-3 pt-0.5">
                      <div>
                        <label htmlFor="client-register-optional-email" className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                          E-mail de contato (opcional)
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 absolute left-3 top-3 sm:top-2.5 text-[#9CA3AF]" />
                          <input
                            id="client-register-optional-email"
                            name="contact_email"
                            type="text"
                            inputMode="email"
                            autoComplete="off"
                            placeholder="exemplo@gmail.com"
                            value={clientEmail}
                            onChange={(e) => setClientEmail(e.target.value)}
                            className="w-full h-11 sm:h-9 pl-9 pr-3 bg-[#0C0D0E] border border-white/10 rounded-lg text-[#F3F4F6] text-base sm:text-xs focus:border-[#F59E0B] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowOptionalFields(true)}
                      className="text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] underline block"
                    >
                      + Adicionar e-mail (opcional)
                    </button>
                  )
                )}

                {isRegisterMode && (
                  <div className="p-2.5 rounded-lg bg-[#121314] border border-white/10 text-[#9CA3AF] text-[11px] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-[#F59E0B]" />
                    <span>Cadastro gratuito para agendamentos. Planos do Clube VIP são assinaturas pagas à parte.</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full h-11 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-black text-xs uppercase tracking-wider transition-all shadow-md mt-2 flex items-center justify-center gap-2"
                >
                  <span>{isRegisterMode ? 'Concluir Cadastro Rápido' : 'Entrar na Minha Conta'}</span>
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
              </>
            )}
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
