import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  ImagePlus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Music,
  Play,
  Pause,
  SkipForward,
  Volume2,
  Sliders,
  Images,
  Sparkles,
  Check,
  Download,
  Upload,
} from 'lucide-react';
import type { AudioTrackItem, GallerySettings, MotionStyle, SlideItem } from '../types';
import { formatTime, readAudioDuration, readFileAsDataURL } from '../utils/storage';

type DrawerTab = 'slides' | 'timing' | 'music';

interface StudioDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  slides: SlideItem[];
  currentIndex: number;
  onSelectSlide: (idx: number) => void;
  onAddSlides: (newSlides: SlideItem[]) => void;
  onUpdateSlide: (id: string, title: string, caption: string) => void;
  onMoveSlide: (index: number, direction: -1 | 1) => void;
  onDeleteSlide: (id: string) => void;
  settings: GallerySettings;
  onUpdateSettings: (next: GallerySettings) => void;
  tracks: AudioTrackItem[];
  currentTrackId: string | null;
  isMusicPlaying: boolean;
  trackElapsed: number;
  cycleTotalDuration: number;
  onToggleMusicPlay: () => void;
  onNextTrack: () => void;
  onPlaySpecificTrack: (id: string) => void;
  onToggleTrackSelected: (id: string) => void;
  onAddAudioTracks: (files: { file: File; duration: number }[]) => Promise<void>;
  onDeleteTrack: (id: string) => void;
  onOpenWelcome: () => void;
  onExportConfig: () => void;
  onImportConfig: (file: File) => Promise<{ ok: boolean; message: string }>;
}

