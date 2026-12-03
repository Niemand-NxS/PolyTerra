import { SavedWorldData, WorldMetadata, TerrainModification, WeatherType, WorldConfig } from '../types';

export const CURRENT_FORMAT_VERSION = 2;
export const COMPAT_VERSION_MIN = 1;
export const APP_VERSION = '1.2.0';

const WORLDS_LIST_KEY = 'terrapoly_worlds_list';
const OLD_WORLDS_LIST_KEY = 'terragenesis_worlds_list';
const WORLD_DATA_PREFIX = 'terrapoly_world_';
const OLD_WORLD_DATA_PREFIX = 'terragenesis_world_';

// Default starter world seed generator
export function createNewWorldData(name: string, customSeed?: number, config?: Partial<WorldConfig>): SavedWorldData {
  const seed = customSeed !== undefined ? customSeed : Math.floor(Math.random() * 900000) + 100000;
  const now = new Date().toISOString();
  const id = `world_${Date.now()}_${seed}`;

  const worldConfig: WorldConfig = {
    seed,
    vegetationDensity: config?.vegetationDensity ?? 0.8,
    singleBiome: config?.singleBiome ?? 'all',
    spawnBiome: config?.spawnBiome ?? 'random',
    heightScale: config?.heightScale ?? 1.0,
    minHeightOffset: config?.minHeightOffset ?? 0,
    waterLevel: config?.waterLevel ?? 2.0,
    mountainRoughness: config?.mountainRoughness ?? 1.0,
    dayCycleSpeed: config?.dayCycleSpeed ?? 1.0,
    gravityScale: config?.gravityScale ?? 1.0,
    weatherMode: config?.weatherMode ?? 'dynamic',
    weatherFrequency: config?.weatherFrequency ?? 'normal',
  };

  const metadata: WorldMetadata = {
    id,
    name: name || `Terra-${seed}`,
    seed,
    createdAt: now,
    updatedAt: now,
    playTimeSeconds: 0,
    config: worldConfig,
  };

  return {
    formatVersion: CURRENT_FORMAT_VERSION,
    compatVersionMin: COMPAT_VERSION_MIN,
    appVersion: APP_VERSION,
    metadata,
    worldState: {
      seed,
      terrainScale: 150,
      heightMultiplier: 45,
      config: worldConfig,
      timeOfDay: 12.0,
      weather: 'clear',
      playerPosition: { x: 0, y: 25, z: 0 },
      playerRotation: { yaw: 0, pitch: 0 },
      modifications: [],
    },
  };
}

