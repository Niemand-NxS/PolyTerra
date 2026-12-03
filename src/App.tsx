import React, { useState, useCallback, useRef } from 'react';
import { AnimatePresence } from 'motion/react';
import { GameCanvas, GameCanvasControls } from './components/GameCanvas';
import { UIOverlay } from './components/UIOverlay';
import { TouchControls } from './components/TouchControls';
import { SettingsModal } from './components/SettingsModal';
import { WorldManagerModal } from './components/WorldManagerModal';
import { TerraformToolbar } from './components/TerraformToolbar';
import { PhotoModal } from './components/PhotoModal';
import { LoadingOverlay } from './components/LoadingOverlay';
import { StartScreen } from './components/StartScreen';
import {
  loadSettings,
  saveSettings,
} from './game/settings';
import {
  createNewWorldData,
  loadWorldFromSlot,
  saveWorldToSlot,
  listSavedWorlds,
} from './game/saveSystem';
import { SavedWorldData, QualitySettings, BiomeInfo, WeatherType } from './types';
import { soundEngine } from './game/audio';

export default function App() {
  const [settings, setSettings] = useState<QualitySettings>(loadSettings());
  const controlsRef = useRef<GameCanvasControls | null>(null);

  // Start Screen State
  const [inStartScreen, setInStartScreen] = useState<boolean>(true);

  // Loading Progress State
  const [isLoading, setIsLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(10);
  const [loadingMessage, setLoadingMessage] = useState('Initialisiere Welt...');

  // Active world state
  const [world, setWorld] = useState<SavedWorldData>(() => {
    const list = listSavedWorlds();
    if (list.length > 0) {
      const loaded = loadWorldFromSlot(list[0].id);
      if (loaded) return loaded;
    }
    const defaultWorld = createNewWorldData('Smaragd-Tal', 482910);
    saveWorldToSlot(defaultWorld);
    return defaultWorld;
  });

  // Modal Dialogs
  const [showSettings, setShowSettings] = useState(false);
  const [showWorldManager, setShowWorldManager] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  // Terraforming State
  const [isTerraforming, setIsTerraforming] = useState(false);
  const [terraformTool, setTerraformTool] = useState<'raise' | 'lower' | 'flatten' | 'plant'>('raise');
  const [plantType, setPlantType] = useState<'oak_tree' | 'pine_tree' | 'palm_tree' | 'cactus' | 'rock' | 'crystal' | 'grass' | 'short_grass' | 'tall_grass' | 'clover_grass' | 'bush' | 'fallen_log'>('oak_tree');
  const [brushSize, setBrushSize] = useState(6);

  // Real-time HUD State
  const [timeString, setTimeString] = useState('12:00');
  const [biomeInfo, setBiomeInfo] = useState<BiomeInfo | null>(null);
  const [height, setHeight] = useState(20);
  const [temperature, setTemperature] = useState(0.5);
  const [humidity, setHumidity] = useState(0.5);
  const [playerCoords, setPlayerCoords] = useState({ x: 0, y: 20, z: 0 });
  const [fps, setFps] = useState(60);

  // Camera & Audio
  const [cameraMode, setCameraMode] = useState<'first_person' | 'third_person'>('first_person');
  const [isMuted, setIsMuted] = useState(false);

  // Player Flight & Sprinting state for mobile UI sync
  const [isFlying, setIsFlying] = useState(true);
  const [isSprinting, setIsSprinting] = useState(false);

  // Select world from StartScreen or WorldManager
  const handleSelectWorld = (selectedWorld: SavedWorldData) => {
    setIsLoading(true);
    setLoadingProgress(10);
    setLoadingMessage('Gelände & Vegetation neu berechnen...');
    setWorld(selectedWorld);
    saveWorldToSlot(selectedWorld);
    setInStartScreen(false);
  };

  // Save Settings on change
  const handleSettingsChange = (newSettings: QualitySettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  // Save World on modification
  const handleWorldUpdated = (updatedWorld: SavedWorldData) => {
    setWorld(updatedWorld);
    saveWorldToSlot(updatedWorld);
  };

  // Weather change
  const handleChangeWeather = (weather: WeatherType) => {
    const updated: SavedWorldData = {
      ...world,
      worldState: {
        ...world.worldState,
        weather,
      },
    };
    handleWorldUpdated(updated);
  };

  // HUD Update Callback from canvas
  const handleUpdateCanvasState = useCallback(
    (
      newTimeString: string,
      newBiomeInfo: BiomeInfo | null,
      newHeight: number,
      newTemp: number,
      newHum: number,
      newCoords: { x: number; y: number; z: number },
      newFps: number
    ) => {
      setTimeString(newTimeString);
      setBiomeInfo(newBiomeInfo);
      setHeight(newHeight);
      setTemperature(newTemp);
      setHumidity(newHum);
      setPlayerCoords(newCoords);
      setFps(newFps);
    },
    []
  );

  // Loading Progress Callback from canvas
  const handleLoadingProgress = useCallback((prog: number, msg: string) => {
    setLoadingProgress(prog);
    setLoadingMessage(msg);
    if (prog >= 100) {
      setTimeout(() => {
        setIsLoading(false);
      }, 350);
    }
  }, []);

  // Photo / Screenshot capture
  const handleTakePhoto = () => {
    soundEngine.playUiSound('photo');
    const canvas = document.querySelector('canvas');
    if (canvas) {
      const url = canvas.toDataURL('image/png');
      setPhotoUrl(url);
    }
  };

  // Undo last terrain modification
  const handleUndoModification = () => {
    if (world.worldState.modifications.length === 0) return;
    const updatedMods = world.worldState.modifications.slice(0, -1);
    const updatedWorld: SavedWorldData = {
      ...world,
      worldState: {
        ...world.worldState,
        modifications: updatedMods,
      },
    };
    handleWorldUpdated(updatedWorld);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans select-none">
      {inStartScreen ? (
        <>
          <StartScreen
            onSelectWorld={handleSelectWorld}
            onOpenSettings={() => setShowSettings(true)}
          />
          <AnimatePresence>
            {showSettings && (
              <SettingsModal
                settings={settings}
                onChange={handleSettingsChange}
                onClose={() => setShowSettings(false)}
              />
            )}
          </AnimatePresence>
        </>
      ) : (
        <>
          {/* Loading Overlay */}
          <AnimatePresence>
            {isLoading && (
              <LoadingOverlay
                progress={loadingProgress}
                statusMessage={loadingMessage}
                worldName={world.metadata.name}
                seed={world.metadata.seed}
              />
            )}
          </AnimatePresence>

          {/* 3D Canvas Viewport */}
          <GameCanvas
            world={world}
            settings={settings}
            isTerraforming={isTerraforming}
            terraformTool={terraformTool}
            plantType={plantType}
            brushSize={brushSize}
            onWorldUpdated={handleWorldUpdated}
            onUpdateState={handleUpdateCanvasState}
            onLoadingProgress={handleLoadingProgress}
            cameraMode={cameraMode}
            isMuted={isMuted}
            onRegisterControls={(controls) => {
              controlsRef.current = controls;
            }}
          />

          {/* Main HUD Overlay */}
          <UIOverlay
            worldName={world.metadata.name}
            seed={world.metadata.seed}
            timeString={timeString}
            currentWeather={world.worldState.weather}
            onChangeWeather={handleChangeWeather}
            biomeInfo={biomeInfo}
            height={height}
            temperature={temperature}
            humidity={humidity}
            playerCoords={playerCoords}
            fps={fps}
            settings={settings}
            cameraMode={cameraMode}
            onToggleCameraMode={() =>
              setCameraMode((prev) => (prev === 'first_person' ? 'third_person' : 'first_person'))
            }
            isMuted={isMuted}
            onToggleMute={() => setIsMuted((prev) => !prev)}
            isFlying={isFlying}
            onToggleFlight={() => {
              controlsRef.current?.toggleFlight();
              setIsFlying((prev) => !prev);
            }}
            isTerraforming={isTerraforming}
            onToggleTerraform={() => setIsTerraforming((prev) => !prev)}
            onTakePhoto={handleTakePhoto}
            onOpenWorldManager={() => setInStartScreen(true)}
            onOpenSettings={() => setShowSettings(true)}
          />

          {/* Mobile Touch Controls */}
          <TouchControls
            onMove={(f, s) => controlsRef.current?.move(f, s)}
            onRotate={(dy, dp) => controlsRef.current?.rotate(dy, dp)}
            onJump={() => controlsRef.current?.jump()}
            onSetUpInput={(up) => controlsRef.current?.setUpInput(up)}
            onToggleSprint={() => {
              controlsRef.current?.toggleSprint();
              setIsSprinting((prev) => !prev);
            }}
            isSprinting={isSprinting}
          />

          {/* Terraforming Toolbar when active */}
          <AnimatePresence>
            {isTerraforming && (
              <TerraformToolbar
                tool={terraformTool}
                plantType={plantType}
                brushSize={brushSize}
                onSelectTool={(t) => setTerraformTool(t)}
                onSelectPlantType={(p) => setPlantType(p)}
                onChangeBrushSize={(s) => setBrushSize(s)}
                onUndoLast={handleUndoModification}
                onClose={() => setIsTerraforming(false)}
              />
            )}
          </AnimatePresence>

          {/* Settings Modal */}
          <AnimatePresence>
            {showSettings && (
              <SettingsModal
                settings={settings}
                onChange={handleSettingsChange}
                onClose={() => setShowSettings(false)}
              />
            )}
          </AnimatePresence>

          {/* World Manager & Export/Import Modal */}
          <AnimatePresence>
            {showWorldManager && (
              <WorldManagerModal
                currentWorld={world}
                onLoadWorld={handleSelectWorld}
                onClose={() => setShowWorldManager(false)}
              />
            )}
          </AnimatePresence>

          {/* Screenshot Preview Modal */}
          <AnimatePresence>
            {photoUrl && (
              <PhotoModal dataUrl={photoUrl} onClose={() => setPhotoUrl(null)} />
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
