export type MotionStyle = 'sway-tremor' | 'sway' | 'tremor' | 'static';

export interface SlideItem {
  id: string;
  imageUrl: string;
  title: string;
  caption: string;
  isDefault?: boolean;
}

export interface WelcomeConfig {
  imageUrl: string;
  title: string;
  body: string;
}

export interface GallerySettings {
  intervalSeconds: number; // minimum 5 seconds
  autoAdvance: boolean;
  motionStyle: MotionStyle;
  motionIntensity: number; // 0.4 to 1.8
  musicVolume: number; // 0 to 1
}

export interface AudioTrackItem {
  id: string;
  name: string;
  artist: string;
  duration: number; // seconds
  selected: boolean;
  sourceType: 'builtin' | 'upload';
  builtinPreset?: 'bruma' | 'ventana' | 'sendero';
  audioUrl?: string; // Object URL created from Blob for uploaded tracks
}

export interface StoredUploadedTrack {
  id: string;
  name: string;
  artist: string;
  duration: number;
  selected: boolean;
  blob: Blob;
}
