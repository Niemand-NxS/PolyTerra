import { QualitySettings } from '../types';

export const PRESETS: Record<string, QualitySettings> = {
  low: {
    preset: 'low',
    chunkDistance: 2,
    vegetationDensity: 0.25,
    grassRenderDistanceRatio: 0.67,
    flySpeed: 30,
    shadowQuality: 'off',
    particleCount: 800,
    pixelRatio: 0.75,
    windAnimation: false,
    waterReflections: false,
    soundEnabled: true,
    soundVolume: 0.5,
    ambientEffects: true,
    uiSounds: true,
    showFps: true,
    showCoordinates: true,
    showCompass: true,
    crosshairStyle: 'cross',
  },
  medium: {
    preset: 'medium',
    chunkDistance: 3,
    vegetationDensity: 0.55,
    grassRenderDistanceRatio: 0.67,
    flySpeed: 35,
    shadowQuality: 'low',
    particleCount: 1800,
    pixelRatio: 1.0,
    windAnimation: true,
    waterReflections: false,
    soundEnabled: true,
    soundVolume: 0.6,
    ambientEffects: true,
    uiSounds: true,
    showFps: true,
    showCoordinates: true,
    showCompass: true,
    crosshairStyle: 'cross',
  },
  high: {
    preset: 'high',
    chunkDistance: 4,
    vegetationDensity: 0.85,
    grassRenderDistanceRatio: 0.67,
    flySpeed: 35,
    shadowQuality: 'medium',
    particleCount: 3000,
    pixelRatio: 1.0,
    windAnimation: true,
    waterReflections: true,
    soundEnabled: true,
    soundVolume: 0.7,
    ambientEffects: true,
    uiSounds: true,
    showFps: true,
    showCoordinates: true,
    showCompass: true,
    crosshairStyle: 'cross',
  },
  ultra: {
    preset: 'ultra',
    chunkDistance: 5,
    vegetationDensity: 1.0,
    grassRenderDistanceRatio: 0.67,
    flySpeed: 45,
    shadowQuality: 'high',
    particleCount: 5000,
    pixelRatio: 1.25,
    windAnimation: true,
    waterReflections: true,
    soundEnabled: true,
    soundVolume: 0.8,
    ambientEffects: true,
    uiSounds: true,
    showFps: true,
    showCoordinates: true,
    showCompass: true,
    crosshairStyle: 'cross',
  },
};

export function getDefaultSettings(): QualitySettings {
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
  return isMobile ? { ...PRESETS.medium } : { ...PRESETS.high };
}

const SETTINGS_KEY = 'terrapoly_settings';
const OLD_SETTINGS_KEY = 'terragenesis_settings';

export function loadSettings(): QualitySettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem(OLD_SETTINGS_KEY);
    if (saved) {
      return { ...getDefaultSettings(), ...JSON.parse(saved) };
    }
  } catch {
    // fallback
  }
  return getDefaultSettings();
}

export function saveSettings(settings: QualitySettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    console.warn('Failed to save settings');
  }
}
