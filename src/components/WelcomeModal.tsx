import React, { useRef, useState } from 'react';
import { ImagePlus, Pencil, Check, X, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { WelcomeConfig } from '../types';
import { DEFAULT_WELCOME, readFileAsDataURL } from '../utils/storage';

interface WelcomeModalProps {
  isOpen: boolean;
  config: WelcomeConfig;
  onChange: (next: WelcomeConfig) => void;
  onClose: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  isOpen,
  config,
  onChange,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const handleImageFile = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const dataUrl = await readFileAsDataURL(file);
    setImgError(false);
    onChange({ ...config, imageUrl: dataUrl });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleImageFile(file);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto velada-scroll rounded-2xl bg-[#111114] border border-white/10 shadow-2xl flex flex-col"
          >
            {/* Dedicated Close & Edit Header Section */}
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10 bg-[#141418]">
              <span className="text-xs font-medium tracking-wide text-[#F5F4F0]/70">
                Ventana de bienvenida
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditing((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A93C] ${
                    isEditing
                      ? 'bg-[#E5A93C] text-[#08080A]'
                      : 'bg-white/8 text-[#F5F4F0]/90 hover:bg-white/14'
                  }`}
                >
                  {isEditing ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Listo</span>
                    </>
                  ) : (
                    <>
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Editar imagen y letras</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar ventana de bienvenida"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/8 text-[#F5F4F0] hover:bg-white/16 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A93C]"
                >
                  <span>Cerrar</span>
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Two-Column Editorial Split */}
            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
              {/* Image Panel */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`relative md:col-span-6 min-h-[240px] sm:min-h-[320px] md:min-h-[420px] bg-[#0B0B0D] overflow-hidden ${
                  isDragging ? 'ring-2 ring-inset ring-[#E5A93C]' : ''
                }`}
              >
                {!imgError && config.imageUrl ? (
                  <img
                    src={config.imageUrl}
                    alt={config.title || 'Imagen de portada'}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover animate-velada-sway-tremor"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#18181D] to-[#0D0D10]">
                    <ImagePlus className="w-10 h-10 text-[#E5A93C]/70 mb-3" />
                    <p className="text-sm text-[#F5F4F0]/70">
                      Selecciona o arrastra una imagen aquí
                    </p>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 pointer-events-none" />

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleImageFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />

                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-black/75 hover:bg-black/90 text-[#F5F4F0] border border-white/15 backdrop-blur-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5A93C]"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#E5A93C]" />
                    <span>Cambiar imagen</span>
                  </button>
                  {config.imageUrl !== DEFAULT_WELCOME.imageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setImgError(false);
                        onChange({ ...config, imageUrl: DEFAULT_WELCOME.imageUrl });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-black/70 hover:bg-black/90 text-[#F5F4F0]/80 border border-white/10 transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restaurar</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Free-Editable Text Panel */}
              <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
                {isEditing ? (
                  <div className="flex flex-col gap-4 flex-1">
                    <div>
                      <label
                        htmlFor="welcome-title-input"
                        className="block text-xs font-medium text-[#F5F4F0]/65 mb-1.5"
                      >
                        Título principal (edición libre)
                      </label>
                      <input
                        id="welcome-title-input"
                        type="text"
                        value={config.title}
                        onChange={(e) => onChange({ ...config, title: e.target.value })}
                        placeholder="Escribe un título..."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#1A1A20] border border-white/15 text-[#F5F4F0] font-display text-2xl focus:outline-none focus:border-[#E5A93C]"
                      />
                    </div>

                    <div className="flex-1 flex flex-col">
                      <label
                        htmlFor="welcome-body-input"
                        className="block text-xs font-medium text-[#F5F4F0]/65 mb-1.5"
                      >
                        Letras o mensaje libre
                      </label>
                      <textarea
                        id="welcome-body-input"
                        value={config.body}
                        onChange={(e) => onChange({ ...config, body: e.target.value })}
                        placeholder="Escribe libremente poemas, dedicatorias, notas o letras..."
                        rows={7}
                        className="w-full flex-1 min-h-[160px] px-3.5 py-2.5 rounded-lg bg-[#1A1A20] border border-white/15 text-sm leading-relaxed text-[#F5F4F0]/90 resize-y focus:outline-none focus:border-[#E5A93C]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col justify-center flex-1 gap-4">
                    <h2
                      id="welcome-modal-title"
                      onClick={() => setIsEditing(true)}
                      title="Haz clic para editar el título"
                      className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#F5F4F0] cursor-text hover:text-[#E5A93C]/95 transition-colors"
                      style={{ textWrap: 'balance' }}
                    >
                      {config.title || 'Sin título — haz clic para escribir'}
                    </h2>
                    <div
                      onClick={() => setIsEditing(true)}
                      title="Haz clic para editar el texto"
                      className="text-sm sm:text-[15px] leading-relaxed text-[#F5F4F0]/78 whitespace-pre-line cursor-text hover:text-[#F5F4F0] transition-colors"
                    >
                      {config.body || 'Haz clic aquí o en "Editar imagen y letras" para escribir libremente.'}
                    </div>
                    <p className="text-xs text-[#F5F4F0]/45 pt-1">
                      Puedes hacer clic directamente sobre el texto para editarlo libremente.
                    </p>
                  </div>
                )}

                {/* Bottom Action Footer */}
                <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setIsEditing((prev) => !prev)}
                    className="text-xs font-medium text-[#F5F4F0]/70 hover:text-[#F5F4F0] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isEditing ? 'Ver vista previa' : 'Editar letras'}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB854] text-[#08080A] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5A93C]"
                  >
                    <span>Cerrar y comenzar</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
