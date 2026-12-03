import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BiomeInfo, QualitySettings, WeatherType } from '../types';
import {
  Compass,
  Sun,
  CloudRain,
  CloudLightning,
  Snowflake,
  Wind,
  Eye,
  Volume2,
  VolumeX,
  Camera,
  Activity,
  MapPin,
  Cloud,
  Thermometer,
  Droplets,
  Mountain,
  Plane,
  Pickaxe,
  Sliders,
  Crosshair,
} from 'lucide-react';

interface UIOverlayProps {
  worldName: string;
  seed: number;
  timeString: string;
  currentWeather: WeatherType;
  onChangeWeather: (weather: WeatherType) => void;
  biomeInfo: BiomeInfo | null;
  height: number;
  temperature: number;
  humidity: number;
  playerCoords: { x: number; y: number; z: number };
  fps: number;
  settings: QualitySettings;
  cameraMode: 'first_person' | 'third_person';
  onToggleCameraMode: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  isFlying: boolean;
  onToggleFlight: () => void;
  isTerraforming: boolean;
  onToggleTerraform: () => void;
  onTakePhoto: () => void;
  onOpenWorldManager: () => void;
  onOpenSettings: () => void;
}

export const UIOverlay: React.FC<UIOverlayProps> = ({
  worldName,
  seed,
  timeString,
  currentWeather,
  onChangeWeather,
  biomeInfo,
  height,
  temperature,
  humidity,
  playerCoords,
  fps,
  settings,
  cameraMode,
  onToggleCameraMode,
  isMuted,
  onToggleMute,
  isFlying,
  onToggleFlight,
  isTerraforming,
  onToggleTerraform,
  onTakePhoto,
  onOpenWorldManager,
  onOpenSettings,
}) => {
  const [showWeatherMenu, setShowWeatherMenu] = useState(false);

  const weatherIcons: Record<WeatherType, React.ReactNode> = {
    clear: <Sun className="w-4 h-4 text-amber-400" />,
    cloudy: <Cloud className="w-4 h-4 text-amber-100/70" />,
    rain: <CloudRain className="w-4 h-4 text-cyan-400" />,
    thunder: <CloudLightning className="w-4 h-4 text-purple-400" />,
    snow: <Snowflake className="w-4 h-4 text-blue-200" />,
    fog: <Wind className="w-4 h-4 text-amber-200/60" />,
    sandstorm: <Wind className="w-4 h-4 text-amber-500" />,
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-3 sm:p-4 select-none">
      {/* Center Screen Crosshair (Configurable) */}
      {settings?.crosshairStyle && settings.crosshairStyle !== 'off' && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-0">
          {settings.crosshairStyle === 'cross' ? (
            <div className="relative flex items-center justify-center opacity-80">
              <div className="w-3 h-[2px] bg-amber-200/90 shadow-sm" />
              <div className="h-3 w-[2px] bg-amber-200/90 shadow-sm absolute" />
              <div className="w-1 h-1 bg-amber-400 absolute" />
            </div>
          ) : (
            <div className="w-2 h-2 bg-amber-300 border border-black/80 shadow-md" />
          )}
        </div>
      )}

      {/* Top Bar HUD */}
      <div className="flex flex-col gap-2 w-full">
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          {/* Top-Left: World Emblem & Optional FPS */}
          <motion.div
            layout
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="flex items-center gap-2 pointer-events-auto"
          >
            <div className="elden-panel border-amber-500/50 p-2 sm:p-2.5 flex items-center gap-2.5">
              <button
                onClick={onOpenWorldManager}
                className="flex items-center gap-2 hover:brightness-125 transition-all text-left"
                title="Welten-Manager"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 bg-amber-500/10 border border-amber-500/40 flex items-center justify-center shrink-0 shadow-inner">
                  <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
                </div>
                <div>
                  <div className="font-cinzel font-bold text-xs text-amber-200 tracking-wider">
                    {worldName}
                  </div>
                  <div className="text-[10px] font-mono text-amber-300/60">
                    Seed: {seed}
                  </div>
                </div>
              </button>

              {settings?.showFps && (
                <>
                  <div className="h-5 w-[1px] bg-amber-500/30" />
                  <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-white bg-black/60 px-2 py-1 border border-amber-500/40">
                    <Activity className="w-3.5 h-3.5 text-white animate-pulse" />
                    {fps} FPS
                  </div>
                </>
              )}
            </div>
          </motion.div>

          {/* Top-Center: Biome & Environment Bar */}
          {biomeInfo && settings?.showCompass && (
            <motion.div
              layout
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="elden-panel border-amber-500/50 px-3.5 py-2 hidden lg:flex items-center gap-4 text-xs pointer-events-auto"
            >
              <div className="flex items-center gap-1.5 font-cinzel font-bold text-amber-300">
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                {biomeInfo.germanName}
              </div>

              <div className="h-4 w-[1px] bg-amber-500/30" />

              <div className="flex items-center gap-3 text-[11px] font-mono text-amber-200/80">
                <span className="flex items-center gap-1">
                  <Thermometer className="w-3 h-3 text-amber-400" />
                  {Math.round(temperature * 35)}°C
                </span>
                <span className="flex items-center gap-1">
                  <Droplets className="w-3 h-3 text-cyan-400" />
                  {Math.round(humidity * 100)}%
                </span>
                <span className="flex items-center gap-1 text-slate-300">
                  <Mountain className="w-3 h-3 text-emerald-400" />
                  {Math.round(height)}m
                </span>
              </div>
            </motion.div>
          )}

          {/* Top-Right: Actions & Weather Controls */}
          <motion.div
            layout
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto"
          >
            {/* Flight Toggle Button */}
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={onToggleFlight}
              className={`h-10 px-3 flex items-center gap-1.5 text-xs font-cinzel font-semibold transition-all border ${
                isFlying
                  ? 'bg-amber-500/30 border-amber-400 text-amber-100 shadow-amber-500/20'
                  : 'elden-panel border-amber-500/40 text-amber-200/80 hover:text-amber-100'
              }`}
              title="Flugmodus umschalten"
            >
              <Plane className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden sm:inline">Fliegen</span>
            </motion.button>

            {/* Terraform Toggle Button */}
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={onToggleTerraform}
              className={`h-10 px-3 flex items-center gap-1.5 text-xs font-cinzel font-semibold transition-all border ${
                isTerraforming
                  ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100 shadow-emerald-500/20'
                  : 'elden-panel border-amber-500/40 text-amber-200/80 hover:text-amber-100'
              }`}
              title="Terraforming Werkzeuge"
            >
              <Pickaxe className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Terraform</span>
            </motion.button>

            {/* Time & Interactive Weather Dropdown */}
            <div className="relative">
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowWeatherMenu(!showWeatherMenu)}
                className="elden-panel border-amber-500/50 h-10 px-3 flex items-center gap-1.5 text-xs font-semibold text-amber-200 hover:brightness-125 transition-all"
              >
                {weatherIcons[currentWeather]}
                <span className="font-mono text-xs tracking-wider">{timeString}</span>
              </motion.button>

              <AnimatePresence>
                {showWeatherMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-12 elden-panel border-amber-500/50 p-1.5 shadow-2xl flex flex-col gap-1 w-48 z-30 text-xs"
                  >
                    {(
                      [
                        { id: 'clear', label: 'Klar / Sonne' },
                        { id: 'cloudy', label: 'Bewölkt' },
                        { id: 'rain', label: 'Regen' },
                        { id: 'thunder', label: 'Gewitter' },
                        { id: 'snow', label: 'Schnee' },
                        { id: 'fog', label: 'Nebel' },
                        { id: 'sandstorm', label: 'Sandsturm' },
                      ] as const
                    ).map((w) => (
                      <button
                        key={w.id}
                        onClick={() => {
                          onChangeWeather(w.id);
                          setShowWeatherMenu(false);
                        }}
                        className={`p-2 text-left flex items-center gap-2 font-medium transition-all ${
                          currentWeather === w.id
                            ? 'bg-amber-500/30 text-amber-100 border border-amber-400 font-cinzel font-semibold'
                            : 'text-amber-200/70 hover:bg-amber-500/20 hover:text-amber-100'
                        }`}
                      >
                        {weatherIcons[w.id]}
                        {w.label}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Perspective Toggle */}
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onToggleCameraMode}
              className="elden-panel border-amber-500/50 w-10 h-10 flex items-center justify-center p-0 text-amber-200 hover:brightness-125 transition-all"
              title="Kameraperspektive"
            >
              <Eye className="w-4 h-4 text-cyan-400" />
            </motion.button>

            {/* Settings Button */}
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onOpenSettings}
              className="elden-panel border-amber-500/50 w-10 h-10 flex items-center justify-center p-0 text-amber-200 hover:brightness-125 transition-all"
              title="Grafik & Optionen"
            >
              <Sliders className="w-4 h-4 text-amber-400" />
            </motion.button>

            {/* Mute Toggle */}
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onToggleMute}
              className="elden-panel border-amber-500/50 w-10 h-10 flex items-center justify-center p-0 text-amber-200 hover:brightness-125 transition-all"
              title="Audio"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-400" />
              )}
            </motion.button>

            {/* Photo Mode */}
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onTakePhoto}
              className="elden-panel border-amber-500/50 w-10 h-10 flex items-center justify-center p-0 text-amber-200 hover:brightness-125 transition-all"
              title="Foto"
            >
              <Camera className="w-4 h-4 text-amber-400" />
            </motion.button>
          </motion.div>
        </div>

        {/* Top Secondary Strip: Positioned ALWAYS at top on Mobile to NEVER overlap Touch Jump Button! */}
        {settings?.showCoordinates && (
          <div className="flex items-center justify-between w-full pointer-events-auto">
            <div className="elden-panel border-amber-500/40 px-3 py-1 text-[11px] font-mono text-amber-200/90 flex items-center gap-2">
              <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>X: {Math.round(playerCoords.x)}</span>
              <span className="text-amber-500/50">|</span>
              <span>Y: {Math.round(playerCoords.y)}</span>
              <span className="text-amber-500/50">|</span>
              <span>Z: {Math.round(playerCoords.z)}</span>
            </div>

            {biomeInfo && (
              <div className="flex lg:hidden elden-panel border-amber-500/40 px-3 py-1 text-[11px] font-cinzel text-amber-300 font-bold">
                {biomeInfo.germanName}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};


