import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Plus, Trash2, Download, Upload, Settings, Sparkles, Compass, Trees, Mountain, Sun, Snowflake, Layers } from 'lucide-react';
import { SavedWorldData, WorldMetadata, WorldConfig, BiomeType } from '../types';
import { listSavedWorlds, loadWorldFromSlot, saveWorldToSlot, deleteWorldSlot, createNewWorldData, exportWorldToFile, importWorldFromFile } from '../game/saveSystem';
import { soundEngine } from '../game/audio';

interface StartScreenProps {
  onSelectWorld: (world: SavedWorldData) => void;
  onOpenSettings: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({ onSelectWorld, onOpenSettings }) => {
  const [activeTab, setActiveTab] = useState<'main' | 'select' | 'create'>('main');
  const [savedWorlds, setSavedWorlds] = useState<WorldMetadata[]>([]);
  const [selectedWorldId, setSelectedWorldId] = useState<string | null>(null);

  // New World Form State
  const [worldName, setWorldName] = useState('Neue Welt');
  const [customSeed, setCustomSeed] = useState<string>('');
  const [vegetationDensity, setVegetationDensity] = useState(0.8);
  const [spawnBiome, setSpawnBiome] = useState<'random' | BiomeType>('random');
  const [singleBiome, setSingleBiome] = useState<'all' | BiomeType>('all');
  const [heightScale, setHeightScale] = useState(1.0);
  const [minHeightOffset, setMinHeightOffset] = useState(0);
  const [waterLevel, setWaterLevel] = useState(2.0);
  const [mountainRoughness, setMountainRoughness] = useState(1.0);
  const [dayCycleSpeed, setDayCycleSpeed] = useState(1.0);
  const [gravityScale, setGravityScale] = useState(1.0);
  const [weatherMode, setWeatherMode] = useState<WorldConfig['weatherMode']>('dynamic');
  const [weatherFrequency, setWeatherFrequency] = useState<WorldConfig['weatherFrequency']>('normal');

  // Splash texts like Minecraft
  const splashTexts = [
    '* Curved Trees & Phototropism!',
    '* Irregular Craggy Rocks!',
    '* Custom World Generation!',
    '* Real Biomes & Collision System!',
    '* Procedural Nature Simulation!',
  ];
  const [currentSplash, setCurrentSplash] = useState(splashTexts[0]);

  useEffect(() => {
    refreshWorldsList();
    const interval = setInterval(() => {
      const rand = Math.floor(Math.random() * splashTexts.length);
      setCurrentSplash(splashTexts[rand]);
    }, 4500);
    return () => clearInterval(interval);
  }, []);

  const refreshWorldsList = () => {
    const list = listSavedWorlds();
    setSavedWorlds(list);
    if (list.length > 0 && !selectedWorldId) {
      setSelectedWorldId(list[0].id);
    }
  };

  const handleCreateWorld = () => {
    soundEngine.playUiSound('click');
    const parsedSeed = customSeed.trim() ? parseInt(customSeed, 10) : undefined;
    const config: Partial<WorldConfig> = {
      vegetationDensity,
      singleBiome,
      spawnBiome,
      heightScale,
      minHeightOffset,
      waterLevel,
      mountainRoughness,
      dayCycleSpeed,
      gravityScale,
      weatherMode,
      weatherFrequency,
    };

    const newWorld = createNewWorldData(worldName.trim() || 'Neue Welt', parsedSeed, config);
    saveWorldToSlot(newWorld);
    refreshWorldsList();
    onSelectWorld(newWorld);
  };

  const handlePlaySelected = () => {
    if (!selectedWorldId) return;
    soundEngine.playUiSound('click');
    const loaded = loadWorldFromSlot(selectedWorldId);
    if (loaded) {
      onSelectWorld(loaded);
    }
  };

  const handleDeleteWorld = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playUiSound('click');
    if (confirm('Möchtest du diese Welt wirklich unwiderruflich löschen?')) {
      deleteWorldSlot(id);
      if (selectedWorldId === id) setSelectedWorldId(null);
      refreshWorldsList();
    }
  };

