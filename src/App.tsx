/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  SkipForward,
} from 'lucide-react';
import { WelcomeModal } from './components/WelcomeModal';
import { SlideStage } from './components/SlideStage';
import { StudioDrawer } from './components/StudioDrawer';
import type {
  AudioTrackItem,
  GallerySettings,
  SlideItem,
  StoredUploadedTrack,
  WelcomeConfig,
} from './types';
import {
  BUILTIN_TRACKS,
  DEFAULT_SETTINGS,
  DEFAULT_SLIDES,
  DEFAULT_WELCOME,
  deleteUploadedTrack,
  formatTime,
  loadKV,
  loadUploadedTracks,
  saveKV,
  saveUploadedTrack,
} from './utils/storage';
import { AudioCyclePlayer } from './utils/audioEngine';

export default function App() {
  const [slides, setSlides] = useState<SlideItem[]>(DEFAULT_SLIDES);
  const [welcomeConfig, setWelcomeConfig] = useState<WelcomeConfig>(DEFAULT_WELCOME);
  const [settings, setSettings] = useState<GallerySettings>(DEFAULT_SETTINGS);
  const [tracks, setTracks] = useState<AudioTrackItem[]>(BUILTIN_TRACKS);
  const [isHydrated, setIsHydrated] = useState(false);

  const [isWelcomeOpen, setIsWelcomeOpen] = useState(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(
    BUILTIN_TRACKS[0].id
  );
  const [trackElapsed, setTrackElapsed] = useState(0);

  const playerRef = useRef<AudioCyclePlayer | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  // Derived selected cycle tracks & total cycle duration
  const selectedTracks = useMemo(
    () => tracks.filter((t) => t.selected),
    [tracks]
  );

  const cycleTotalDuration = useMemo(
    () => selectedTracks.reduce((acc, t) => acc + (t.duration || 0), 0),
    [selectedTracks]
  );

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) || selectedTracks[0] || null,
    [tracks, currentTrackId, selectedTracks]
  );

  // Hydrate persisted state from IndexedDB
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      const [savedSlides, savedWelcome, savedSettings, builtinSelectedMap, uploaded] =
        await Promise.all([
          loadKV<SlideItem[] | null>('slides', null),
          loadKV<WelcomeConfig | null>('welcome', null),
          loadKV<GallerySettings | null>('settings', null),
          loadKV<Record<string, boolean>>('builtinSelected', {}),
          loadUploadedTracks(),
        ]);

      if (!active) return;

      if (savedSlides && savedSlides.length > 0) {
        setSlides(savedSlides);
      }
      if (savedWelcome) {
        setWelcomeConfig(savedWelcome);
      }
      if (savedSettings) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...savedSettings,
          intervalSeconds: Math.max(5, savedSettings.intervalSeconds ?? 5),
        });
      }

      const hydratedBuiltin: AudioTrackItem[] = BUILTIN_TRACKS.map((t) => ({
        ...t,
        selected:
          builtinSelectedMap[t.id] !== undefined
            ? builtinSelectedMap[t.id]
            : t.selected,
      }));

      const hydratedUploaded: AudioTrackItem[] = uploaded.map((item) => {
        const url = URL.createObjectURL(item.blob);
        objectUrlsRef.current.push(url);
        return {
          id: item.id,
          name: item.name,
          artist: item.artist,
          duration: item.duration,
          selected: item.selected,
          sourceType: 'upload',
          audioUrl: url,
        };
      });

      const mergedTracks = [...hydratedUploaded, ...hydratedBuiltin];
      setTracks(mergedTracks);
      const firstSelected = mergedTracks.find((t) => t.selected);
      setCurrentTrackId(firstSelected ? firstSelected.id : null);
      setIsHydrated(true);
    };

    void hydrate();

    return () => {
      active = false;
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current = [];
    };
  }, []);

  // Persist slides, welcome, settings when hydrated
  useEffect(() => {
    if (!isHydrated) return;
    void saveKV('slides', slides);
  }, [slides, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    void saveKV('welcome', welcomeConfig);
  }, [welcomeConfig, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    void saveKV('settings', settings);
  }, [settings, isHydrated]);

  // Keep latest selectedTracks and currentTrackId accessible to audio callbacks
  const selectedTracksRef = useRef(selectedTracks);
  selectedTracksRef.current = selectedTracks;
  const currentTrackIdRef = useRef(currentTrackId);
  currentTrackIdRef.current = currentTrackId;

  const advanceToNextTrack = useCallback(() => {
    const activeList = selectedTracksRef.current;
    if (activeList.length === 0) {
      playerRef.current?.stop();
      setIsMusicPlaying(false);
      setTrackElapsed(0);
      return;
    }
    const idx = activeList.findIndex((t) => t.id === currentTrackIdRef.current);
    const nextTrack = activeList[(idx + 1) % activeList.length];
    setCurrentTrackId(nextTrack.id);
    setTrackElapsed(0);
    if (playerRef.current) {
      void playerRef.current.playTrack(nextTrack, true).then((ok) => {
        setIsMusicPlaying(ok);
      });
    }
  }, []);

  // Initialize AudioCyclePlayer once
  useEffect(() => {
    const player = new AudioCyclePlayer({
      onTimeUpdate: (elapsed) => setTrackElapsed(elapsed),
      onTrackEnded: () => advanceToNextTrack(),
    });
    playerRef.current = player;

    return () => {
      player.dispose();
      playerRef.current = null;
    };
  }, [advanceToNextTrack]);

  // Sync volume
  useEffect(() => {
    playerRef.current?.setVolume(settings.musicVolume);
  }, [settings.musicVolume]);

  // Auto-advance slideshow timer (5 seconds or more)
  const handleAdvanceSlide = useCallback(() => {
    setSlides((prev) => {
      if (prev.length <= 1) return prev;
      setCurrentIndex((idx) => (idx + 1) % prev.length);
      return prev;
    });
  }, []);

  const handlePrevSlide = useCallback(() => {
    setSlides((prev) => {
      if (prev.length <= 1) return prev;
      setCurrentIndex((idx) => (idx - 1 + prev.length) % prev.length);
      return prev;
    });
  }, []);

  useEffect(() => {
    if (!settings.autoAdvance || isWelcomeOpen || slides.length <= 1) {
      return;
    }
    const delayMs = Math.max(5, settings.intervalSeconds) * 1000;
    const timer = window.setTimeout(() => {
      handleAdvanceSlide();
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [
    currentIndex,
    settings.autoAdvance,
    settings.intervalSeconds,
    isWelcomeOpen,
    slides.length,
    handleAdvanceSlide,
  ]);

  // Keep currentIndex within bounds if slides are deleted
  useEffect(() => {
    if (currentIndex >= slides.length && slides.length > 0) {
      setCurrentIndex(slides.length - 1);
    }
  }, [slides.length, currentIndex]);

  // Start / pause music cycle
  const handleToggleMusicPlay = useCallback(async () => {
    const player = playerRef.current;
    if (!player) return;

    if (isMusicPlaying) {
      player.pause();
      setIsMusicPlaying(false);
      return;
    }

    const activeList = selectedTracksRef.current;
    if (activeList.length === 0) return;

    const target =
      activeList.find((t) => t.id === currentTrackIdRef.current) || activeList[0];
    setCurrentTrackId(target.id);
    const resumeSame = target.id === currentTrackIdRef.current && trackElapsed > 0;
    const ok = await player.playTrack(target, !resumeSame);
    setIsMusicPlaying(ok);
  }, [isMusicPlaying, trackElapsed]);

  const handlePlaySpecificTrack = useCallback(async (id: string) => {
    const target = tracks.find((t) => t.id === id);
    if (!target || !playerRef.current) return;
    if (!target.selected) {
      setTracks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, selected: true } : t))
      );
    }
    setCurrentTrackId(target.id);
    setTrackElapsed(0);
    const ok = await playerRef.current.playTrack(target, true);
    setIsMusicPlaying(ok);
  }, [tracks]);

  const handleCloseWelcome = () => {
    setIsWelcomeOpen(false);
    // Start music cycle seamlessly upon closing welcome window if not already playing
    if (!isMusicPlaying && selectedTracks.length > 0 && playerRef.current) {
      const target =
        selectedTracks.find((t) => t.id === currentTrackId) || selectedTracks[0];
      setCurrentTrackId(target.id);
      void playerRef.current.playTrack(target, trackElapsed === 0).then((ok) => {
        setIsMusicPlaying(ok);
      });
    }
  };

  // Slide management handlers
  const handleUpdateSlideText = (id: string, title: string, caption: string) => {
    setSlides((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title, caption } : s))
    );
  };

  const handleAddSlides = (newSlides: SlideItem[]) => {
    setSlides((prev) => {
      const next = [...prev, ...newSlides];
      setCurrentIndex(prev.length);
      return next;
    });
  };

  const handleMoveSlide = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= slides.length) return;
    setSlides((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
    if (currentIndex === index) {
      setCurrentIndex(targetIdx);
    } else if (currentIndex === targetIdx) {
      setCurrentIndex(index);
    }
  };

  const handleDeleteSlide = (id: string) => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((s) => s.id !== id));
  };

  // Track management handlers
  const handleToggleTrackSelected = (id: string) => {
    setTracks((prev) => {
      const updated = prev.map((t) =>
        t.id === id ? { ...t, selected: !t.selected } : t
      );

      // Persist builtin selection
      const builtinMap: Record<string, boolean> = {};
      updated.forEach((t) => {
        if (t.sourceType === 'builtin') {
          builtinMap[t.id] = t.selected;
        }
      });
      void saveKV('builtinSelected', builtinMap);

      // Persist uploaded selection
      const changed = updated.find((t) => t.id === id);
      if (changed?.sourceType === 'upload') {
        void loadUploadedTracks().then((stored) => {
          const match = stored.find((s) => s.id === id);
          if (match) {
            void saveUploadedTrack({ ...match, selected: changed.selected });
          }
        });
      }

      // If current track was deselected while playing, skip or stop
      if (changed && !changed.selected && currentTrackId === id) {
        const nextActive = updated.filter((t) => t.selected);
        if (nextActive.length === 0) {
          playerRef.current?.stop();
          setIsMusicPlaying(false);
          setCurrentTrackId(null);
          setTrackElapsed(0);
        } else if (isMusicPlaying) {
          setCurrentTrackId(nextActive[0].id);
          setTrackElapsed(0);
          void playerRef.current?.playTrack(nextActive[0], true).then((ok) => {
            setIsMusicPlaying(ok);
          });
        } else {
          setCurrentTrackId(nextActive[0].id);
        }
      }
      return updated;
    });
  };

  const handleAddAudioTracks = async (
    files: { file: File; duration: number }[]
  ) => {
    const newItems: AudioTrackItem[] = [];
    for (const { file, duration } of files) {
      const id = `track-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      const url = URL.createObjectURL(file);
      objectUrlsRef.current.push(url);

      const stored: StoredUploadedTrack = {
        id,
        name: cleanName || 'Pista de audio',
        artist: 'Archivo local',
        duration,
        selected: true,
        blob: file,
      };
      await saveUploadedTrack(stored);

      newItems.push({
        id,
        name: stored.name,
        artist: stored.artist,
        duration,
        selected: true,
        sourceType: 'upload',
        audioUrl: url,
      });
    }

    setTracks((prev) => [...newItems, ...prev]);
    if (!currentTrackId && newItems.length > 0) {
      setCurrentTrackId(newItems[0].id);
    }
  };

  const handleDeleteTrack = (id: string) => {
    const target = tracks.find((t) => t.id === id);
    if (!target || target.sourceType !== 'upload') return;

    if (currentTrackId === id) {
      playerRef.current?.stop();
      setIsMusicPlaying(false);
      setTrackElapsed(0);
    }
    if (target.audioUrl) {
      URL.revokeObjectURL(target.audioUrl);
    }
    void deleteUploadedTrack(id);

    setTracks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (currentTrackId === id) {
        const fallback = next.find((t) => t.selected);
        setCurrentTrackId(fallback ? fallback.id : null);
      }
      return next;
    });
  };

  const handleExportConfig = useCallback(() => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      welcome: welcomeConfig,
      slides,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateSlug = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `velada-configuracion-${dateSlug}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [welcomeConfig, slides, settings]);

  const handleImportConfig = useCallback(
    async (file: File): Promise<{ ok: boolean; message: string }> => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as {
          welcome?: Partial<WelcomeConfig>;
          slides?: unknown[];
          settings?: Partial<GallerySettings>;
        };

        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, message: 'El archivo JSON no tiene un formato válido.' };
        }

        const validSlides: SlideItem[] = Array.isArray(parsed.slides)
          ? parsed.slides
              .filter(
                (item): item is Record<string, unknown> =>
                  Boolean(item) &&
                  typeof item === 'object' &&
                  typeof (item as Record<string, unknown>).imageUrl === 'string' &&
                  ((item as Record<string, unknown>).imageUrl as string).trim().length > 0
              )
              .map((item, idx) => ({
                id:
                  typeof item.id === 'string' && item.id.trim()
                    ? item.id
                    : `restored-${Date.now()}-${idx}`,
                imageUrl: String(item.imageUrl),
                title: typeof item.title === 'string' ? item.title : '',
                caption: typeof item.caption === 'string' ? item.caption : '',
                isDefault: Boolean(item.isDefault),
              }))
          : [];

        if (validSlides.length === 0) {
          return {
            ok: false,
            message: 'El JSON no contiene diapositivas válidas para restaurar.',
          };
        }

        setSlides(validSlides);
        setCurrentIndex(0);

        if (parsed.welcome && typeof parsed.welcome === 'object') {
          setWelcomeConfig((prev) => ({
            imageUrl:
              typeof parsed.welcome?.imageUrl === 'string' &&
              parsed.welcome.imageUrl.trim().length > 0
                ? parsed.welcome.imageUrl
                : prev.imageUrl,
            title:
              typeof parsed.welcome?.title === 'string'
                ? parsed.welcome.title
                : prev.title,
            body:
              typeof parsed.welcome?.body === 'string'
                ? parsed.welcome.body
                : prev.body,
          }));
        }

        if (parsed.settings && typeof parsed.settings === 'object') {
          const allowedMotions = ['sway-tremor', 'sway', 'tremor', 'static'] as const;
          const rawMotion = parsed.settings.motionStyle;
          const motionStyle = allowedMotions.includes(
            rawMotion as (typeof allowedMotions)[number]
          )
            ? (rawMotion as GallerySettings['motionStyle'])
            : settings.motionStyle;

          const rawInterval = Number(parsed.settings.intervalSeconds);
          const intervalSeconds = Number.isFinite(rawInterval)
            ? Math.max(5, Math.min(300, Math.round(rawInterval)))
            : settings.intervalSeconds;

          const rawIntensity = Number(parsed.settings.motionIntensity);
          const motionIntensity = Number.isFinite(rawIntensity)
            ? Math.max(0.4, Math.min(1.8, rawIntensity))
            : settings.motionIntensity;

          const rawVolume = Number(parsed.settings.musicVolume);
          const musicVolume = Number.isFinite(rawVolume)
            ? Math.max(0, Math.min(1, rawVolume))
            : settings.musicVolume;

          setSettings({
            intervalSeconds,
            autoAdvance:
              typeof parsed.settings.autoAdvance === 'boolean'
                ? parsed.settings.autoAdvance
                : settings.autoAdvance,
            motionStyle,
            motionIntensity,
            musicVolume,
          });
        }

        return { ok: true, message: 'Configuración restaurada correctamente.' };
      } catch {
        return { ok: false, message: 'No se pudo leer el archivo JSON.' };
      }
    },
    [settings]
  );

  return (
    <div className="min-h-dvh h-dvh flex flex-col bg-[#08080A] text-[#F5F4F0] overflow-hidden">
      {/* Slim 3-Zone Top Header */}
      <header className="h-14 shrink-0 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 border-b border-white/8 bg-[#08080A]/95">
        {/* Zone 1: Brand Wordmark */}
        <span className="font-display text-2xl font-semibold tracking-tight text-[#F5F4F0] whitespace-nowrap shrink-0">
          Velada
        </span>

        {/* Zone 2: Clean Inline Controls & Metadata */}
        <div className="flex items-center gap-3 sm:gap-5 text-xs text-[#F5F4F0]/75 min-w-0">
          <div className="flex items-center gap-2 font-mono tabular-nums whitespace-nowrap shrink-0">
            <span>
              {String(currentIndex + 1).padStart(2, '0')} /{' '}
              {String(slides.length).padStart(2, '0')}
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span>{settings.intervalSeconds}s</span>
          </div>

          <button
            type="button"
            onClick={() =>
              setSettings((prev) => ({ ...prev, autoAdvance: !prev.autoAdvance }))
            }
            aria-label={
              settings.autoAdvance
                ? 'Pausar cambio automático'
                : 'Reanudar cambio automático'
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/6 hover:bg-white/12 text-[#F5F4F0] transition-colors whitespace-nowrap shrink-0"
          >
            {settings.autoAdvance ? (
              <Pause className="w-3.5 h-3.5 text-[#E5A93C]" />
            ) : (
              <Play className="w-3.5 h-3.5 text-[#E5A93C]" />
            )}
            <span className="hidden sm:inline">
              {settings.autoAdvance ? 'Auto' : 'Pausa'}
            </span>
          </button>

          {/* Compact Music Cycle Control */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => void handleToggleMusicPlay()}
              disabled={selectedTracks.length === 0}
              aria-label={isMusicPlaying ? 'Silenciar música' : 'Reproducir ciclo musical'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/6 hover:bg-white/12 disabled:opacity-40 text-[#F5F4F0] transition-colors min-w-0"
            >
              {isMusicPlaying ? (
                <Volume2 className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#F5F4F0]/60 shrink-0" />
              )}
              <span className="hidden md:inline truncate max-w-[160px]">
                {currentTrack ? currentTrack.name : 'Sin música'}
              </span>
              {selectedTracks.length > 0 && (
                <span className="hidden lg:inline font-mono tabular-nums text-[11px] text-[#F5F4F0]/55 shrink-0">
                  ({formatTime(cycleTotalDuration)})
                </span>
              )}
            </button>

            {selectedTracks.length > 1 && (
              <button
                type="button"
                onClick={advanceToNextTrack}
                aria-label="Siguiente canción del ciclo"
                className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/6 hover:bg-white/12 text-[#F5F4F0]/80 transition-colors shrink-0"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Zone 3: Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB854] text-[#08080A] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A93C]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Personalizar</span>
          </button>
        </div>
      </header>

      {/* Main Living Photograph Stage */}
      <SlideStage
        slides={slides}
        currentIndex={currentIndex}
        intervalSeconds={settings.intervalSeconds}
        autoAdvance={settings.autoAdvance}
        motionStyle={settings.motionStyle}
        motionIntensity={settings.motionIntensity}
        isModalOpen={isWelcomeOpen}
        onAdvance={handleAdvanceSlide}
        onPrev={handlePrevSlide}
        onUpdateSlideText={handleUpdateSlideText}
      />

      {/* Startup Superimposed Welcome Overlay */}
      <WelcomeModal
        isOpen={isWelcomeOpen}
        config={welcomeConfig}
        onChange={setWelcomeConfig}
        onClose={handleCloseWelcome}
      />

      {/* Slide, Timing & Music Cycle Studio Drawer */}
      <StudioDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        slides={slides}
        currentIndex={currentIndex}
        onSelectSlide={(idx) => setCurrentIndex(idx)}
        onAddSlides={handleAddSlides}
        onUpdateSlide={handleUpdateSlideText}
        onMoveSlide={handleMoveSlide}
        onDeleteSlide={handleDeleteSlide}
        settings={settings}
        onUpdateSettings={setSettings}
        tracks={tracks}
        currentTrackId={currentTrackId}
        isMusicPlaying={isMusicPlaying}
        trackElapsed={trackElapsed}
        cycleTotalDuration={cycleTotalDuration}
        onToggleMusicPlay={() => void handleToggleMusicPlay()}
        onNextTrack={advanceToNextTrack}
        onPlaySpecificTrack={(id) => void handlePlaySpecificTrack(id)}
        onToggleTrackSelected={handleToggleTrackSelected}
        onAddAudioTracks={handleAddAudioTracks}
        onDeleteTrack={handleDeleteTrack}
        onOpenWelcome={() => setIsWelcomeOpen(true)}
        onExportConfig={handleExportConfig}
        onImportConfig={handleImportConfig}
      />
    </div>
  );
}
