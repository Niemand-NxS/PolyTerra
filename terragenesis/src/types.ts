export type BiomeType = 'ocean' | 'beach' | 'plains' | 'forest' | 'desert' | 'alpine' | 'snow';

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'thunder' | 'snow' | 'fog' | 'sandstorm';

export type WeatherMode = 'dynamic' | 'clear' | 'cloudy' | 'rain' | 'thunder' | 'snow' | 'fog' | 'sandstorm';
export type WeatherFrequency = 'frequent' | 'normal' | 'rare';

export interface WorldConfig {
  seed: number;
  vegetationDensity: number; // 0.1 to 1.0
  singleBiome: 'all' | BiomeType;
  spawnBiome: 'random' | BiomeType;
  heightScale: number; // 0.3 (flach) to 2.5 (extrem)
  minHeightOffset: number; // -15 to +15
  waterLevel: number; // 0 to 8m (default 2)
  mountainRoughness: number; // 0.3 (sehr sanft/glatt) to 2.0 (sehr schroff)
  dayCycleSpeed: number; // 0.0 (eingefroren) to 4.0x (schnell)
  gravityScale: number; // 0.5x (Mond) to 1.5x (Schwer)
  weatherMode: WeatherMode;
  weatherFrequency: WeatherFrequency;
}

export interface QualitySettings {
  preset: 'low' | 'medium' | 'high' | 'ultra' | 'custom';
  chunkDistance: number; // 2 to 6 chunks radius
  vegetationDensity: number; // 0.1 to 1.0
  grassRenderDistanceRatio: number; // 0.2 to 1.0 (default 0.67 = 2/3 of render distance)
  flySpeed: number; // 15 to 90 m/s (default 35)
  shadowQuality: 'off' | 'low' | 'medium' | 'high';
  particleCount: number; // 500 to 5000
  pixelRatio: number; // 0.75 to 1.5
  windAnimation: boolean;
  waterReflections: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  ambientEffects: boolean;
  uiSounds: boolean;
  showFps: boolean;
  showCoordinates: boolean;
  showCompass: boolean;
  crosshairStyle: 'cross' | 'dot' | 'off';
}

export interface TerrainModification {
  id: string;
  type: 'raise' | 'lower' | 'flatten' | 'place_object';
  x: number;
  z: number;
  radius?: number;
  amount?: number;
  objectType?: 'oak_tree' | 'pine_tree' | 'palm_tree' | 'cactus' | 'rock' | 'flower' | 'flower_yellow' | 'flower_blue' | 'crystal' | 'grass' | 'short_grass' | 'tall_grass' | 'clover_grass' | 'bush' | 'desert_bush' | 'fallen_log';
  timestamp: number;
}

export interface WorldMetadata {
  id: string;
  name: string;
  seed: number;
  createdAt: string;
  updatedAt: string;
  playTimeSeconds: number;
  config?: WorldConfig;
}

export interface SavedWorldData {
  formatVersion: number;
  compatVersionMin: number;
  appVersion: string;
  metadata: WorldMetadata;
  worldState: {
    seed: number;
    terrainScale: number;
    heightMultiplier: number;
    config?: WorldConfig;
    timeOfDay: number; // 0 to 24 hours
    weather: WeatherType;
    playerPosition: { x: number; y: number; z: number };
    playerRotation: { yaw: number; pitch: number };
    modifications: TerrainModification[];
    customSettings?: Partial<QualitySettings>;
  };
}

export interface BiomeInfo {
  name: string;
  germanName: string;
  color: string;
  temperature: number; // 0 (cold) to 1 (hot)
  humidity: number; // 0 (dry) to 1 (wet)
  vegetationTypes: string[];
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  isFlying: boolean;
  isSprinting: boolean;
  isGrounded: boolean;
  isSwimming?: boolean;
  isClimbing?: boolean;
}
