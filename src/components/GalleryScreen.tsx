import React, { useState } from 'react';
import { Sparkles, Heart, Bookmark, Calendar, PlusCircle, ArrowLeftRight, X, Upload, Check, Flame, Scissors, ShoppingBag, Eye, ShieldCheck, Lock } from 'lucide-react';
import { GalleryItem, UserRole, Barber } from '../types';
import { MASTER_BARBERS } from '../data/barberData';
import { compressImageFileToDataUrl } from '../utils/imageCompress';

interface GalleryScreenProps {
  galleryItems: GalleryItem[];
  onAddGalleryItem: (item: GalleryItem) => void;
  onBookWithStyle: (styleTitle: string, barberName?: string) => void;
  userRole?: UserRole;
  loggedBarber?: Barber | null;
  barbers?: Barber[];
}

export const GalleryScreen: React.FC<GalleryScreenProps> = ({
  galleryItems,
  onAddGalleryItem,
  onBookWithStyle,
  userRole = 'client',
  loggedBarber = null,
  barbers = MASTER_BARBERS
}) => {
  // Access Control: ONLY Admins and Master Barbers can publish works to the gallery
  const canPublish = userRole === 'admin' || userRole === 'barber' || !!loggedBarber;

  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [activeBeforeId, setActiveBeforeId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [items, setItems] = useState<GalleryItem[]>(galleryItems);

  // New Item Form State (defaulting to logged barber if available)
  const [newTitle, setNewTitle] = useState('');
  const [newBarber, setNewBarber] = useState(loggedBarber?.name || (barbers[0]?.name || 'NEM BARBEIRO'));
  const [newTechnique, setNewTechnique] = useState('');
  const [newCategory, setNewCategory] = useState<'fade' | 'barba' | 'classico' | 'freestyle' | 'produtos'>('fade');
  const [newDesc, setNewDesc] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newBeforeUrl, setNewBeforeUrl] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');

  // Sync props if changed
  React.useEffect(() => {
    setItems(galleryItems);
  }, [galleryItems]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleToggleLike = (id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const isLiked = !item.userLiked;
          return {
            ...item,
            userLiked: isLiked,
            likesCount: item.likesCount + (isLiked ? 1 : -1)
          };
        }
        return item;
      })
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, isBefore = false) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const dataUrl = await compressImageFileToDataUrl(file, { maxWidth: 800, maxHeight: 800, quality: 0.7 });
        if (isBefore) {
          setNewBeforeUrl(dataUrl);
        } else {
          setNewImageUrl(dataUrl);
        }
      } catch {
        showToast('Não foi possível ler a imagem selecionada.');
      }
    }
  };

  const handlePublishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPublish) {
      showToast('Apenas administradores e barbeiros têm permissão para publicar fotos.');
      setIsUploadModalOpen(false);
      return;
    }
    if (!newTitle) {
      showToast('Por favor informe o título do corte ou serviço.');
      return;
    }

    const createdItem: GalleryItem = {
      id: `gal-custom-${Date.now()}`,
      title: newTitle,
      category: newCategory,
      barberName: loggedBarber?.name || newBarber,
      technique: newTechnique || 'Técnica Exclusiva Imperial',
      description: newDesc || 'Trabalho de precisão realizado no atelier com finalização premium.',
      imageUrl: newImageUrl || 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=800&q=80',
      beforeImageUrl: newBeforeUrl || undefined,
      likesCount: 1,
      userLiked: true,
      tags: [newCategory === 'fade' ? 'Fade' : newCategory === 'barba' ? 'Barba' : 'Exclusivo', 'Novo'],
      clientName: newClientName.trim() || undefined,
      clientPhone: newClientPhone.trim() || undefined
    };

    onAddGalleryItem(createdItem);
    setItems((prev) => [createdItem, ...prev]);
    setIsUploadModalOpen(false);

    // Reset Form
    setNewTitle('');
    setNewTechnique('');
    setNewDesc('');
    setNewImageUrl('');
    setNewBeforeUrl('');
    setNewClientName('');
    setNewClientPhone('');

    showToast('Corte publicado na Galeria com sucesso!');
  };

  const filteredItems = items.filter((item) => {
    if (selectedCategory === 'todos') return true;
    return item.category === selectedCategory;
  });

  const weekHighlight = items.find((i) => i.isWeekHighlight) || items[0];

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 pb-14 relative">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-[#F59E0B] text-[#0C0D0E] rounded-full shadow-2xl flex items-center gap-2 font-bold text-xs animate-in fade-in slide-in-from-top-4 duration-200">
          <Bookmark className="w-4 h-4 fill-current" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header with Title and "Publicar Corte" Button (ONLY visible to Admin and Barbers) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.06] pb-4">
        <div>
          <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#F59E0B] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Portfólio de Trabalhos Realizados
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#F3F4F6] mt-0.5">
            Galeria & Inspiração
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Veja as transformações reais dos nossos clientes, técnicas antes/depois e salve sua referência.
          </p>
        </div>

        {canPublish && (
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="h-10 px-4 rounded-md bg-[#1D2125] hover:bg-[#252a30] text-[#F59E0B] border border-[#F59E0B]/30 hover:border-[#F59E0B] text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all self-start sm:self-auto shadow-md"
            title="Acesso exclusivo para equipe e administrador"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Publicar Trabalho ({userRole === 'admin' ? 'ADM' : 'Barbeiro'})</span>
          </button>
        )}
      </div>

      {/* Destaque: Corte da Semana (Hero Card with Amber Illumination) */}
      {weekHighlight && selectedCategory === 'todos' && (
        <div className="relative rounded-2xl bg-[#151719] border border-[#F59E0B]/40 overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[radial-gradient(ellipse_at_top_right,rgba(245,158,11,0.2),transparent_70%)] pointer-events-none" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 md:p-8 items-center">
            {/* Image Preview with Interactive Compare or Badges */}
            <div className="relative rounded-xl overflow-hidden aspect-[4/4] bg-[#121314] border border-white/[0.08] group">
              <img
                src={
                  activeBeforeId === weekHighlight.id && weekHighlight.beforeImageUrl
                    ? weekHighlight.beforeImageUrl
                    : weekHighlight.imageUrl
                }
                alt={weekHighlight.title}
                className={`w-full h-full ${
                  weekHighlight.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                } ${
                  weekHighlight.imagePosition === 'top'
                    ? 'object-top'
                    : weekHighlight.imagePosition === 'bottom'
                    ? 'object-bottom'
                    : 'object-center'
                } transition-transform duration-500 group-hover:scale-105`}
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

              {/* Floating Badges */}
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-[#F59E0B] text-[#0C0D0E] px-2.5 py-1 rounded-sm shadow-md flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  Corte da Semana
                </span>
                {weekHighlight.isTrending && (
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-black/60 backdrop-blur-md text-[#FBBF24] px-2 py-1 rounded-sm border border-white/10">
                    Em Alta
                  </span>
                )}
              </div>

              {/* Like Button */}
              <button
                onClick={() => handleToggleLike(weekHighlight.id)}
                className="absolute top-3 right-3 h-8 px-2.5 rounded-full bg-black/60 backdrop-blur-md text-[#F3F4F6] flex items-center gap-1.5 text-xs font-mono font-bold hover:bg-black/80 transition-colors"
              >
                <Heart className={`w-3.5 h-3.5 ${weekHighlight.userLiked ? 'text-[#ffb4ab] fill-[#ffb4ab]' : 'text-white'}`} />
                <span>{weekHighlight.likesCount}</span>
              </button>

              {/* Hold to Compare Before & After */}
              {weekHighlight.beforeImageUrl && (
                <button
                  onMouseDown={() => setActiveBeforeId(weekHighlight.id)}
                  onMouseUp={() => setActiveBeforeId(null)}
                  onTouchStart={() => setActiveBeforeId(weekHighlight.id)}
                  onTouchEnd={() => setActiveBeforeId(null)}
                  className="absolute bottom-3 left-3 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-full text-xs text-[#F3F4F6] flex items-center gap-1.5 border border-white/10 active:bg-[#F59E0B] active:text-[#0C0D0E] transition-all select-none"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Segure para ver Antes</span>
                </button>
              )}
            </div>

            {/* Info and Booking CTA */}
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F59E0B]">
                  Barbeiro: {weekHighlight.barberName}
                </span>
                <h2 className="text-2xl md:text-3xl font-black text-[#F3F4F6] tracking-tight">
                  {weekHighlight.title}
                </h2>
                <span className="text-xs font-semibold text-[#d8c3ad] block font-mono">
                  {weekHighlight.technique}
                </span>
              </div>

              <p className="text-sm text-[#9CA3AF] leading-relaxed">
                {weekHighlight.description}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {weekHighlight.tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-semibold uppercase tracking-wider text-[#d8c3ad] bg-[#1D2125] border border-white/[0.08] px-2.5 py-1 rounded-sm"
                  >
                    #{tag}
                  </span>
                ))}
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex items-center gap-3">
                <button
                  onClick={() => showToast(`Referência "${weekHighlight.title}" salva!`)}
                  className="h-11 px-4 rounded-md bg-[#1D2125] hover:bg-[#25282c] text-[#F3F4F6] text-xs font-semibold flex items-center gap-1.5 border border-white/10 transition-colors"
                >
                  <Bookmark className="w-4 h-4 text-[#F59E0B]" />
                  <span>Salvar Look</span>
                </button>

                <button
                  onClick={() => onBookWithStyle(weekHighlight.title, weekHighlight.barberName)}
                  className="flex-1 h-11 px-5 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg active:scale-[0.98]"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Quero Este Estilo</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'todos', label: 'Todos os Trabalhos' },
          { id: 'fade', label: 'Fade & Degradê' },
          { id: 'barba', label: 'Barba & Rituais' },
          { id: 'classico', label: 'Pompadour Clássico' },
          { id: 'freestyle', label: 'Freestyle & Riscos' },
          { id: 'produtos', label: 'Linha de Produtos' }
        ].map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 ${
              selectedCategory === cat.id
                ? 'bg-[#F59E0B] text-[#0C0D0E] font-bold shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                : 'bg-[#151719] hover:bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/[0.06]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Gallery Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredItems.map((item) => {
          const isShowingBefore = activeBeforeId === item.id && !!item.beforeImageUrl;
          return (
            <div
              key={item.id}
              className="group bg-[#151719] border border-white/[0.07] hover:border-[#F59E0B]/30 rounded-xl overflow-hidden shadow-xl flex flex-col justify-between transition-all duration-300"
            >
              <div>
                {/* Image Box */}
                <div className="relative aspect-[4/4] overflow-hidden bg-[#121314]">
                  <img
                    src={isShowingBefore ? item.beforeImageUrl : item.imageUrl}
                    alt={item.title}
                    className={`w-full h-full ${
                      item.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                    } ${
                      item.imagePosition === 'top'
                        ? 'object-top'
                        : item.imagePosition === 'bottom'
                        ? 'object-bottom'
                        : 'object-center'
                    } transition-transform duration-500 group-hover:scale-105`}
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                  {/* Top Badges */}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-black/70 backdrop-blur-md text-[#F59E0B] px-2 py-0.5 rounded-sm border border-[#F59E0B]/20">
                      {item.category === 'fade' ? 'Fade' : item.category === 'barba' ? 'Barba' : item.category === 'classico' ? 'Clássico' : item.category === 'freestyle' ? 'Hair Tattoo' : 'Produto'}
                    </span>
                    {item.isTrending && !isShowingBefore && (
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-[#142318]/90 text-[#86efac] px-2 py-0.5 rounded-sm border border-[#25D366]/30">
                        Em Alta
                      </span>
                    )}
                    {isShowingBefore && (
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-[#93000a] text-white px-2 py-0.5 rounded-sm">
                        Foto Antes
                      </span>
                    )}
                  </div>

                  {/* Like Button */}
                  <button
                    onClick={() => handleToggleLike(item.id)}
                    className="absolute top-2.5 right-2.5 h-7 px-2 rounded-full bg-black/60 backdrop-blur-md text-[#F3F4F6] flex items-center gap-1 text-[11px] font-mono font-bold hover:bg-black/80 transition-colors"
                  >
                    <Heart className={`w-3 h-3 ${item.userLiked ? 'text-[#ffb4ab] fill-[#ffb4ab]' : 'text-white'}`} />
                    <span>{item.likesCount}</span>
                  </button>

                  {/* Hold to Compare Before & After */}
                  {item.beforeImageUrl && (
                    <button
                      onMouseDown={() => setActiveBeforeId(item.id)}
                      onMouseUp={() => setActiveBeforeId(null)}
                      onTouchStart={() => setActiveBeforeId(item.id)}
                      onTouchEnd={() => setActiveBeforeId(null)}
                      className="absolute bottom-2.5 left-2.5 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-full text-[10px] text-[#F3F4F6] flex items-center gap-1 border border-white/10 active:bg-[#F59E0B] active:text-[#0C0D0E] transition-all select-none"
                    >
                      <ArrowLeftRight className="w-3 h-3 text-[#F59E0B]" />
                      <span>Segure p/ Antes</span>
                    </button>
                  )}
                </div>

                {/* Details */}
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#F59E0B] font-semibold uppercase truncate">
                      {item.technique}
                    </span>
                    <span className="text-[#9CA3AF] shrink-0 font-mono">
                      {item.barberName.split(' ')[0]}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-[#F3F4F6] leading-snug">
                      {item.title}
                    </h3>
                    {item.price && item.price > 0 && (
                      <span className="text-xs font-mono font-bold text-[#FBBF24] shrink-0">
                        R$ {item.price.toFixed(2).replace('.', ',')}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#9CA3AF] line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>

              {/* Card Actions */}
              <div className="p-4 pt-2 border-t border-white/[0.05] grid grid-cols-2 gap-2">
                <button
                  onClick={() => showToast(`Look "${item.title}" salvo!`)}
                  className="h-9 rounded-md bg-[#1D2125] hover:bg-[#25282c] text-[#F3F4F6] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-white/10"
                >
                  <Bookmark className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span>Salvar</span>
                </button>

                <button
                  onClick={() => onBookWithStyle(item.title, item.barberName)}
                  className="h-9 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition-all active:scale-95 shadow-md"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Quero Este</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Publicar Novo Corte / Trabalho (Restrito a Barbeiros e ADM) */}
      {isUploadModalOpen && canPublish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-2xl bg-[#151719] border border-[#F59E0B]/40 p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/20 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B]">
                  <PlusCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                    <span>Publicar Trabalho na Galeria</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40 uppercase font-black">
                      {userRole === 'admin' ? 'Painel ADM' : 'Barbeiro'}
                    </span>
                  </h3>
                  <span className="text-[10px] text-[#9CA3AF]">Apenas equipe autorizada pode postar trabalhos</span>
                </div>
              </div>
              <button
                onClick={() => setIsUploadModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePublishSubmit} className="space-y-4 text-xs">
              {/* Photo Upload Area */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1.5">
                  Foto Principal do Resultado (Depois)
                </label>
                <div className="w-full h-36 rounded-xl bg-[#0C0D0E] border-2 border-dashed border-white/15 hover:border-[#F59E0B]/50 flex flex-col items-center justify-center gap-2 p-3 text-center cursor-pointer relative overflow-hidden">
                  {newImageUrl ? (
                    <img src={newImageUrl} alt="Preview" className="w-full h-full object-cover rounded-lg" />
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-[#F59E0B]" />
                      <span className="font-semibold text-[#F3F4F6]">Clique para carregar foto</span>
                      <span className="text-[10px] text-[#9CA3AF]">JPG, PNG ou arquivo do dispositivo</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, false)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-[10px] text-[#9CA3AF]">Ou cole a URL da imagem:</span>
                  <input
                    type="url"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 h-7 px-2 bg-[#121314] border border-white/10 rounded text-xs text-[#F3F4F6]"
                  />
                </div>
              </div>

              {/* Optional Before Photo */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1.5">
                  Foto Antes (Opcional para comparação)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, true)}
                    className="text-xs text-[#9CA3AF] file:mr-2 file:py-1 file:px-3 file:rounded file:border-0 file:bg-[#1D2125] file:text-[#F59E0B] file:text-xs"
                  />
                  {newBeforeUrl && <span className="text-[#FBBF24] text-[10px]">Foto Antes carregada</span>}
                </div>
              </div>

              {/* Title & Barber */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                    Nome do Corte / Serviço *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Ex: Taper Fade com Risca"
                    className="w-full h-10 px-3 bg-[#121314] border border-white/10 rounded-md text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                    Barbeiro Responsável
                  </label>
                  {loggedBarber ? (
                    <div className="w-full h-10 px-3 bg-[#121314] border border-[#F59E0B]/30 rounded-md text-[#FBBF24] text-xs font-bold flex items-center justify-between">
                      <span>{loggedBarber.name}</span>
                      <span className="text-[9px] text-[#9CA3AF] bg-white/5 px-2 py-0.5 rounded">Logado</span>
                    </div>
                  ) : (
                    <select
                      value={newBarber}
                      onChange={(e) => setNewBarber(e.target.value)}
                      className="w-full h-10 px-3 bg-[#121314] border border-white/10 rounded-md text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                    >
                      {barbers.map((b) => (
                        <option key={b.id} value={b.name}>{b.name}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Technique & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                    Técnica Utilizada
                  </label>
                  <input
                    type="text"
                    value={newTechnique}
                    onChange={(e) => setNewTechnique(e.target.value)}
                    placeholder="Ex: Navalha Japonesa + Tesoura 7 pol"
                    className="w-full h-10 px-3 bg-[#121314] border border-white/10 rounded-md text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                    Categoria
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as any)}
                    className="w-full h-10 px-3 bg-[#121314] border border-white/10 rounded-md text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                  >
                    <option value="fade">Fade & Degradê</option>
                    <option value="barba">Barba & Rituais</option>
                    <option value="classico">Pompadour Clássico</option>
                    <option value="freestyle">Freestyle & Riscos</option>
                    <option value="produtos">Linha de Produtos</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                    Cliente Atendido (opcional)
                  </label>
                  <input
                    type="text"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Nome do cliente (envia p/ Perfil)"
                    className="w-full h-10 px-3 bg-[#121314] border border-white/10 rounded-md text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                    WhatsApp do Cliente (opcional)
                  </label>
                  <input
                    type="tel"
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                    placeholder="(21) 99999-9999"
                    className="w-full h-10 px-3 bg-[#121314] border border-white/10 rounded-md text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF] block mb-1">
                  Descrição & Detalhes
                </label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Produtos finalizadores, toalha quente, textura e detalhes..."
                  className="w-full p-2.5 bg-[#121314] border border-white/10 rounded-md text-[#F3F4F6] text-xs focus:border-[#F59E0B] focus:outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-11 px-6 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Publicar no Atelier</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
