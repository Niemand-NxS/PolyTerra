import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { BiomeType, BiomeInfo, TerrainModification, WorldConfig } from '../types';

export const CHUNK_SIZE = 64; // Size of chunk in world units
export const CHUNK_SEGMENTS = 32; // Resolution of terrain grid per chunk
export let WATER_LEVEL = 2;

// Seeded pseudo-random generator
function Alea(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return function () {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class TerrainGenerator {
  private seed: number;
  private config: WorldConfig;
  private noise2DHeight: ReturnType<typeof createNoise2D>;
  private noise2DDetail: ReturnType<typeof createNoise2D>;
  private noise2DTemp: ReturnType<typeof createNoise2D>;
  private noise2DHum: ReturnType<typeof createNoise2D>;

  private modifications: TerrainModification[] = [];

  constructor(seed: number, config?: Partial<WorldConfig>, modifications?: TerrainModification[]) {
    this.seed = seed;
    this.modifications = modifications ? [...modifications] : [];
    this.config = {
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

    WATER_LEVEL = this.config.waterLevel;

    const prng1 = Alea(seed);
    const prng2 = Alea(seed + 101);
    const prng3 = Alea(seed + 202);
    const prng4 = Alea(seed + 303);

    this.noise2DHeight = createNoise2D(prng1);
    this.noise2DDetail = createNoise2D(prng2);
    this.noise2DTemp = createNoise2D(prng3);
    this.noise2DHum = createNoise2D(prng4);
  }

  public getConfig(): WorldConfig {
    return this.config;
  }

  public setModifications(mods: TerrainModification[]) {
    this.modifications = mods;
  }

  public addModification(mod: TerrainModification) {
    this.modifications.push(mod);
  }

  public getModifications(): TerrainModification[] {
    return this.modifications;
  }

  public getSeed(): number {
    return this.seed;
  }

  // Get procedural height at world coordinate (x, z)
  public getHeight(x: number, z: number): number {
    // Multi-octave domain warping noise for organic terrain features
    const warpX = this.noise2DDetail(x * 0.0018, z * 0.0018) * 24;
    const warpZ = this.noise2DTemp(x * 0.0018, z * 0.0018) * 24;

    const wx = x + warpX;
    const wz = z + warpZ;

    const continentalScale = 0.0014; // Broad landmass, lakes, and ocean basins
    const mountainRegionScale = 0.0011; // Region mask determining where mountain ranges spawn
    const ridgeScale = 0.005;        // Mountain ridge detail
    const hillScale = 0.012;         // Smoother, rolling hills
    const detailScale = 0.035;       // Soft surface roughness

    const cNoise = this.noise2DHeight(wx * continentalScale, wz * continentalScale);
    const mRegion = this.noise2DTemp(wx * mountainRegionScale, wz * mountainRegionScale);
    const rNoise = this.noise2DDetail(wx * ridgeScale, wz * ridgeScale);
    const hNoise = this.noise2DHeight(wx * hillScale, wz * hillScale);
    const dNoise = this.noise2DDetail(wx * detailScale, wz * detailScale);

    // Ridge noise calculation for natural alpine peaks
    const ridge = 1.0 - Math.abs(rNoise);
    const sharpExponent = THREE.MathUtils.lerp(1.5, 2.5, Math.min(1.0, this.config.mountainRoughness));
    const sharpRidge = Math.pow(ridge, sharpExponent);

    // Mountain mask: mountains appear in distinct mountain range regions
    const mountainFactor = mRegion > 0.25 ? Math.pow((mRegion - 0.25) * 1.33, 1.4) : 0;

    // River valley / canyon cutter noise
    const riverNoise = Math.abs(this.noise2DHum(wx * 0.0028, wz * 0.0028));
    const riverDepth = Math.max(0, 1.0 - Math.pow(riverNoise * 4.0, 2)) * 8;

    // Plateau modifier
    const plateauNoise = this.noise2DHeight(wx * 0.0035, wz * 0.0035);
    const plateauFactor = (plateauNoise > 0.48 && mountainFactor > 0.1)
      ? Math.min(1.0, (plateauNoise - 0.48) * 3) * 10
      : 0;

    // Calculate base height (smoother transitions, dNoise reduced for smoother ground)
    const mHeightScale = 38 * this.config.mountainRoughness;
    let rawHeight = 5 + (cNoise * 12) + (mountainFactor * sharpRidge * mHeightScale) + (hNoise * 4.2) + (dNoise * 0.6) + plateauFactor - riverDepth;

    // Apply height scale & min height offset from WorldConfig
    let baseHeight = rawHeight * this.config.heightScale + this.config.minHeightOffset;

    // Smooth ocean bed & lake drop below water level
    const wl = this.config.waterLevel;
    if (baseHeight < wl) {
      baseHeight = wl - Math.pow(wl - baseHeight, 0.85) * 1.2;
    }

    // Apply manual terrain modifications (terraforming)
    for (const mod of this.modifications) {
      if (mod.type === 'place_object') continue;
      const dx = x - mod.x;
      const dz = z - mod.z;
      const distSq = dx * dx + dz * dz;
      const radius = mod.radius || 5;
      const radSq = radius * radius;

      if (distSq < radSq) {
        const falloff = Math.cos((Math.sqrt(distSq) / radius) * (Math.PI / 2));
        if (mod.type === 'raise') {
          baseHeight += (mod.amount || 3) * falloff;
        } else if (mod.type === 'lower') {
          baseHeight -= (mod.amount || 3) * falloff;
        } else if (mod.type === 'flatten') {
          const targetY = mod.amount || 5;
          baseHeight = THREE.MathUtils.lerp(baseHeight, targetY, falloff * 0.8);
        }
      }
    }

    return baseHeight;
  }

  // Get temperature (0 cold to 1 hot)
  public getTemperature(x: number, z: number, height: number): number {
    const scale = 0.002;
    const baseTemp = (this.noise2DTemp(x * scale, z * scale) + 1) * 0.5;
    // Higher elevation reduces temperature
    const heightCooling = Math.max(0, height) * 0.01;
    return Math.max(0, Math.min(1, baseTemp - heightCooling));
  }

  // Get humidity (0 dry to 1 wet)
  public getHumidity(x: number, z: number): number {
    const scale = 0.002;
    return (this.noise2DHum(x * scale, z * scale) + 1) * 0.5;
  }

  // Determine Biome at world (x, z)
  public getBiome(x: number, z: number): BiomeType {
    // Single biome override option
    if (this.config.singleBiome && this.config.singleBiome !== 'all') {
      return this.config.singleBiome;
    }

    const height = this.getHeight(x, z);
    const temp = this.getTemperature(x, z, height);
    const hum = this.getHumidity(x, z);

    if (height < WATER_LEVEL - 0.5) return 'ocean';
    if (height < WATER_LEVEL + 1.8) return 'beach';
    if (temp < 0.22 || height > 55) return 'snow';
    if (height > 35) return 'alpine';
    if (temp > 0.65 && hum < 0.32) return 'desert';
    if (hum > 0.48) return 'forest';
    return 'plains';
  }

  public getBiomeInfo(biome: BiomeType): BiomeInfo {
    switch (biome) {
      case 'ocean':
        return { name: 'Ocean', germanName: 'Ozean / Tiefwasser', color: '#1a5276', temperature: 0.5, humidity: 1.0, vegetationTypes: [] };
      case 'beach':
        return { name: 'Beach', germanName: 'Sandstrand', color: '#f5cba7', temperature: 0.7, humidity: 0.5, vegetationTypes: ['palm_tree', 'driftwood'] };
      case 'plains':
        return { name: 'Plains', germanName: 'Grassteppe / Wiese', color: '#52be80', temperature: 0.5, humidity: 0.5, vegetationTypes: ['oak_tree', 'flower', 'rock'] };
      case 'forest':
        return { name: 'Forest', germanName: 'Dichter Mischwald', color: '#1e8449', temperature: 0.5, humidity: 0.8, vegetationTypes: ['oak_tree', 'pine_tree', 'birch_tree', 'bush', 'flower'] };
      case 'desert':
        return { name: 'Desert', germanName: 'Heiße Wüste', color: '#f39c12', temperature: 0.9, humidity: 0.1, vegetationTypes: ['cactus', 'dead_shrub', 'desert_rock'] };
      case 'alpine':
        return { name: 'Alpine', germanName: 'Alpines Hochland', color: '#7f8c8d', temperature: 0.3, humidity: 0.4, vegetationTypes: ['pine_tree', 'rock', 'shrub'] };
      case 'snow':
        return { name: 'Snow Peaks', germanName: 'Verschneite Gipfel', color: '#ecf0f1', temperature: 0.1, humidity: 0.6, vegetationTypes: ['pine_tree', 'crystal'] };
    }
  }

  // Get Color for Vertex based on biome, slope, height
  private getVertexColor(x: number, z: number, height: number, normalY: number): THREE.Color {
    const biome = this.getBiome(x, z);
    const color = new THREE.Color();

    // Steep cliffs are rocky regardless of biome
    if (normalY < 0.7 && height > WATER_LEVEL + 1) {
      color.setHSL(0.08, 0.1, 0.3 + normalY * 0.2); // Dark cliff rock
      return color;
    }

    switch (biome) {
      case 'ocean':
        color.setHex(0x196f3d); // Sandy ocean bed
        break;
      case 'beach':
        color.setHex(0xe5c158); // Sand
        break;
      case 'plains':
        color.setHex(0x48a853); // Bright grass
        break;
      case 'forest':
        color.setHex(0x277d33); // Dark forest grass
        break;
      case 'desert':
        color.setHex(0xdfa343); // Warm dune sand
        break;
      case 'alpine':
        color.setHex(0x6e7e85); // Alpine slate
        break;
      case 'snow':
        color.setHex(0xf0f4f8); // White snow
        break;
    }

    // Add subtle height & noise variation to prevent flat color look
    const variation = (this.noise2DDetail(x * 0.1, z * 0.1) * 0.08);
    color.r = Math.max(0, Math.min(1, color.r + variation));
    color.g = Math.max(0, Math.min(1, color.g + variation));
    color.b = Math.max(0, Math.min(1, color.b + variation));

    return color;
  }

  // Generate geometry for a single Chunk
  public createChunkGeometry(chunkX: number, chunkZ: number): THREE.BufferGeometry {
    const geometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, CHUNK_SEGMENTS, CHUNK_SEGMENTS);
    geometry.rotateX(-Math.PI / 2);

    const posAttr = geometry.attributes.position;
    const vertexCount = posAttr.count;

    const colors: number[] = new Array(vertexCount * 3);
    const worldX0 = chunkX * CHUNK_SIZE;
    const worldZ0 = chunkZ * CHUNK_SIZE;

    // 1st pass: Calculate heights
    for (let i = 0; i < vertexCount; i++) {
      const localX = posAttr.getX(i);
      const localZ = posAttr.getZ(i);
      const worldX = worldX0 + localX;
      const worldZ = worldZ0 + localZ;

      const h = this.getHeight(worldX, worldZ);
      posAttr.setY(i, h);
    }

    geometry.computeVertexNormals();
    const normalAttr = geometry.attributes.normal;

    // 2nd pass: Vertex colors based on calculated height & normals
    for (let i = 0; i < vertexCount; i++) {
      const localX = posAttr.getX(i);
      const localZ = posAttr.getZ(i);
      const worldX = worldX0 + localX;
      const worldZ = worldZ0 + localZ;

      const h = posAttr.getY(i);
      const ny = normalAttr.getY(i);

      const c = this.getVertexColor(worldX, worldZ, h, ny);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
  }
}
