import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { TerrainGenerator, CHUNK_SIZE, WATER_LEVEL } from '../game/terrain';
import { VegetationManager } from '../game/vegetation';
import { DayNightSystem } from '../game/daynight';
import { WeatherSystem } from '../game/weather';
import { PlayerController } from '../game/player';
import { soundEngine } from '../game/audio';
import { QualitySettings, SavedWorldData, BiomeInfo, TerrainModification, BiomeType, WeatherType } from '../types';

export interface GameCanvasControls {
  move: (forward: number, side: number) => void;
  rotate: (deltaYaw: number, deltaPitch: number) => void;
  jump: () => void;
  setUpInput: (up: number) => void;
  toggleFlight: () => void;
  toggleSprint: () => void;
}

export interface GameCanvasProps {
  world: SavedWorldData;
  settings: QualitySettings;
  isTerraforming: boolean;
  terraformTool: 'raise' | 'lower' | 'flatten' | 'plant';
  plantType: 'oak_tree' | 'pine_tree' | 'palm_tree' | 'cactus' | 'rock' | 'crystal' | 'grass' | 'short_grass' | 'tall_grass' | 'clover_grass' | 'bush' | 'fallen_log';
  brushSize: number;
  onWorldUpdated: (updated: SavedWorldData) => void;
  onUpdateState: (
    timeString: string,
    biomeInfo: BiomeInfo | null,
    height: number,
    temp: number,
    hum: number,
    playerCoords: { x: number; y: number; z: number },
    fps: number
  ) => void;
  cameraMode: 'first_person' | 'third_person';
  isMuted: boolean;
  onRegisterControls?: (controls: GameCanvasControls) => void;
  onLoadingProgress?: (progress: number, message: string) => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  world,
  settings,
  isTerraforming,
  terraformTool,
  plantType,
  brushSize,
  onWorldUpdated,
  onUpdateState,
  cameraMode,
  isMuted,
  onRegisterControls,
  onLoadingProgress,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // References to core 3D systems
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const terrainRef = useRef<TerrainGenerator | null>(null);
  const vegetationRef = useRef<VegetationManager | null>(null);
  const dayNightRef = useRef<DayNightSystem | null>(null);
  const weatherRef = useRef<WeatherSystem | null>(null);
  const playerRef = useRef<PlayerController | null>(null);

