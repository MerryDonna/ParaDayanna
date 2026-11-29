import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pencil, Check, X, ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import type { MotionStyle, SlideItem } from '../types';

interface SlideStageProps {
  slides: SlideItem[];
  currentIndex: number;
  intervalSeconds: number;
  autoAdvance: boolean;
  motionStyle: MotionStyle;
  motionIntensity: number;
  isModalOpen: boolean;
  onAdvance: () => void;
  onPrev: () => void;
  onUpdateSlideText: (id: string, title: string, caption: string) => void;
}

export const SlideStage: React.FC<SlideStageProps> = ({
  slides,
  currentIndex,
  intervalSeconds,
  autoAdvance,
  motionStyle,
  motionIntensity,
  isModalOpen,
  onAdvance,
  onPrev,
  onUpdateSlideText,
}) => {
  const currentSlide = slides[currentIndex] || slides[0];
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCaption, setDraftCaption] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState(0);

  const touchStartX = useRef<number | null>(null);
  const touchHandledSwipe = useRef(false);

  const isEditing = editingSlideId === currentSlide?.id;

  // Reset inline editing when changing slide
  useEffect(() => {
    setEditingSlideId(null);
  }, [currentSlide?.id]);

  // Progress bar synced with auto-advance countdown
  useEffect(() => {
    setProgress(0);
    if (!autoAdvance || isModalOpen || isEditing || slides.length <= 1) {
      return;
    }

    const durationMs = Math.max(5, intervalSeconds) * 1000;
    const startTime = performance.now();

    const tick = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const ratio = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(ratio);
    }, 50);

    return () => window.clearInterval(tick);
  }, [currentIndex, intervalSeconds, autoAdvance, isModalOpen, isEditing, slides.length]);

  const startEditing = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentSlide) return;
    setDraftTitle(currentSlide.title);
    setDraftCaption(currentSlide.caption);
    setEditingSlideId(currentSlide.id);
  };

  const saveEdit = (e: React.MouseEvent | React.FormEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!currentSlide) return;
    onUpdateSlideText(currentSlide.id, draftTitle, draftCaption);
    setEditingSlideId(null);
  };

  const cancelEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingSlideId(null);
  };

  const motionClass =
    motionStyle === 'sway-tremor'
      ? 'animate-velada-sway-tremor'
      : motionStyle === 'sway'
        ? 'animate-velada-sway'
        : motionStyle === 'tremor'
          ? 'animate-velada-tremor'
          : 'animate-velada-static';

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchHandledSwipe.current = false;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isEditing || touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    if (Math.abs(diff) > 48) {
      touchHandledSwipe.current = true;
      if (diff < 0) {
        onAdvance();
      } else {
        onPrev();
      }
    }
    touchStartX.current = null;
  };

  const handleStageClick = () => {
    if (isEditing) return;
    if (touchHandledSwipe.current) {
      touchHandledSwipe.current = false;
      return;
    }
    onAdvance();
  };

  if (!currentSlide) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center text-[#F5F4F0]/60">
        No hay imágenes en la galería. Abre el panel de configuración para agregar tus fotos.
      </div>
    );
  }

  return (
    <main className="flex-1 relative flex flex-col items-center justify-center px-3 sm:px-6 pb-4 pt-2 overflow-hidden">
      {/* Interactive Stage Container: Tap/Click anywhere to advance */}
      <div
        onClick={handleStageClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        role="button"
        tabIndex={0}
        aria-label="Toca o haz clic en la imagen para avanzar a la siguiente"
        onKeyDown={(e) => {
          if (isEditing) return;
          if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            onAdvance();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onPrev();
          }
        }}
        style={{ '--motion-amp': motionIntensity } as React.CSSProperties}
        className="group relative w-full max-w-[1340px] flex-1 min-h-[380px] rounded-2xl overflow-hidden bg-[#111114] border border-white/10 shadow-2xl cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[#E5A93C]"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide.id}
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 overflow-hidden"
          >
            {!failedImages[currentSlide.id] ? (
              <img
                src={currentSlide.imageUrl}
                alt={currentSlide.title || 'Fotografía de la galería'}
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [currentSlide.id]: true }))
                }
                className={`w-full h-full object-cover ${motionClass}`}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#191920] to-[#0B0B0E] p-8 text-center">
                <ImageOff className="w-10 h-10 text-[#F5F4F0]/40 mb-3" />
                <p className="font-display text-2xl text-[#F5F4F0]/80">
                  {currentSlide.title || 'Imagen no disponible'}
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Measured Contrast Scrim for WCAG AA Legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/30 to-black/15 pointer-events-none" />

        {/* Subtle Previous / Next Edge Affordances on Desktop */}
        {slides.length > 1 && !isEditing && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              aria-label="Imagen anterior"
              className="hidden sm:flex items-center justify-center absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/45 hover:bg-black/75 text-[#F5F4F0] border border-white/15 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAdvance();
              }}
              aria-label="Imagen siguiente"
              className="hidden sm:flex items-center justify-center absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/45 hover:bg-black/75 text-[#F5F4F0] border border-white/15 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Top-Right Tap Hint */}
        {!isEditing && slides.length > 1 && (
          <div className="absolute top-4 right-4 px-3 py-1.5 rounded-lg bg-black/50 backdrop-blur-sm border border-white/10 text-[12px] text-[#F5F4F0]/80 pointer-events-none">
            Toca o haz clic para avanzar
          </div>
        )}

        {/* Editable Per-Slide Text Overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          {isEditing ? (
            <form
              onSubmit={saveEdit}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl bg-[#111114]/92 backdrop-blur-md border border-white/15 rounded-xl p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#E5A93C]">
                  Editar texto de esta imagen
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs text-[#F5F4F0]/75 hover:bg-white/10 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancelar</span>
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#E5A93C] text-[#08080A] hover:bg-[#EEB854] transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Guardar</span>
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Título de la imagen..."
                autoFocus
                className="w-full px-3 py-2 rounded-lg bg-[#1A1A20] border border-white/15 text-[#F5F4F0] font-display text-2xl focus:outline-none focus:border-[#E5A93C]"
              />
              <textarea
                value={draftCaption}
                onChange={(e) => setDraftCaption(e.target.value)}
                placeholder="Descripción, frase o dedicatoria para esta imagen..."
                rows={2}
                className="w-full px-3 py-2 rounded-lg bg-[#1A1A20] border border-white/15 text-sm text-[#F5F4F0]/90 resize-none focus:outline-none focus:border-[#E5A93C]"
              />
            </form>
          ) : (
            <>
              <div className="max-w-2xl space-y-1.5">
                <h1
                  className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#F5F4F0] leading-[1.08]"
                  style={{ textWrap: 'balance' }}
                >
                  {currentSlide.title || 'Sin título'}
                </h1>
                {currentSlide.caption && (
                  <p className="text-sm sm:text-base text-[#F5F4F0]/85 leading-relaxed max-w-xl whitespace-pre-line">
                    {currentSlide.caption}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={startEditing}
                className="self-start sm:self-end inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-black/65 hover:bg-black/85 text-xs font-medium text-[#F5F4F0] border border-white/15 backdrop-blur-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A93C]"
              >
                <Pencil className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>Editar texto</span>
              </button>
            </>
          )}
        </div>

        {/* Auto-Advance Progress Line */}
        <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/10 pointer-events-none">
          <div
            className="h-full bg-[#E5A93C] transition-[width] duration-75 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </main>
  );
};
