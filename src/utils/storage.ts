import type {
  AudioTrackItem,
  GallerySettings,
  SlideItem,
  StoredUploadedTrack,
  WelcomeConfig,
} from '../types';

export const DEFAULT_WELCOME: WelcomeConfig = {
  imageUrl: '/src/assets/images/welcome_cover_1795911769439.jpg',
  title: 'Instantes que respiran en silencio',
  body: 'Bienvenido a esta galería viva. Puedes editar libremente estas palabras y cambiar la fotografía de portada cuando lo desees.\n\nAl cerrar esta ventana comenzará la secuencia de imágenes con movimiento suave y el ciclo musical de fondo. Toca o haz clic en cualquier fotografía para avanzar.',
};

export const DEFAULT_SLIDES: SlideItem[] = [
  {
    id: 'default-coastal',
    imageUrl: '/src/assets/images/slide_coastal_twilight_1795911769415.jpg',
    title: 'Horizonte en penumbra',
    caption: 'Donde la bruma del océano guarda el último destello cálido de la tarde.',
    isDefault: true,
  },
  {
    id: 'default-forest',
    imageUrl: '/src/assets/images/slide_autumn_forest_1795911769983.jpg',
    title: 'Claridad entre los pinos',
    caption: 'Haces de luz dorada atravesando el sendero silencioso del amanecer.',
    isDefault: true,
  },
  {
    id: 'default-window',
    imageUrl: '/src/assets/images/slide_rainy_window_1795911770642.jpg',
    title: 'Refugio tras la lluvia',
    caption: 'Lámparas encendidas y reflejos de ciudad detrás del cristal húmedo.',
    isDefault: true,
  },
  {
    id: 'default-moonrise',
    imageUrl: '/src/assets/images/slide_mountain_moonrise_1795911770519.jpg',
    title: 'Luna sobre el valle',
    caption: 'El agua tranquila devuelve la calma de la montaña bajo el cielo nocturno.',
    isDefault: true,
  },
];

export const DEFAULT_SETTINGS: GallerySettings = {
  intervalSeconds: 5,
  autoAdvance: true,
  motionStyle: 'sway-tremor',
  motionIntensity: 1,
  musicVolume: 0.65,
};

export const BUILTIN_TRACKS: AudioTrackItem[] = [
  {
    id: 'builtin-bruma',
    name: 'Bruma de Tarde',
    artist: 'Pieza ambiental I',
    duration: 24,
    selected: true,
    sourceType: 'builtin',
    builtinPreset: 'bruma',
  },
  {
    id: 'builtin-ventana',
    name: 'Luz en la Ventana',
    artist: 'Pieza ambiental II',
    duration: 28,
    selected: true,
    sourceType: 'builtin',
    builtinPreset: 'ventana',
  },
  {
    id: 'builtin-sendero',
    name: 'Sendero Nocturno',
    artist: 'Pieza ambiental III',
    duration: 26,
    selected: true,
    sourceType: 'builtin',
    builtinPreset: 'sendero',
  },
];

const DB_NAME = 'velada_gallery_db';
const DB_VERSION = 1;
const STORE_KV = 'kv_store';
const STORE_AUDIO = 'audio_blobs';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadKV<T>(key: string, fallback: T): Promise<T> {
  try {
    const db = await openDB();
    return await new Promise<T>((resolve) => {
      const tx = db.transaction(STORE_KV, 'readonly');
      const store = tx.objectStore(STORE_KV);
      const req = store.get(key);
      req.onsuccess = () => {
        resolve(req.result !== undefined ? (req.result as T) : fallback);
      };
      req.onerror = () => resolve(fallback);
    });
  } catch {
    return fallback;
  }
}

export async function saveKV<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readwrite');
      const store = tx.objectStore(STORE_KV);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

export async function loadUploadedTracks(): Promise<StoredUploadedTrack[]> {
  try {
    const db = await openDB();
    return await new Promise<StoredUploadedTrack[]>((resolve) => {
      const tx = db.transaction(STORE_AUDIO, 'readonly');
      const store = tx.objectStore(STORE_AUDIO);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredUploadedTrack[]) || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveUploadedTrack(track: StoredUploadedTrack): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readwrite');
      const store = tx.objectStore(STORE_AUDIO);
      store.put(track);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors
  }
}

export async function deleteUploadedTrack(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readwrite');
      const store = tx.objectStore(STORE_AUDIO);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors
  }
}

export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    const cleanup = () => {
      URL.revokeObjectURL(url);
    };
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 180;
      cleanup();
      resolve(dur);
    };
    audio.onerror = () => {
      cleanup();
      resolve(180);
    };
    audio.src = url;
  });
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