export const StudioDrawer: React.FC<StudioDrawerProps> = ({
  isOpen,
  onClose,
  slides,
  currentIndex,
  onSelectSlide,
  onAddSlides,
  onUpdateSlide,
  onMoveSlide,
  onDeleteSlide,
  settings,
  onUpdateSettings,
  tracks,
  currentTrackId,
  isMusicPlaying,
  trackElapsed,
  cycleTotalDuration,
  onToggleMusicPlay,
  onNextTrack,
  onPlaySpecificTrack,
  onToggleTrackSelected,
  onAddAudioTracks,
  onDeleteTrack,
  onOpenWelcome,
  onExportConfig,
  onImportConfig,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('slides');
  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const created: SlideItem[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await readFileAsDataURL(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      created.push({
        id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        imageUrl: dataUrl,
        title: cleanName || 'Nueva fotografía',
        caption: '',
      });
    }
    if (created.length > 0) {
      onAddSlides(created);
    }
  };

  const handleAudioUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsLoadingAudio(true);
    try {
      const parsed: { file: File; duration: number }[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        if (!file.type.startsWith('audio/')) continue;
        const duration = await readAudioDuration(file);
        parsed.push({ file, duration });
      }
      if (parsed.length > 0) {
        await onAddAudioTracks(parsed);
      }
    } finally {
      setIsLoadingAudio(false);
    }
  };

  const handleJsonRestore = async (file: File | undefined) => {
    if (!file) return;
    const result = await onImportConfig(file);
    setConfigFeedback(result);
    window.setTimeout(() => {
      setConfigFeedback((prev) => (prev?.message === result.message ? null : prev));
    }, 4500);
  };

  const selectedCount = tracks.filter((t) => t.selected).length;

  const motionOptions: { id: MotionStyle; label: string; desc: string }[] = [
    {
      id: 'sway-tremor',
      label: 'Balanceo y temblor',
      desc: 'Oscilación suave combinada con micro-vibración orgánica.',
    },
    {
      id: 'sway',
      label: 'Solo balanceo',
      desc: 'Movimiento pendular lento y envolvente.',
    },
    {
      id: 'tremor',
      label: 'Solo temblor',
      desc: 'Temblor sutil estilo cámara en mano.',
    },
    {
      id: 'static',
      label: 'Sin movimiento',
      desc: 'Imagen fija sin oscilación.',
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Panel de configuración de galería y música"
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-[460px] bg-[#111114] border-l border-white/10 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
              <h2 className="font-display text-2xl font-semibold text-[#F5F4F0]">
                Estudio de galería
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar panel"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 text-[#F5F4F0] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Segmented Navigation Tabs */}
            <div className="px-5 pt-3 pb-3 border-b border-white/10">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#1A1A20]">
                <button
                  type="button"
                  onClick={() => setActiveTab('slides')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'slides'
                      ? 'bg-[#E5A93C] text-[#08080A] font-semibold'
                      : 'text-[#F5F4F0]/75 hover:text-[#F5F4F0]'
                  }`}
                >
                  <Images className="w-3.5 h-3.5" />
                  <span>Imágenes ({slides.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('timing')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'timing'
                      ? 'bg-[#E5A93C] text-[#08080A] font-semibold'
                      : 'text-[#F5F4F0]/75 hover:text-[#F5F4F0]'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Ritmo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('music')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'music'
                      ? 'bg-[#E5A93C] text-[#08080A] font-semibold'
                      : 'text-[#F5F4F0]/75 hover:text-[#F5F4F0]'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" />
                  <span>Música ({selectedCount})</span>
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto velada-scroll p-5 space-y-6">
              {activeTab === 'slides' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handleImageUpload(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E5A93C] hover:bg-[#EEB854] text-[#08080A] text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>Agregar imágenes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenWelcome();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 text-[#F5F4F0] text-xs font-medium transition-colors whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>Ventana inicial</span>
                    </button>
                  </div>

                  <div className="space-y-4">
                    {slides.map((slide, idx) => {
                      const isCurrent = idx === currentIndex;
                      return (
                        <div
                          key={slide.id}
                          className={`rounded-xl p-3.5 border transition-colors space-y-3 ${
                            isCurrent
                              ? 'bg-[#18181E] border-[#E5A93C]/60'
                              : 'bg-[#141419] border-white/8'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => onSelectSlide(idx)}
                              className="relative w-20 h-14 rounded-lg overflow-hidden bg-black shrink-0 border border-white/10"
                              title="Mostrar esta imagen"
                            >
                              <img
                                src={slide.imageUrl}
                                alt={slide.title || `Imagen ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <button
                                  type="button"
                                  onClick={() => onSelectSlide(idx)}
                                  className="text-xs font-mono tabular-nums text-[#E5A93C] hover:underline"
                                >
                                  Imagen {String(idx + 1).padStart(2, '0')}
                                  {isCurrent ? ' · Activa' : ''}
                                </button>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => onMoveSlide(idx, -1)}
                                    aria-label="Subir imagen"
                                    className="p-1 rounded hover:bg-white/10 disabled:opacity-30 text-[#F5F4F0]/75"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === slides.length - 1}
                                    onClick={() => onMoveSlide(idx, 1)}
                                    aria-label="Bajar imagen"
                                    className="p-1 rounded hover:bg-white/10 disabled:opacity-30 text-[#F5F4F0]/75"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={slides.length <= 1}
                                    onClick={() => onDeleteSlide(slide.id)}
                                    aria-label="Eliminar imagen"
                                    className="p-1 rounded hover:bg-red-500/20 disabled:opacity-30 text-[#F5F4F0]/70 hover:text-red-300"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <input
                                type="text"
                                value={slide.title}
                                onChange={(e) =>
                                  onUpdateSlide(slide.id, e.target.value, slide.caption)
                                }
                                placeholder="Título de la imagen..."
                                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0D11] border border-white/10 text-sm text-[#F5F4F0] focus:outline-none focus:border-[#E5A93C]"
                              />
                            </div>
                          </div>

                          <textarea
                            value={slide.caption}
                            onChange={(e) =>
                              onUpdateSlide(slide.id, slide.title, e.target.value)
                            }
                            placeholder="Texto o frase personalizada para esta imagen..."
                            rows={2}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0D11] border border-white/10 text-xs leading-relaxed text-[#F5F4F0]/85 resize-none focus:outline-none focus:border-[#E5A93C]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {activeTab === 'timing' && (
                <div className="space-y-6">
                  {/* Auto-Advance Interval (>= 5s) */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#F5F4F0]">
                        Cambio automático
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            ...settings,
                            autoAdvance: !settings.autoAdvance,
                          })
                        }
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          settings.autoAdvance
                            ? 'bg-[#E5A93C] text-[#08080A]'
                            : 'bg-white/10 text-[#F5F4F0]/75'
                        }`}
                      >
                        {settings.autoAdvance ? 'Activo' : 'Pausado'}
                      </button>
                    </div>

                    <div className="p-4 rounded-xl bg-[#16161B] border border-white/8 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <label
                          htmlFor="interval-seconds-input"
                          className="text-xs text-[#F5F4F0]/75"
                        >
                          Duración por imagen (mínimo 5 s)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            id="interval-seconds-input"
                            type="number"
                            min={5}
                            max={300}
                            value={settings.intervalSeconds}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (!Number.isNaN(val)) {
                                onUpdateSettings({
                                  ...settings,
                                  intervalSeconds: Math.max(5, Math.min(300, Math.round(val))),
                                });
                              }
                            }}
                            className="w-16 px-2 py-1 rounded-md bg-[#0C0C0F] border border-white/15 text-right font-mono tabular-nums text-sm text-[#F5F4F0] focus:outline-none focus:border-[#E5A93C]"
                          />
                          <span className="text-xs font-mono text-[#F5F4F0]/60">seg</span>
                        </div>
                      </div>

                      <input
                        type="range"
                        min={5}
                        max={60}
                        step={1}
                        value={Math.min(60, settings.intervalSeconds)}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            intervalSeconds: Math.max(5, Number(e.target.value)),
                          })
                        }
                        className="w-full accent-[#E5A93C]"
                      />

                      <div className="flex flex-wrap gap-1.5">
                        {[5, 8, 10, 15, 20, 30].map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({ ...settings, intervalSeconds: sec })
                            }
                            className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums transition-colors ${
                              settings.intervalSeconds === sec
                                ? 'bg-[#E5A93C] text-[#08080A] font-semibold'
                                : 'bg-white/8 text-[#F5F4F0]/80 hover:bg-white/15'
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Motion Style (Balanceo / Temblor) */}
                  <div className="space-y-3">
                    <span className="block text-sm font-medium text-[#F5F4F0]">
                      Movimiento de balanceo y temblor
                    </span>
                    <div className="grid grid-cols-1 gap-2">
                      {motionOptions.map((opt) => {
                        const active = settings.motionStyle === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({ ...settings, motionStyle: opt.id })
                            }
                            className={`text-left p-3 rounded-xl border transition-colors ${
                              active
                                ? 'bg-[#E5A93C]/12 border-[#E5A93C]/65'
                                : 'bg-[#16161B] border-white/8 hover:border-white/20'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-[#F5F4F0]">
                                {opt.label}
                              </span>
                              {active && <Check className="w-3.5 h-3.5 text-[#E5A93C]" />}
                            </div>
                            <p className="text-xs text-[#F5F4F0]/60 mt-0.5">{opt.desc}</p>
                          </button>
                        );
                      })}
                    </div>

                    {settings.motionStyle !== 'static' && (
                      <div className="p-4 rounded-xl bg-[#16161B] border border-white/8 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#F5F4F0]/75">Intensidad del movimiento</span>
                          <span className="font-mono tabular-nums text-[#E5A93C]">
                            {Math.round(settings.motionIntensity * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={1.8}
                          step={0.1}
                          value={settings.motionIntensity}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              motionIntensity: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#E5A93C]"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'music' && (
                <div className="space-y-5">
                  {/* Cycle Summary & Controls */}
                  <div className="p-4 rounded-xl bg-[#16161B] border border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#F5F4F0]/65">
                          Ciclo musical seleccionado
                        </p>
                        <p className="text-sm font-semibold text-[#F5F4F0] mt-0.5">
                          {selectedCount}{' '}
                          {selectedCount === 1 ? 'canción activa' : 'canciones activas'}{' '}
                          <span className="text-[#F5F4F0]/45">·</span>{' '}
                          <span className="font-mono tabular-nums text-[#E5A93C]">
                            {formatTime(cycleTotalDuration)}
                          </span>{' '}
                          <span className="text-xs font-normal text-[#F5F4F0]/60">
                            por ciclo
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onToggleMusicPlay}
                          disabled={selectedCount === 0}
                          aria-label={isMusicPlaying ? 'Pausar música' : 'Reproducir música'}
                          className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#E5A93C] hover:bg-[#EEB854] disabled:opacity-40 text-[#08080A] transition-colors"
                        >
                          {isMusicPlaying ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4 ml-0.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={onNextTrack}
                          disabled={selectedCount <= 1}
                          aria-label="Siguiente canción"
                          className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-35 text-[#F5F4F0] transition-colors"
                        >
                          <SkipForward className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-[#F5F4F0]/60 leading-relaxed">
                      Las canciones marcadas suenan en orden continuo y vuelven a repetirse
                      automáticamente al terminar cada ciclo completo.
                    </p>

                    {/* Volume */}
                    <div className="flex items-center gap-3 pt-1">
                      <Volume2 className="w-4 h-4 text-[#F5F4F0]/65 shrink-0" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={settings.musicVolume}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            musicVolume: Number(e.target.value),
                          })
                        }
                        aria-label="Volumen de la música"
                        className="w-full accent-[#E5A93C]"
                      />
                      <span className="text-xs font-mono tabular-nums text-[#F5F4F0]/70 w-9 text-right">
                        {Math.round(settings.musicVolume * 100)}%
                      </span>
                    </div>
                  </div>

                  {/* Upload Audio */}
                  <div>
                    <input
                      ref={audioInputRef}
                      type="file"
                      accept="audio/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handleAudioUpload(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => audioInputRef.current?.click()}
                      disabled={isLoadingAudio}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/16 text-[#F5F4F0] text-xs font-semibold transition-colors"
                    >
                      <Music className="w-4 h-4 text-[#E5A93C]" />
                      <span>
                        {isLoadingAudio
                          ? 'Cargando canciones...'
                          : 'Agregar canciones desde tu dispositivo (MP3, WAV, M4A)'}
                      </span>
                    </button>
                  </div>

                  {/* Track List */}
                  <div className="space-y-2">
                    {tracks.map((track) => {
                      const isActive = track.id === currentTrackId;
                      return (
                        <div
                          key={track.id}
                          className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                            isActive
                              ? 'bg-[#E5A93C]/12 border-[#E5A93C]/60'
                              : 'bg-[#16161B] border-white/8'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={track.selected}
                            onChange={() => onToggleTrackSelected(track.id)}
                            aria-label={`Incluir ${track.name} en el ciclo`}
                            className="w-4 h-4 accent-[#E5A93C] rounded cursor-pointer shrink-0"
                          />

                          <button
                            type="button"
                            onClick={() => onPlaySpecificTrack(track.id)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="text-xs font-semibold text-[#F5F4F0] truncate">
                              {track.name}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#F5F4F0]/60 mt-0.5">
                              <span className="truncate">{track.artist}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums shrink-0">
                                {isActive
                                  ? `${formatTime(trackElapsed)} / ${formatTime(track.duration)}`
                                  : formatTime(track.duration)}
                              </span>
                            </div>
                          </button>

                          {track.sourceType === 'upload' && (
                            <button
                              type="button"
                              onClick={() => onDeleteTrack(track.id)}
                              aria-label={`Eliminar ${track.name}`}
                              className="p-1.5 rounded-lg text-[#F5F4F0]/55 hover:text-red-300 hover:bg-red-500/15 transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Backup & Restore Footer */}
            <div className="shrink-0 px-5 py-3.5 border-t border-white/10 bg-[#141418] space-y-2.5">
              {configFeedback && (
                <p
                  role="status"
                  className={`text-xs ${
                    configFeedback.ok ? 'text-[#E5A93C]' : 'text-red-300'
                  }`}
                >
                  {configFeedback.message}
                </p>
              )}

              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  void handleJsonRestore(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onExportConfig();
                    const msg = 'Archivo JSON descargado.';
                    setConfigFeedback({ ok: true, message: msg });
                    window.setTimeout(() => {
                      setConfigFeedback((prev) =>
                        prev?.message === msg ? null : prev
                      );
                    }, 3500);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-[#F5F4F0] text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A93C]"
                >
                  <Download className="w-3.5 h-3.5 text-[#E5A93C]" />
                  <span>Descargar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-[#F5F4F0] text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A93C]"
                >
                  <Upload className="w-3.5 h-3.5 text-[#E5A93C]" />
                  <span>Restaurar JSON</span>
                </button>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
