import React, { useState } from 'react';
import {
  GraduationCap,
  Clock,
  User,
  Calendar,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  BookOpen,
  Award,
  ShieldCheck,
  X,
  CreditCard,
  QrCode
} from 'lucide-react';
import { Course } from '../types';
import { formatCurrencyBRL } from '../utils/formatters';

interface CoursesScreenProps {
  courses: Course[];
  onOpenAdminCourseEditor?: () => void;
}

export const CoursesScreen: React.FC<CoursesScreenProps> = ({
  courses,
  onOpenAdminCourseEditor
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [selectedCourseModal, setSelectedCourseModal] = useState<Course | null>(null);
  const [enrollmentSuccess, setEnrollmentSuccess] = useState<boolean>(false);
  const [studentName, setStudentName] = useState('Jackson do Carmo Caetano');
  const [studentPhone, setStudentPhone] = useState('(21) 97425-6339');
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'cartao'>('pix');

  const categories = ['todos', 'Cortes & Fade', 'Barba & Visagismo', 'Gestão & Negócios'];

  const filteredCourses = courses.filter((c) => {
    if (selectedCategory === 'todos') return true;
    return c.category === selectedCategory;
  });

  const handleEnroll = (e: React.FormEvent) => {
    e.preventDefault();
    setEnrollmentSuccess(true);
    setTimeout(() => {
      setEnrollmentSuccess(false);
      setSelectedCourseModal(null);
    }, 2800);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Academy Hero Header */}
      <div className="relative rounded-2xl bg-gradient-to-r from-[#151719] via-[#1A1D20] to-[#151719] border border-white/[0.08] p-6 sm:p-8 overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[radial-gradient(ellipse_at_top_right,rgba(245,158,11,0.15),transparent_70%)] pointer-events-none" />

        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-[#F59E0B] text-xs font-bold uppercase tracking-wider">
            <GraduationCap className="w-4 h-4" />
            <span>Imperial Barber Academy · Cursos Presenciais</span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#F3F4F6] tracking-tight">
            Formação Profissional & <br />
            <span className="text-[#F59E0B]">Especialização em Barbearia de Luxo</span>
          </h1>

          <p className="text-sm text-[#9CA3AF] leading-relaxed">
            Aprenda as técnicas cirúrgicas dos nossos barbeiros especializados. Turmas reduzidas com atendimento em modelos reais, certificado oficial e mentoria de carreira.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#d8c3ad]">
            <span className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#F59E0B]" />
              Certificado Internacional de Conclusão
            </span>
            <span>·</span>
            <span className="flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#F59E0B]" />
              Apostila & Material Didático Incluso
            </span>
            <span>·</span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#F59E0B]" />
              Prática em Modelos Reais
            </span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-lg text-xs font-bold capitalize transition-all whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#F59E0B] text-[#0C0D0E] shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                  : 'bg-[#151719] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/[0.06]'
              }`}
            >
              {cat === 'todos' ? 'Todos os Cursos' : cat}
            </button>
          ))}
        </div>

        <span className="text-xs text-[#9CA3AF] font-mono">
          {filteredCourses.length} cursos disponíveis
        </span>
      </div>

      {/* Courses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCourses.map((course) => (
          <div
            key={course.id}
            className="group rounded-2xl bg-[#151719] border border-white/[0.08] hover:border-[#F59E0B]/50 overflow-hidden shadow-xl transition-all duration-300 flex flex-col justify-between"
          >
            <div>
              {/* Course Image Banner */}
              <div className="relative h-48 w-full overflow-hidden bg-black">
                {course.imageFit === 'contain' && (
                  <img
                    src={course.imageUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover blur-md opacity-30 scale-125"
                  />
                )}
                <img
                  src={course.imageUrl}
                  alt={course.title}
                  className={`relative z-10 w-full h-full ${
                    course.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                  } ${
                    course.imagePosition === 'top' ? 'object-top' : course.imagePosition === 'bottom' ? 'object-bottom' : 'object-center'
                  } group-hover:scale-105 transition-transform duration-500`}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=800&q=80';
                  }}
                />
                <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#151719] via-transparent to-black/40 pointer-events-none" />

                <div className="absolute top-3 left-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-[#0C0D0E]/80 backdrop-blur-md text-[#F59E0B] px-2.5 py-1 rounded-md border border-[#F59E0B]/30">
                    {course.category}
                  </span>
                </div>

                <div className="absolute top-3 right-3">
                  <span className="text-[10px] font-bold uppercase bg-black/80 backdrop-blur-md text-[#86efac] px-2 py-1 rounded-md border border-white/10">
                    {course.availableSpots} vagas restantes
                  </span>
                </div>

                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-[#F3F4F6]">
                  <span className="flex items-center gap-1 font-mono text-[11px] bg-black/70 backdrop-blur-sm px-2 py-0.5 rounded">
                    <Clock className="w-3.5 h-3.5 text-[#F59E0B]" />
                    {course.durationHours}h de imersão
                  </span>
                  <span className="font-bold text-[11px] text-[#FBBF24] bg-black/70 backdrop-blur-sm px-2 py-0.5 rounded">
                    {course.level}
                  </span>
                </div>
              </div>

              {/* Course Information */}
              <div className="p-5 space-y-3">
                <h3 className="text-base font-black text-[#F3F4F6] group-hover:text-[#F59E0B] transition-colors leading-snug">
                  {course.title}
                </h3>

                <p className="text-xs text-[#9CA3AF] line-clamp-2 leading-relaxed">
                  {course.description}
                </p>

                <div className="pt-2 border-t border-white/[0.06] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#9CA3AF]">
                    <span className="flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#F59E0B]" />
                      Instrutor:
                    </span>
                    <strong className="text-[#F3F4F6] font-medium">{course.instructor}</strong>
                  </div>

                  <div className="flex items-center justify-between text-[#9CA3AF]">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#F59E0B]" />
                      Início da Turma:
                    </span>
                    <strong className="text-[#FBBF24] font-mono">{course.startDate}</strong>
                  </div>
                </div>

                {/* Program highlights */}
                <div className="pt-2">
                  <span className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1.5">
                    O que você vai dominar:
                  </span>
                  <ul className="space-y-1">
                    {course.syllabus.slice(0, 3).map((item, idx) => (
                      <li key={idx} className="text-[11px] text-[#d8c3ad] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-[#F59E0B] shrink-0" />
                        <span className="truncate">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Price & Action */}
            <div className="p-5 pt-0 border-t border-white/[0.06] mt-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#9CA3AF] block">Investimento</span>
                <strong className="text-lg font-black font-mono text-[#FBBF24]">
                  {formatCurrencyBRL(course.price)}
                </strong>
                <span className="text-[10px] text-[#9CA3AF] block font-mono">em até 10x sem juros</span>
              </div>

              <button
                onClick={() => setSelectedCourseModal(course)}
                className="h-10 px-4 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md transition-all group-hover:shadow-[0_0_15px_rgba(245,158,11,0.3)] shrink-0"
              >
                <span>Ver Detalhes</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Course Enrollment & Syllabus Modal */}
      {selectedCourseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl rounded-2xl bg-[#151719] border border-[#F59E0B]/50 p-5 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
            {enrollmentSuccess && (
              <div className="absolute inset-0 bg-[#151719]/95 backdrop-blur-md z-30 flex flex-col items-center justify-center text-center p-6 space-y-3 animate-in fade-in duration-200">
                <div className="w-16 h-16 rounded-full bg-[#86efac]/20 border border-[#86efac] flex items-center justify-center text-[#86efac]">
                  <CheckCircle2 className="w-8 h-8 stroke-[3]" />
                </div>
                <h3 className="text-xl font-black text-[#F3F4F6]">
                  Pré-Inscrição Confirmada com Sucesso!
                </h3>
                <p className="text-xs text-[#9CA3AF] max-w-md">
                  Parabéns, {studentName}! A equipe da Imperial Academy entrará em contato via WhatsApp ({studentPhone}) com os detalhes do material didático e cronograma de aulas.
                </p>
                <span className="text-[11px] font-mono text-[#F59E0B] bg-[#F59E0B]/10 px-3 py-1 rounded">
                  Vaga Pré-Reservada para {selectedCourseModal.title}
                </span>
              </div>
            )}

            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center text-[#F59E0B]">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#F59E0B]">
                    Inscrição & Grade Curricular
                  </span>
                  <h2 className="text-lg sm:text-xl font-black text-[#F3F4F6]">
                    {selectedCourseModal.title}
                  </h2>
                </div>
              </div>

              <button
                onClick={() => setSelectedCourseModal(null)}
                className="w-8 h-8 rounded-full bg-[#1D2125] text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Details */}
            <div className="space-y-4 text-xs">
              <p className="text-[#9CA3AF] leading-relaxed">
                {selectedCourseModal.description}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-xl bg-[#121314] border border-white/[0.06]">
                <div>
                  <span className="text-[10px] uppercase text-[#9CA3AF] block">Instrutor</span>
                  <strong className="text-[#F3F4F6] font-bold">{selectedCourseModal.instructor}</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#9CA3AF] block">Carga Horária</span>
                  <strong className="text-[#F59E0B] font-mono font-bold">{selectedCourseModal.durationHours} horas</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#9CA3AF] block">Nível</span>
                  <strong className="text-[#86efac] font-bold">{selectedCourseModal.level}</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#9CA3AF] block">Início da Turma</span>
                  <strong className="text-[#FBBF24] font-mono font-bold">{selectedCourseModal.startDate}</strong>
                </div>
              </div>

              {/* Complete Syllabus */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                  Conteúdo Programático Completo
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedCourseModal.syllabus.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-[#151719] border border-white/[0.05] flex items-start gap-2"
                    >
                      <span className="w-5 h-5 rounded bg-[#F59E0B]/20 text-[#F59E0B] font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        0{idx + 1}
                      </span>
                      <span className="text-[11px] text-[#F3F4F6]">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Enrollment Form */}
              <form onSubmit={handleEnroll} className="pt-3 border-t border-white/[0.08] space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                  Preencher Dados da Matrícula
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                      Nome do Aluno
                    </label>
                    <input
                      type="text"
                      required
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      className="w-full h-9 px-3 bg-[#121314] border border-white/10 rounded text-[#F3F4F6] text-xs font-bold focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1">
                      WhatsApp para Confirmação
                    </label>
                    <input
                      type="text"
                      required
                      value={studentPhone}
                      onChange={(e) => setStudentPhone(e.target.value)}
                      className="w-full h-9 px-3 bg-[#121314] border border-white/10 rounded text-[#F3F4F6] text-xs font-mono focus:border-[#F59E0B] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Payment selection */}
                <div>
                  <label className="text-[10px] font-bold uppercase text-[#9CA3AF] block mb-1.5">
                    Forma de Pagamento Preferida
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label
                      onClick={() => setPaymentMethod('pix')}
                      className={`cursor-pointer p-3 rounded-lg border flex items-center gap-2.5 transition-all ${
                        paymentMethod === 'pix'
                          ? 'bg-[#1D2125] border-[#F59E0B] text-[#F3F4F6]'
                          : 'bg-[#121314] border-white/10 text-[#9CA3AF]'
                      }`}
                    >
                      <QrCode className="w-4 h-4 text-[#86efac]" />
                      <div>
                        <strong className="text-xs block">PIX com 5% de Desconto</strong>
                        <span className="text-[10px] text-[#9CA3AF]">Aprovação imediata da vaga</span>
                      </div>
                    </label>

                    <label
                      onClick={() => setPaymentMethod('cartao')}
                      className={`cursor-pointer p-3 rounded-lg border flex items-center gap-2.5 transition-all ${
                        paymentMethod === 'cartao'
                          ? 'bg-[#1D2125] border-[#F59E0B] text-[#F3F4F6]'
                          : 'bg-[#121314] border-white/10 text-[#9CA3AF]'
                      }`}
                    >
                      <CreditCard className="w-4 h-4 text-[#F59E0B]" />
                      <div>
                        <strong className="text-xs block">Cartão de Crédito</strong>
                        <span className="text-[10px] text-[#9CA3AF]">Até 10x sem juros no checkout</span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-white/[0.06]">
                  <div>
                    <span className="text-[10px] text-[#9CA3AF] uppercase block">Total do Curso</span>
                    <strong className="text-xl font-black font-mono text-[#FBBF24]">
                      {formatCurrencyBRL(selectedCourseModal.price)}
                    </strong>
                  </div>

                  <button
                    type="submit"
                    className="h-10 px-6 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#0C0D0E] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Garantir Minha Vaga</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