// Migration pipeline for forward / backward compatibility
export function migrateWorldData(rawData: unknown): SavedWorldData {
  if (!rawData || typeof rawData !== 'object') {
    throw new Error('Ungültige Weltdatei (Kein JSON-Objekt)');
  }

  const data = rawData as Partial<SavedWorldData>;

  // Check version header
  const inputVersion = data.formatVersion || 1;

  if (data.compatVersionMin && data.compatVersionMin > CURRENT_FORMAT_VERSION) {
    console.warn(`Welt stammt aus einer neueren Spielversion (v${inputVersion}). Migration versucht.`);
  }

  // Version 1 -> Version 2 Migration
  const seed = data.metadata?.seed || data.worldState?.seed || 123456;
  const rawConfig = data.worldState?.config || data.metadata?.config;
  const worldConfig: WorldConfig = {
    seed,
    vegetationDensity: rawConfig?.vegetationDensity ?? 0.8,
    singleBiome: rawConfig?.singleBiome ?? 'all',
    spawnBiome: rawConfig?.spawnBiome ?? 'random',
    heightScale: rawConfig?.heightScale ?? 1.0,
    minHeightOffset: rawConfig?.minHeightOffset ?? 0,
    waterLevel: rawConfig?.waterLevel ?? 2.0,
    mountainRoughness: rawConfig?.mountainRoughness ?? 1.0,
    dayCycleSpeed: rawConfig?.dayCycleSpeed ?? 1.0,
    gravityScale: rawConfig?.gravityScale ?? 1.0,
    weatherMode: rawConfig?.weatherMode ?? 'dynamic',
    weatherFrequency: rawConfig?.weatherFrequency ?? 'normal',
  };

  const metadata: WorldMetadata = {
    id: data.metadata?.id || `migrated_${Date.now()}`,
    name: data.metadata?.name || 'Importierte Welt',
    seed,
    createdAt: data.metadata?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    playTimeSeconds: data.metadata?.playTimeSeconds || 0,
    config: worldConfig,
  };

  const modifications: TerrainModification[] = Array.isArray(data.worldState?.modifications)
    ? data.worldState!.modifications
    : [];

  const timeOfDay = typeof data.worldState?.timeOfDay === 'number' ? data.worldState.timeOfDay : 12.0;
  const weather: WeatherType = data.worldState?.weather || 'clear';

  const playerPosition = data.worldState?.playerPosition || { x: 0, y: 25, z: 0 };
  const playerRotation = data.worldState?.playerRotation || { yaw: 0, pitch: 0 };

  const migrated: SavedWorldData = {
    formatVersion: CURRENT_FORMAT_VERSION,
    compatVersionMin: COMPAT_VERSION_MIN,
    appVersion: APP_VERSION,
    metadata,
    worldState: {
      seed,
      terrainScale: data.worldState?.terrainScale || 150,
      heightMultiplier: data.worldState?.heightMultiplier || 45,
      config: worldConfig,
      timeOfDay,
      weather,
      playerPosition,
      playerRotation,
      modifications,
      customSettings: data.worldState?.customSettings,
    },
  };

  return migrated;
}

// LocalStorage operations
export function listSavedWorlds(): WorldMetadata[] {
  try {
    const listRaw = localStorage.getItem(WORLDS_LIST_KEY) || localStorage.getItem(OLD_WORLDS_LIST_KEY);
    if (!listRaw) return [];
    return JSON.parse(listRaw);
  } catch {
    return [];
  }
}

export function saveWorldToSlot(world: SavedWorldData) {
  try {
    world.metadata.updatedAt = new Date().toISOString();
    const list = listSavedWorlds();
    const existingIndex = list.findIndex((w) => w.id === world.metadata.id);

    if (existingIndex >= 0) {
      list[existingIndex] = world.metadata;
    } else {
      list.push(world.metadata);
    }

    localStorage.setItem(WORLDS_LIST_KEY, JSON.stringify(list));
    localStorage.setItem(`${WORLD_DATA_PREFIX}${world.metadata.id}`, JSON.stringify(world));
  } catch {
    console.error('Fehler beim Speichern der Welt in LocalStorage');
  }
}

export function loadWorldFromSlot(id: string): SavedWorldData | null {
  try {
    const raw = localStorage.getItem(`${WORLD_DATA_PREFIX}${id}`) || localStorage.getItem(`${OLD_WORLD_DATA_PREFIX}${id}`);
    if (!raw) return null;
    return migrateWorldData(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function deleteWorldSlot(id: string) {
  try {
    const list = listSavedWorlds().filter((w) => w.id !== id);
    localStorage.setItem(WORLDS_LIST_KEY, JSON.stringify(list));
    localStorage.removeItem(`${WORLD_DATA_PREFIX}${id}`);
  } catch {
    console.error('Fehler beim Löschen der Welt');
  }
}

// Download world JSON file for export
export function exportWorldToFile(world: SavedWorldData) {
  const jsonString = JSON.stringify(world, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const safeName = world.metadata.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  const fileName = `${safeName}_seed${world.metadata.seed}_v${world.formatVersion}.terrapoly`;

  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Import world file
export function importWorldFromFile(file: File): Promise<SavedWorldData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text);
        const migrated = migrateWorldData(parsed);
        saveWorldToSlot(migrated);
        resolve(migrated);
      } catch (err) {
        reject(new Error('Ungültiges Weltdateiformat: ' + (err as Error).message));
      }
    };
    reader.onerror = () => reject(new Error('Fehler beim Lesen der Datei'));
    reader.readAsText(file);
  });
}