  const handleExportWorld = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playUiSound('click');
    const loaded = loadWorldFromSlot(id);
    if (loaded) exportWorldToFile(loaded);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const imported = await importWorldFromFile(file);
        refreshWorldsList();
        setSelectedWorldId(imported.metadata.id);
        alert(`Welt "${imported.metadata.name}" erfolgreich importiert!`);
      } catch (err) {
        alert((err as Error).message);
      }
    }
  };

  const applyPreset = (type: 'forest' | 'desert' | 'arctic' | 'extreme' | 'classic') => {
    soundEngine.playUiSound('click');
    if (type === 'forest') {
      setWorldName('Dichter Wald');
      setVegetationDensity(1.0);
      setSingleBiome('forest');
      setSpawnBiome('forest');
      setHeightScale(1.1);
      setMinHeightOffset(2);
      setWaterLevel(2.0);
      setMountainRoughness(0.8);
      setDayCycleSpeed(1.0);
      setGravityScale(1.0);
    } else if (type === 'desert') {
      setWorldName('Endlose Wüste');
      setVegetationDensity(0.4);
      setSingleBiome('desert');
      setSpawnBiome('desert');
      setHeightScale(0.8);
      setMinHeightOffset(0);
      setWaterLevel(1.0);
      setMountainRoughness(0.5);
      setDayCycleSpeed(1.5);
      setGravityScale(1.0);
    } else if (type === 'arctic') {
      setWorldName('Arktische Eiswüste');
      setVegetationDensity(0.5);
      setSingleBiome('snow');
      setSpawnBiome('snow');
      setHeightScale(1.4);
      setMinHeightOffset(5);
      setWaterLevel(3.0);
      setMountainRoughness(1.2);
      setDayCycleSpeed(0.8);
      setGravityScale(1.0);
    } else if (type === 'extreme') {
      setWorldName('Extremes Gebirge');
      setVegetationDensity(0.8);
      setSingleBiome('all');
      setSpawnBiome('alpine');
      setHeightScale(2.2);
      setMinHeightOffset(8);
      setWaterLevel(1.5);
      setMountainRoughness(1.8);
      setDayCycleSpeed(1.0);
      setGravityScale(1.0);
    } else {
      setWorldName('Klassische Welt');
      setVegetationDensity(0.8);
      setSingleBiome('all');
      setSpawnBiome('random');
      setHeightScale(1.0);
      setMinHeightOffset(0);
      setWaterLevel(2.0);
      setMountainRoughness(1.0);
      setDayCycleSpeed(1.0);
      setGravityScale(1.0);
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-between p-4 md:p-8 bg-slate-950 text-amber-100 font-sans select-none overflow-y-auto">
      {/* Background Pattern */}
      <div className="absolute inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:20px_20px] opacity-30 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-900/90 to-slate-950 pointer-events-none" />

      {/* HEADER TITLE LOGO */}
      <motion.div
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 flex flex-col items-center mt-6 md:mt-10 text-center"
      >
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2.5 bg-amber-500/10 border border-amber-500/40 rounded shadow-lg shadow-amber-900/20">
            <Layers className="w-8 h-8 text-amber-400" />
          </div>
          <h1 className="font-cinzel text-4xl md:text-6xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] uppercase">
            TERRAPOLY
          </h1>
        </div>
        <p className="font-cinzel text-xs md:text-sm tracking-widest text-amber-300/80 uppercase font-bold">
          3D Procedural Nature & Terrain Engine
        </p>

        {/* Animated Splash Text */}
        <div className="mt-3 inline-block transform -rotate-3 animate-pulse bg-amber-500/20 text-amber-200 font-cinzel font-bold text-xs md:text-sm px-3.5 py-1 rounded shadow-lg border border-amber-500/40">
          {currentSplash}
        </div>
      </motion.div>

      {/* MAIN CONTENT AREA */}
      <div className="relative z-10 my-auto w-full max-w-xl py-6">
        <AnimatePresence mode="wait">
          {/* MAIN MENU TAB */}
          {activeTab === 'main' && (
            <motion.div
              key="main"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-4 w-full max-w-md mx-auto"
            >
              {/* Button 1: Einzelspieler (Goes to world selection screen without starting game) */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  soundEngine.playUiSound('click');
                  setActiveTab('select');
                }}
                className="w-full flex items-center justify-center gap-3 py-4 px-6 elden-panel border-amber-500/60 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 font-cinzel font-bold text-lg rounded-md shadow-2xl transition-all"
              >
                <Play className="w-5 h-5 text-amber-400 fill-current" />
                <span>Einzelspieler</span>
              </motion.button>

              {/* Button 2: Grafik & Einstellungen */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  soundEngine.playUiSound('click');
                  onOpenSettings();
                }}
                className="w-full flex items-center justify-center gap-3 py-3.5 px-6 elden-panel border-amber-500/40 text-amber-200/90 hover:text-amber-100 font-cinzel font-bold text-base rounded-md shadow-lg transition-all"
              >
                <Settings className="w-5 h-5 text-amber-400" />
                <span>Grafik & Einstellungen</span>
              </motion.button>
            </motion.div>
          )}

          {/* SELECT WORLD SCREEN */}
          {activeTab === 'select' && (
            <motion.div
              key="select"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-4 elden-panel border-amber-500/50 p-6 rounded-xl shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-amber-500/30">
                <h2 className="text-xl font-cinzel font-bold text-amber-300 flex items-center gap-2">
                  <Compass className="w-5 h-5 text-amber-400" />
                  <span>Welt auswählen</span>
                </h2>
                <label className="cursor-pointer flex items-center gap-1.5 text-xs text-amber-300 hover:text-amber-100 font-medium bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 rounded border border-amber-500/40 transition-all">
                  <Upload className="w-4 h-4 text-amber-400" />
                  <span>Importieren</span>
                  <input type="file" accept=".terrapoly,.terraworld,.json" onChange={handleImportFile} className="hidden" />
                </label>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {savedWorlds.length === 0 ? (
                  <div className="text-center py-8 text-amber-200/50 text-sm font-cinzel">
                    Keine gespeicherten Welten vorhanden. Erstelle deine erste Welt!
                  </div>
                ) : (
                  savedWorlds.map((w) => {
                    const isSelected = selectedWorldId === w.id;
                    return (
                      <div
                        key={w.id}
                        onClick={() => {
                          soundEngine.playUiSound('click');
                          setSelectedWorldId(w.id);
                        }}
                        className={`p-3.5 rounded-lg border transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-amber-500/20 border-amber-400 shadow-md'
                            : 'bg-slate-900/60 border-amber-500/20 hover:bg-amber-500/10'
                        }`}
                      >
                        <div className="flex flex-col">
                          <span className="font-cinzel font-bold text-amber-100 text-base">{w.name}</span>
                          <div className="flex items-center gap-3 text-xs font-mono text-amber-200/60 mt-1">
                            <span>Seed: {w.seed}</span>
                            <span>•</span>
                            <span>{new Date(w.updatedAt).toLocaleDateString('de-DE')}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => handleExportWorld(w.id, e)}
                            title="Welt exportieren"
                            className="p-2 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 rounded border border-amber-500/30 transition-all"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteWorld(w.id, e)}
                            title="Welt löschen"
                            className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded border border-rose-500/30 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-amber-500/30 mt-2">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setActiveTab('main')}
                  className="flex-1 py-3 px-4 bg-slate-900/80 hover:bg-slate-800 text-amber-200/80 font-cinzel font-semibold text-sm rounded border border-amber-500/30 transition-all"
                >
                  Zurück
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setActiveTab('create')}
                  className="flex-1 py-3 px-4 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-cinzel font-semibold text-sm rounded border border-amber-500/40 flex items-center justify-center gap-2 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>Neue Welt</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={handlePlaySelected}
                  disabled={!selectedWorldId}
                  className="flex-1 py-3 px-4 bg-amber-500/30 hover:bg-amber-500/40 disabled:opacity-40 text-amber-100 font-cinzel font-bold text-sm rounded border border-amber-400 shadow-lg flex items-center justify-center gap-2 transition-all"
                >
                  <Play className="w-4 h-4 fill-current text-amber-400" />
                  <span>Welt Spielen</span>
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* CREATE WORLD SCREEN */}
          {activeTab === 'create' && (
            <motion.div
              key="create"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-5 elden-panel border-amber-500/50 p-6 rounded-xl shadow-2xl max-h-[75vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-3 border-b border-amber-500/30">
                <h2 className="text-xl font-cinzel font-bold text-amber-300 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-400" />
                  <span>Neue Welt Erstellen</span>
                </h2>
                <span className="text-xs font-mono text-amber-200/50">Generator v1.2</span>
              </div>

              {/* QUICK PRESETS */}
              <div>
                <label className="text-xs font-cinzel font-bold text-amber-200/80 mb-2 block uppercase tracking-wider">
                  Schnell-Presets
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => applyPreset('classic')}
                    className="p-2 bg-amber-500/10 hover:bg-amber-500/20 rounded border border-amber-500/30 text-xs text-amber-200 flex flex-col items-center gap-1 font-medium transition-all"
                  >
                    <Trees className="w-4 h-4 text-emerald-400" />
                    <span>Klassisch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('forest')}
                    className="p-2 bg-amber-500/10 hover:bg-amber-500/20 rounded border border-amber-500/30 text-xs text-amber-200 flex flex-col items-center gap-1 font-medium transition-all"
                  >
                    <Trees className="w-4 h-4 text-green-500" />
                    <span>Dichter Wald</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('desert')}
                    className="p-2 bg-amber-500/10 hover:bg-amber-500/20 rounded border border-amber-500/30 text-xs text-amber-200 flex flex-col items-center gap-1 font-medium transition-all"
                  >
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>Nur Wüste</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('arctic')}
                    className="p-2 bg-amber-500/10 hover:bg-amber-500/20 rounded border border-amber-500/30 text-xs text-amber-200 flex flex-col items-center gap-1 font-medium transition-all"
                  >
                    <Snowflake className="w-4 h-4 text-cyan-300" />
                    <span>Nur Schnee</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('extreme')}
                    className="p-2 bg-amber-500/10 hover:bg-amber-500/20 rounded border border-amber-500/30 text-xs text-amber-200 flex flex-col items-center gap-1 font-medium col-span-2 sm:col-span-1 transition-all"
                  >
                    <Mountain className="w-4 h-4 text-amber-200" />
                    <span>Extrem-Alpen</span>
                  </button>
                </div>
              </div>

              {/* FORM CONTROLS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* World Name */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-cinzel font-bold text-amber-200/80">Weltname</label>
                  <input
                    type="text"
                    value={worldName}
                    onChange={(e) => setWorldName(e.target.value)}
                    className="px-3 py-2 bg-slate-950/80 border border-amber-500/30 rounded text-sm text-amber-100 focus:outline-none focus:border-amber-400"
                    placeholder="Meine Welt"
                  />
                </div>

                {/* Seed */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-cinzel font-bold text-amber-200/80">Seed (Zufall wenn leer)</label>
                  <input
                    type="number"
                    value={customSeed}
                    onChange={(e) => setCustomSeed(e.target.value)}
                    className="px-3 py-2 bg-slate-950/80 border border-amber-500/30 rounded text-sm text-amber-100 focus:outline-none focus:border-amber-400"
                    placeholder="Z.B. 123456"
                  />
                </div>

                {/* Spawn Biome */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-cinzel font-bold text-amber-200/80">Spawn-Biom</label>
                  <select
                    value={spawnBiome}
                    onChange={(e) => setSpawnBiome(e.target.value as any)}
                    className="px-3 py-2 bg-slate-950 border border-amber-500/30 rounded text-sm text-amber-100 focus:outline-none focus:border-amber-400"
                  >
                    <option value="random">Zufälliger Spawn</option>
                    <option value="plains">Wiese / Grasland</option>
                    <option value="forest">Dichter Wald</option>
                    <option value="desert">Heiße Wüste</option>
                    <option value="alpine">Alpines Hochland</option>
                    <option value="snow">Verschneite Gipfel</option>
                    <option value="beach">Sandstrand</option>
                  </select>
                </div>

                {/* Single Biome Mode */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-cinzel font-bold text-amber-200/80">Biom-Typ</label>
                  <select
                    value={singleBiome}
                    onChange={(e) => setSingleBiome(e.target.value as any)}
                    className="px-3 py-2 bg-slate-950 border border-amber-500/30 rounded text-sm text-amber-100 focus:outline-none focus:border-amber-400"
                  >
                    <option value="all">Alle Biome (Standard)</option>
                    <option value="plains">Nur Grassteppe</option>
                    <option value="forest">Nur Wald</option>
                    <option value="desert">Nur Wüste</option>
                    <option value="alpine">Nur Hochland</option>
                    <option value="snow">Nur Schneelandschaft</option>
                  </select>
                </div>

                {/* Weather Mode Settings */}
                <div className="flex flex-col gap-1.5 bg-amber-500/5 p-2.5 rounded border border-amber-500/20 col-span-1 md:col-span-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-cinzel font-bold text-amber-200">Wetter-Modus</label>
                      <select
                        value={weatherMode}
                        onChange={(e) => setWeatherMode(e.target.value as any)}
                        className="px-3 py-1.5 bg-slate-950 border border-amber-500/30 rounded text-xs text-amber-100 focus:outline-none focus:border-amber-400"
                      >
                        <option value="dynamic">Dynamisch (Biom-abhängig & Wechselnd)</option>
                        <option value="clear">Dauerhaft Klar / Sonnig</option>
                        <option value="cloudy">Dauerhaft Bewölkt</option>
                        <option value="rain">Dauerhaft Regen</option>
                        <option value="thunder">Dauerhaft Gewitter</option>
                        <option value="snow">Dauerhaft Schnee</option>
                        <option value="fog">Dauerhaft Nebel</option>
                        <option value="sandstorm">Dauerhaft Sandsturm</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-cinzel font-bold text-amber-200">Wetter-Wechsel-Häufigkeit</label>
                      <select
                        value={weatherFrequency}
                        onChange={(e) => setWeatherFrequency(e.target.value as any)}
                        disabled={weatherMode !== 'dynamic'}
                        className="px-3 py-1.5 bg-slate-950 border border-amber-500/30 rounded text-xs text-amber-100 focus:outline-none focus:border-amber-400 disabled:opacity-40"
                      >
                        <option value="frequent">Häufig (alle 2 - 3 Min)</option>
                        <option value="normal">Normal (alle 5 - 8 Min)</option>
                        <option value="rare">Selten (alle 12 - 15 Min)</option>
                      </select>
                    </div>
                  </div>
                  <span className="text-[10px] text-amber-300/60 font-mono">
                    Wetterregeln werden bei der Welterstellung festgelegt. Im dynamischen Modus bestimmt das aktuelle Biom das passende Wetter.
                  </span>
                </div>

                {/* Vegetation Density Slider */}
                <div className="flex flex-col gap-1.5 col-span-1 md:col-span-2 bg-amber-500/5 p-2.5 rounded border border-amber-500/20">
                  <div className="flex justify-between text-xs">
                    <span className="font-cinzel font-bold text-amber-200">Vegetationsdichte (Festgelegt)</span>
                    <span className="text-amber-400 font-mono font-bold">{Math.round(vegetationDensity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={vegetationDensity}
                    onChange={(e) => setVegetationDensity(parseFloat(e.target.value))}
                    className="accent-amber-400 cursor-pointer"
                  />
                  <span className="text-[10px] text-amber-300/60 font-mono">Kann nach Welterstellung im Spiel nicht mehr geändert werden.</span>
                </div>

                {/* Water Level Slider */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-cinzel font-bold text-amber-200/80">Wasserstand / Meeresspiegel</span>
                    <span className="text-amber-400 font-mono font-bold">{waterLevel.toFixed(1)}m</span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="8.0"
                    step="0.5"
                    value={waterLevel}
                    onChange={(e) => setWaterLevel(parseFloat(e.target.value))}
                    className="accent-amber-400 cursor-pointer"
                  />
                </div>

                {/* Mountain Roughness Slider */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-cinzel font-bold text-amber-200/80">Berg-Rauheit / Schroffheit</span>
                    <span className="text-amber-400 font-mono font-bold">{mountainRoughness.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="2.0"
                    step="0.1"
                    value={mountainRoughness}
                    onChange={(e) => setMountainRoughness(parseFloat(e.target.value))}
                    className="accent-amber-400 cursor-pointer"
                  />
                </div>

                {/* Height Scale */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-cinzel font-bold text-amber-200/80">Geländehöhe / Steilheit</span>
                    <span className="text-amber-400 font-mono font-bold">{heightScale.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.4"
                    max="2.4"
                    step="0.2"
                    value={heightScale}
                    onChange={(e) => setHeightScale(parseFloat(e.target.value))}
                    className="accent-amber-400 cursor-pointer"
                  />
                </div>

                {/* Min Height Offset */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-cinzel font-bold text-amber-200/80">Höhen-Offset</span>
                    <span className="text-amber-400 font-mono font-bold">{minHeightOffset > 0 ? `+${minHeightOffset}m` : `${minHeightOffset}m`}</span>
                  </div>
                  <input
                    type="range"
                    min="-10"
                    max="15"
                    step="1"
                    value={minHeightOffset}
                    onChange={(e) => setMinHeightOffset(parseInt(e.target.value, 10))}
                    className="accent-amber-400 cursor-pointer"
                  />
                </div>

                {/* Day Cycle Speed Slider */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-cinzel font-bold text-amber-200/80">Tag-Nacht-Geschwindigkeit</span>
                    <span className="text-amber-400 font-mono font-bold">{dayCycleSpeed === 0 ? 'Eingefroren' : `${dayCycleSpeed.toFixed(1)}x`}</span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="4.0"
                    step="0.2"
                    value={dayCycleSpeed}
                    onChange={(e) => setDayCycleSpeed(parseFloat(e.target.value))}
                    className="accent-amber-400 cursor-pointer"
                  />
                </div>

                {/* Gravity Scale Slider */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-cinzel font-bold text-amber-200/80">Schwerkraft</span>
                    <span className="text-amber-400 font-mono font-bold">{gravityScale.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="1.5"
                    step="0.1"
                    value={gravityScale}
                    onChange={(e) => setGravityScale(parseFloat(e.target.value))}
                    className="accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* ACTION BUTTONS */}
              <div className="flex items-center gap-3 pt-3 border-t border-amber-500/30 mt-2">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => setActiveTab('select')}
                  className="flex-1 py-3 px-4 bg-slate-900/80 hover:bg-slate-800 text-amber-200/80 font-cinzel font-semibold text-sm rounded border border-amber-500/30 transition-all"
                >
                  Abbrechen
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={handleCreateWorld}
                  className="flex-1 py-3 px-4 bg-amber-500/30 hover:bg-amber-500/40 text-amber-100 font-cinzel font-bold text-sm rounded border border-amber-400 shadow-lg flex items-center justify-center gap-2 transition-all"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>Welt Erstellen & Starten</span>
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* FOOTER CREDITS */}
      <div className="relative z-10 text-center text-xs font-cinzel text-amber-200/40 pb-2">
        <span>TerraPoly v1.2 • Three.js & React Procedural Engine</span>
      </div>
    </div>
  );
};