  const chunksMap = useRef<Map<string, THREE.Group>>(new Map());
  const waterMeshRef = useRef<THREE.Mesh | null>(null);
  const waterUniformsRef = useRef({
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3() },
    uWaterLevel: { value: WATER_LEVEL },
  });

  // Keyboard input state for desktop
  const keysPressed = useRef<Record<string, boolean>>({});

  // Frame timing
  const frameCount = useRef(0);
  const lastFpsTime = useRef(performance.now());
  const currentFps = useRef(60);
  const lastHudTime = useRef(0);
  const lastTerraformTimeRef = useRef(0);
  const weatherTimerRef = useRef(0);

  // Mobile virtual joystick & up button input bridge
  const touchMoveVector = useRef<{ forward: number; side: number }>({ forward: 0, side: 0 });
  const touchUpValue = useRef<number>(0);

  // Mouse & Touch Pointer Drag Look
  const isPointerDownRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasDraggedRef = useRef(false);

  // Register controls for mobile / external UI
  useEffect(() => {
    if (onRegisterControls) {
      onRegisterControls({
        move: (forward: number, side: number) => {
          touchMoveVector.current = { forward, side };
        },
        rotate: (deltaYaw: number, deltaPitch: number) => {
          playerRef.current?.rotate(deltaYaw, deltaPitch);
        },
        jump: () => {
          playerRef.current?.jump();
        },
        setUpInput: (up: number) => {
          touchUpValue.current = up;
        },
        toggleFlight: () => {
          playerRef.current?.toggleFlight();
        },
        toggleSprint: () => {
          if (playerRef.current) {
            playerRef.current.isSprinting = !playerRef.current.isSprinting;
          }
        },
      });
    }
  }, [onRegisterControls]);

  // Initialize and rebuild scene when seed/world changes
  useEffect(() => {
    if (!containerRef.current) return;

    soundEngine.init();
    soundEngine.setMuted(isMuted);

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.FogExp2(0x87ceeb, 0.0035);
    sceneRef.current = scene;

    // Clear any stale chunk references from previous scene builds
    chunksMap.current.forEach((group) => {
      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
        }
      });
    });
    chunksMap.current.clear();

    // Camera setup
    const camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    cameraRef.current = camera;

    // Renderer setup
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.pixelRatio));
    renderer.shadowMap.enabled = settings.shadowQuality !== 'off';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Core Systems Init
    onLoadingProgress?.(15, 'Initialisiere Grafikengine & Shader...');
    const terrain = new TerrainGenerator(world.worldState.seed, world.worldState.config);
    terrain.setModifications(world.worldState.modifications);
    terrainRef.current = terrain;

    onLoadingProgress?.(40, 'Generiere fraktale Geländehöhen & Biome...');
    const vegDensity = world.worldState.config?.vegetationDensity ?? settings.vegetationDensity ?? 0.8;
    const vegetation = new VegetationManager(terrain, vegDensity);
    vegetationRef.current = vegetation;

    onLoadingProgress?.(65, 'Berechne Tag-Nacht-Zyklus & Atmosphärenlicht...');
    const dayNight = new DayNightSystem(scene);
    dayNight.setTime(world.worldState.timeOfDay);
    dayNight.setTimeSpeedMultiplier(world.worldState.config?.dayCycleSpeed ?? 1.0);
    dayNight.setShadowQuality(settings.shadowQuality);
    dayNightRef.current = dayNight;

    const weather = new WeatherSystem(scene, settings.particleCount);
    weather.setWeather(world.worldState.weather);
    weatherRef.current = weather;

    onLoadingProgress?.(85, 'Platziere Vegetation & lade Chunks...');
    const player = new PlayerController(camera, terrain);
    if (world.worldState.playerPosition && (world.worldState.playerPosition.x !== 0 || world.worldState.playerPosition.z !== 0)) {
      player.position.set(
        world.worldState.playerPosition.x,
        world.worldState.playerPosition.y,
        world.worldState.playerPosition.z
      );
    } else if (world.worldState.config?.spawnBiome && world.worldState.config.spawnBiome !== 'random') {
      // Find requested spawn biome position near origin
      const targetBiome = world.worldState.config.spawnBiome;
      let foundX = 0;
      let foundZ = 0;
      let found = false;

      for (let r = 0; r < 500; r += 16) {
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 8) {
          const testX = Math.round(Math.cos(angle) * r);
          const testZ = Math.round(Math.sin(angle) * r);
          if (terrain.getBiome(testX, testZ) === targetBiome) {
            foundX = testX;
            foundZ = testZ;
            found = true;
            break;
          }
        }
        if (found) break;
      }

      if (found) {
        const h = terrain.getHeight(foundX, foundZ);
        player.position.set(foundX, h + 3, foundZ);
      }
    }
    player.setCameraMode(cameraMode);
    playerRef.current = player;

    // Ocean Water Mesh with 3D Animated Wave Shader (dampened near land)
    waterUniformsRef.current.uWaterLevel.value = WATER_LEVEL;
    const waterGeo = new THREE.PlaneGeometry(800, 800, 160, 160);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1f78b4,
      transparent: true,
      opacity: 0.8,
      roughness: 0.1,
      metalness: 0.6,
      flatShading: true,
    });

    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterUniformsRef.current.uTime;
      shader.uniforms.uPlayerPos = waterUniformsRef.current.uPlayerPos;
      shader.uniforms.uWaterLevel = waterUniformsRef.current.uWaterLevel;

      shader.vertexShader = `
        uniform float uTime;
        uniform vec3 uPlayerPos;
        uniform float uWaterLevel;
        ${shader.vertexShader}
      `;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        // World coordinates of this water vertex
        vec2 worldXZ = transformed.xz + uPlayerPos.xz;

        // Estimate terrain height at vertex to calculate water depth near shore
        float landScale = 0.0014;
        float cVal = sin(worldXZ.x * landScale) * cos(worldXZ.y * landScale) * 12.0 + 5.0;
        float hVal = sin(worldXZ.x * 0.012) * cos(worldXZ.y * 0.012) * 4.0;
        float estHeight = cVal + hVal;

        // Water depth: near 0 at shoreline / beach
        float depth = max(0.0, uWaterLevel - estHeight);

        // Shoreline wave damping: calm/flat near land, rolling in deep water
        float waveDamping = clamp(depth / 3.0, 0.0, 1.0);

        float w1 = sin(worldXZ.x * 0.12 + uTime * 2.2) * 0.42;
        float w2 = cos(worldXZ.y * 0.14 + uTime * 1.8) * 0.38;
        float w3 = sin((worldXZ.x + worldXZ.y) * 0.08 + uTime * 1.5) * 0.28;
        float w4 = cos((worldXZ.x * 0.25 - worldXZ.y * 0.2) + uTime * 2.8) * 0.14;

        transformed.y += (w1 + w2 + w3 + w4) * waveDamping;
        `
      );
    };

    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.y = WATER_LEVEL;
    scene.add(water);
    waterMeshRef.current = water;

    // Initial chunk build
    updateChunks(player.position.x, player.position.z);
    onLoadingProgress?.(100, 'Welt einsatzbereit!');

    // Desktop Keyboard Listeners
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = true;
      if (e.code === 'KeyF' && playerRef.current) {
        playerRef.current.toggleFlight();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Resize handler
    const handleResize = () => {
      if (!cameraRef.current || !rendererRef.current) return;
      cameraRef.current.aspect = window.innerWidth / window.innerHeight;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [world.worldState.seed]);

  // Update Weather and Fog in Real-Time
  useEffect(() => {
    if (weatherRef.current && world.worldState.weather) {
      weatherRef.current.setWeather(world.worldState.weather);
    }
  }, [world.worldState.weather]);

  // Dynamic Chunk Loading Logic
  const updateChunks = useCallback((playerX: number, playerZ: number) => {
    if (!sceneRef.current || !terrainRef.current || !vegetationRef.current) return;

    const currentChunkX = Math.floor(playerX / CHUNK_SIZE);
    const currentChunkZ = Math.floor(playerZ / CHUNK_SIZE);
    const dist = settings.chunkDistance;

    const activeKeys = new Set<string>();

    for (let cx = currentChunkX - dist; cx <= currentChunkX + dist; cx++) {
      for (let cz = currentChunkZ - dist; cz <= currentChunkZ + dist; cz++) {
        const key = `${cx}_${cz}`;
        activeKeys.add(key);

        if (!chunksMap.current.has(key)) {
          // Build chunk
          const chunkGroup = new THREE.Group();

          // Terrain geometry
          const geo = terrainRef.current.createChunkGeometry(cx, cz);
          const mat = new THREE.MeshLambertMaterial({
            vertexColors: true,
            flatShading: true,
          });
          const terrainMesh = new THREE.Mesh(geo, mat);
          terrainMesh.userData = { isTerrain: true };
          terrainMesh.receiveShadow = true;
          terrainMesh.castShadow = true;

          // Align mesh to world
          terrainMesh.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
          chunkGroup.add(terrainMesh);

          // Add vegetation
          vegetationRef.current.populateChunk(cx, cz, chunkGroup);

          sceneRef.current.add(chunkGroup);
          chunksMap.current.set(key, chunkGroup);
        }
      }
    }

    // Unload distant chunks and update grass render radius visibility
    const grassMaxDist = (settings.chunkDistance * CHUNK_SIZE) * (settings.grassRenderDistanceRatio ?? 0.67);

    chunksMap.current.forEach((group, key) => {
      if (!activeKeys.has(key)) {
        sceneRef.current?.remove(group);
        group.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
          }
        });
        chunksMap.current.delete(key);
      } else {
        // Toggle grass visibility dynamically based on configurable grass radius ratio
        const parts = key.split('_');
        const cx = parseInt(parts[0], 10);
        const cz = parseInt(parts[1], 10);
        const chunkCenterX = cx * CHUNK_SIZE + CHUNK_SIZE / 2;
        const chunkCenterZ = cz * CHUNK_SIZE + CHUNK_SIZE / 2;
        const distToPlayer = Math.hypot(chunkCenterX - playerX, chunkCenterZ - playerZ);

        const grassGroup = group.getObjectByName('grass_group');
        if (grassGroup) {
          grassGroup.visible = distToPlayer <= grassMaxDist;
        }
      }
    });

    // Keep water centered around player
    if (waterMeshRef.current) {
      waterMeshRef.current.position.x = playerX;
      waterMeshRef.current.position.z = playerZ;
    }
  }, [settings.chunkDistance, settings.grassRenderDistanceRatio]);

  // Synchronize player fly speed on settings update
  useEffect(() => {
    if (playerRef.current && settings.flySpeed !== undefined) {
      playerRef.current.setFlySpeed(settings.flySpeed);
    }
  }, [settings.flySpeed]);

  // Synchronize Terrain Modifications & Rebuild Chunks on Change
  useEffect(() => {
    if (terrainRef.current) {
      terrainRef.current.setModifications(world.worldState.modifications);
      if (sceneRef.current) {
        chunksMap.current.forEach((group) => {
          sceneRef.current?.remove(group);
          group.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.geometry.dispose();
            }
          });
        });
        chunksMap.current.clear();
        if (playerRef.current) {
          updateChunks(playerRef.current.position.x, playerRef.current.position.z);
        }
      }
    }
  }, [world.worldState.modifications, updateChunks]);

  // Main Animation Loop
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();

    const animate = () => {
      animId = requestAnimationFrame(animate);

      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      // FPS Counter
      frameCount.current++;
      if (now - lastFpsTime.current >= 1000) {
        currentFps.current = Math.round((frameCount.current * 1000) / (now - lastFpsTime.current));
        frameCount.current = 0;
        lastFpsTime.current = now;
      }

      if (playerRef.current && terrainRef.current && dayNightRef.current && weatherRef.current && rendererRef.current && sceneRef.current && cameraRef.current) {
        // Desktop keyboard movement & mobile input calculations
        let forward = touchMoveVector.current.forward;
        let side = touchMoveVector.current.side;
        let up = touchUpValue.current;

        if (keysPressed.current['KeyW'] || keysPressed.current['ArrowUp']) forward += 1;
        if (keysPressed.current['KeyS'] || keysPressed.current['ArrowDown']) forward -= 1;
        if (keysPressed.current['KeyA'] || keysPressed.current['ArrowLeft']) side -= 1;
        if (keysPressed.current['KeyD'] || keysPressed.current['ArrowRight']) side += 1;
        if (keysPressed.current['Space']) up += 1;
        if (keysPressed.current['KeyE'] || keysPressed.current['KeyC'] || keysPressed.current['ControlLeft']) up -= 1;
        if (keysPressed.current['ShiftLeft'] || keysPressed.current['ShiftRight']) {
          playerRef.current.isSprinting = true;
        } else {
          playerRef.current.isSprinting = false;
        }

        playerRef.current.move(forward, side, up, delta, vegetationRef.current ?? undefined);

        const pos = playerRef.current.position;
        updateChunks(pos.x, pos.z);

        // Day/Night & Weather updates
        const skyColors = dayNightRef.current.update(delta, pos);
        sceneRef.current.background = skyColors.skyTop;
        if (sceneRef.current.fog) {
          sceneRef.current.fog.color = skyColors.fogColor;
        }

        // Biome-driven weather cycle
        const wMode = world.worldState.config?.weatherMode ?? 'dynamic';
        const wFreq = world.worldState.config?.weatherFrequency ?? 'normal';
        if (wMode === 'dynamic') {
          weatherTimerRef.current += delta;
          const intervalSecs = wFreq === 'frequent' ? 120 : wFreq === 'rare' ? 600 : 300;
          if (weatherTimerRef.current >= intervalSecs) {
            weatherTimerRef.current = 0;
            const currentBiome = terrainRef.current.getBiome(pos.x, pos.z);
            const getBiomeDrivenWeather = (b: BiomeType): WeatherType => {
              const rand = Math.random();
              if (b === 'desert') return rand < 0.4 ? 'sandstorm' : rand < 0.75 ? 'clear' : 'cloudy';
              if (b === 'snow' || b === 'alpine') return rand < 0.4 ? 'snow' : rand < 0.65 ? 'fog' : rand < 0.85 ? 'cloudy' : 'clear';
              if (b === 'forest') return rand < 0.35 ? 'rain' : rand < 0.5 ? 'thunder' : rand < 0.7 ? 'fog' : rand < 0.88 ? 'cloudy' : 'clear';
              if (b === 'plains') return rand < 0.4 ? 'clear' : rand < 0.7 ? 'cloudy' : rand < 0.88 ? 'rain' : 'thunder';
              return rand < 0.5 ? 'clear' : rand < 0.8 ? 'cloudy' : rand < 0.95 ? 'rain' : 'fog';
            };
            const nextW = getBiomeDrivenWeather(currentBiome);
            if (nextW !== world.worldState.weather) {
              weatherRef.current.setWeather(nextW);
              onWorldUpdated({
                ...world,
                worldState: {
                  ...world.worldState,
                  weather: nextW,
                },
              });
            }
          }
        } else if (world.worldState.weather !== wMode) {
          weatherRef.current.setWeather(wMode);
        }

        weatherRef.current.update(delta, pos);

        // Update 2D interactive grass shader (wind + player bending)
        if (vegetationRef.current) {
          vegetationRef.current.update(delta, pos);
        }

        // Update water wave animation
        if (waterUniformsRef.current) {
          waterUniformsRef.current.uTime.value += delta;
          waterUniformsRef.current.uPlayerPos.value.copy(pos);
          if (waterMeshRef.current) {
            waterMeshRef.current.position.x = pos.x;
            waterMeshRef.current.position.z = pos.z;
          }
        }

        // Render
        rendererRef.current.render(sceneRef.current, cameraRef.current);

        // Throttled HUD State Update (5-6 times per second max)
        if (now - lastHudTime.current > 180) {
          lastHudTime.current = now;
          const biome = terrainRef.current.getBiome(pos.x, pos.z);
          const biomeInfo = terrainRef.current.getBiomeInfo(biome);
          const height = terrainRef.current.getHeight(pos.x, pos.z);
          const temp = terrainRef.current.getTemperature(pos.x, pos.z, height);
          const hum = terrainRef.current.getHumidity(pos.x, pos.z);

          onUpdateState(
            dayNightRef.current.getFormattedTime(),
            biomeInfo,
            height,
            temp,
            hum,
            { x: pos.x, y: pos.y, z: pos.z },
            currentFps.current
          );
        }
      }
    };

    animate();
    return () => cancelAnimationFrame(animId);
  }, [updateChunks, onUpdateState]);

  // Brush Ring Indicator
  const brushRingRef = useRef<THREE.Mesh | null>(null);
  const pointerDownPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Initialize Brush Ring for Terraforming
  useEffect(() => {
    if (!sceneRef.current) return;
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.visible = false;
    ringMesh.renderOrder = 999;
    sceneRef.current.add(ringMesh);
    brushRingRef.current = ringMesh;

    return () => {
      if (sceneRef.current && ringMesh) {
        sceneRef.current.remove(ringMesh);
        ringGeo.dispose();
        ringMat.dispose();
      }
    };
  }, []);

  // Rebuild individual chunk mesh & vegetation
  const rebuildChunk = useCallback((cx: number, cz: number) => {
    if (!sceneRef.current || !terrainRef.current || !vegetationRef.current) return;
    const key = `${cx}_${cz}`;
    const oldGroup = chunksMap.current.get(key);
    if (oldGroup) {
      sceneRef.current.remove(oldGroup);
      oldGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
        }
      });
      chunksMap.current.delete(key);
    }

    const chunkGroup = new THREE.Group();
    const geo = terrainRef.current.createChunkGeometry(cx, cz);
    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
    });
    const terrainMesh = new THREE.Mesh(geo, mat);
    terrainMesh.userData = { isTerrain: true };
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    terrainMesh.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
    chunkGroup.add(terrainMesh);

    vegetationRef.current.populateChunk(cx, cz, chunkGroup);

    sceneRef.current.add(chunkGroup);
    chunksMap.current.set(key, chunkGroup);
  }, []);

  // Rebuild all chunks covering a specific world position & radius
  const rebuildChunksAround = useCallback((centerX: number, centerZ: number, radius: number) => {
    const minCx = Math.floor((centerX - radius - 2) / CHUNK_SIZE);
    const maxCx = Math.floor((centerX + radius + 2) / CHUNK_SIZE);
    const minCz = Math.floor((centerZ - radius - 2) / CHUNK_SIZE);
    const maxCz = Math.floor((centerZ + radius + 2) / CHUNK_SIZE);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = `${cx}_${cz}`;
        if (chunksMap.current.has(key)) {
          rebuildChunk(cx, cz);
        }
      }
    }
  }, [rebuildChunk]);

  // Keep terrain modifications in sync with world state (handles undo & external updates)
  useEffect(() => {
    if (terrainRef.current) {
      terrainRef.current.setModifications(world.worldState.modifications);
      chunksMap.current.forEach((_, key) => {
        const parts = key.split('_');
        const cx = parseInt(parts[0], 10);
        const cz = parseInt(parts[1], 10);
        rebuildChunk(cx, cz);
      });
    }
  }, [world.worldState.modifications, rebuildChunk]);

  // Click / Tap Terraforming Raycast Handler
  const triggerTerraformAtPoint = useCallback((clientX: number, clientY: number) => {
    if (!cameraRef.current || !sceneRef.current || !terrainRef.current) return;

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );

    raycaster.setFromCamera(mouse, cameraRef.current);

    // Target terrain meshes specifically
    const terrainMeshes: THREE.Object3D[] = [];
    chunksMap.current.forEach((group) => {
      group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh && child.userData.isTerrain) {
          terrainMeshes.push(child);
        }
      });
    });

    const intersects = raycaster.intersectObjects(terrainMeshes, true);
    if (intersects.length > 0) {
      const point = intersects[0].point;

      const newMod: TerrainModification = {
        id: `mod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        type: terraformTool === 'plant' ? 'place_object' : terraformTool,
        x: point.x,
        z: point.z,
        radius: brushSize,
        amount: terraformTool === 'raise' ? 3.0 : terraformTool === 'lower' ? -3.0 : point.y,
        objectType: plantType,
        timestamp: Date.now(),
      };

      // Add to terrain generator instantly
      terrainRef.current.addModification(newMod);
      soundEngine.playUiSound('terraform');

      // Rebuild 3D mesh for affected chunks instantly
      rebuildChunksAround(point.x, point.z, brushSize + 4);

      const updatedMods = [...world.worldState.modifications, newMod];
      const updatedWorld: SavedWorldData = {
        ...world,
        worldState: {
          ...world.worldState,
          modifications: updatedMods,
        },
      };

      onWorldUpdated(updatedWorld);
    }
  }, [brushSize, onWorldUpdated, plantType, rebuildChunksAround, terraformTool, world]);

  // Pointer Drag & Pointer Lock Event Handler
  useEffect(() => {
    const dom = containerRef.current;
    if (!dom) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      isPointerDownRef.current = true;
      pointerDownPos.current = { x: e.clientX, y: e.clientY };
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      hasDraggedRef.current = false;

      if (isTerraforming) {
        lastTerraformTimeRef.current = Date.now();
        triggerTerraformAtPoint(e.clientX, e.clientY);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      // Update Brush Ring position if terraforming
      if (isTerraforming && cameraRef.current && sceneRef.current && brushRingRef.current) {
        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2(
          (e.clientX / window.innerWidth) * 2 - 1,
          -(e.clientY / window.innerHeight) * 2 + 1
        );
        raycaster.setFromCamera(mouse, cameraRef.current);

        const terrainMeshes: THREE.Object3D[] = [];
        chunksMap.current.forEach((group) => {
          group.traverse((child) => {
            if ((child as THREE.Mesh).isMesh && child.userData.isTerrain) {
              terrainMeshes.push(child);
            }
          });
        });

        const intersects = raycaster.intersectObjects(terrainMeshes, true);
        if (intersects.length > 0) {
          brushRingRef.current.position.set(intersects[0].point.x, intersects[0].point.y + 0.15, intersects[0].point.z);
          brushRingRef.current.scale.set(brushSize, 1, brushSize);
          brushRingRef.current.visible = true;

          // Continuous painting when holding down pointer
          if (isPointerDownRef.current) {
            const now = Date.now();
            if (now - lastTerraformTimeRef.current > 140) {
              lastTerraformTimeRef.current = now;
              triggerTerraformAtPoint(e.clientX, e.clientY);
            }
          }
        } else {
          brushRingRef.current.visible = false;
        }
      } else if (brushRingRef.current) {
        brushRingRef.current.visible = false;
      }

      if (document.pointerLockElement === dom && playerRef.current) {
        playerRef.current.rotate(e.movementX * 0.0025, e.movementY * 0.0025);
        return;
      }

      if (isPointerDownRef.current && playerRef.current && !isTerraforming) {
        const dx = e.clientX - lastPointerRef.current.x;
        const dy = e.clientY - lastPointerRef.current.y;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
          hasDraggedRef.current = true;
        }
        playerRef.current.rotate(dx * 0.003, dy * 0.003);
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (isPointerDownRef.current) {
        if (!isTerraforming && !hasDraggedRef.current && !document.pointerLockElement) {
          dom.requestPointerLock?.();
        }
      }
      isPointerDownRef.current = false;
    };

    dom.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      dom.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      if (brushRingRef.current) brushRingRef.current.visible = false;
    };
  }, [brushSize, isTerraforming, triggerTerraformAtPoint]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full ${isTerraforming ? 'cursor-crosshair' : 'cursor-grab'}`}
    />
  );
};
