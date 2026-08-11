import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { QualitySettings } from '../types';
import { PRESETS } from '../game/settings';
import { X, Sliders, Monitor, Volume2, Eye } from 'lucide-react';

interface SettingsModalProps {
  settings: QualitySettings;
  onChange: (newSettings: QualitySettings) => void;
  onClose: () => void;
}

const MorphSwitch: React.FC<{
  checked: boolean;
  onChange: (val: boolean) => void;
  activeColor?: string;
  label?: string;
}> = ({ checked, onChange, activeColor = 'bg-amber-400', label }) => {
  return (
    <div className="flex items-center gap-2">
      {label && <span className="text-xs font-cinzel text-amber-200/80">{label}</span>}
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`w-12 h-6 rounded-full border p-0.5 transition-colors duration-200 flex items-center relative ${
          checked
            ? 'bg-amber-500/25 border-amber-400/80 shadow-[0_0_10px_rgba(245,158,11,0.25)]'
            : 'bg-black/80 border-amber-500/30'
        }`}
      >
        <motion.div
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className={`w-4 h-4 rounded-full ${
            checked ? `${activeColor} shadow-[0_0_8px_rgba(245,158,11,0.8)]` : 'bg-amber-900/60'
          } ${checked ? 'ml-auto' : 'ml-0'}`}
        />
      </button>
    </div>
  );
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'graphics' | 'audio' | 'hud'>('graphics');

  const handlePresetSelect = (key: 'low' | 'medium' | 'high' | 'ultra') => {
    onChange({ ...PRESETS[key] });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.92, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 15 }}
        transition={{ type: 'spring', damping: 25, stiffness: 320 }}
        className="elden-panel w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-amber-100 border border-amber-500/50"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-amber-500/40 bg-black/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/10 border border-amber-500/40 text-amber-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-cinzel font-bold tracking-wider text-amber-200">
                Einstellungen & Optionen
              </h2>
              <p className="text-[11px] text-amber-400/60 font-mono">TerraPoly Engine Options</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center text-amber-300/70 hover:text-amber-100 elden-button transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Angular Morphing Tab Bar */}
        <div className="flex border-b border-amber-500/30 bg-black/40 relative">
          {(
            [
              { id: 'graphics', label: 'Grafik & Welt', icon: Monitor },
              { id: 'audio', label: 'Audio & Sound', icon: Volume2 },
              { id: 'hud', label: 'HUD & Anzeige', icon: Eye },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 py-3 px-3 flex items-center justify-center gap-2 font-cinzel font-semibold text-xs transition-all relative border-r last:border-r-0 border-amber-500/20 ${
                  isActive ? 'text-amber-100' : 'text-amber-300/60 hover:text-amber-200 hover:bg-black/40'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeSettingsTab"
                    className="absolute inset-0 bg-amber-500/20 border-b-2 border-amber-400 z-0"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  <Icon className="w-4 h-4 text-amber-400" />
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Body with Morph Transition */}
        <div className="p-5 overflow-y-auto space-y-5 text-sm">
          <AnimatePresence mode="wait">
            {activeTab === 'graphics' && (
              <motion.div
                key="graphics"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                {/* Quick Preset Selector */}
                <div>
                  <label className="block text-xs font-cinzel font-semibold text-amber-300/80 uppercase tracking-widest mb-2">
                    Qualitäts-Voreinstellungen
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { key: 'low', label: 'Mobil' },
                        { key: 'medium', label: 'Mittel' },
                        { key: 'high', label: 'Hoch' },
                        { key: 'ultra', label: 'Ultra 4K' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.key}
                        onClick={() => handlePresetSelect(p.key)}
                        className={`elden-button py-2 px-2 text-xs font-cinzel font-semibold transition-all ${
                          settings.preset === p.key
                            ? 'bg-amber-500/40 border-amber-300 text-amber-100'
                            : 'bg-black/60 border-amber-500/20 text-amber-200/70 hover:border-amber-500/50'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Granular Adjustments */}
                <div className="space-y-4 pt-2 border-t border-amber-500/20">
                  {/* Chunk Render Distance */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="font-cinzel font-medium text-amber-200 text-xs">Sichtweite (Terrain-Chunks)</span>
                      <span className="text-xs font-semibold font-mono text-amber-300 bg-black/80 px-2 py-0.5 border border-amber-500/40">
                        {settings.chunkDistance} Chunks ({settings.chunkDistance * 64}m)
                      </span>
                    </div>
                    <input
                      type="range"
                      min="3"
                      max="7"
                      step="1"
                      value={settings.chunkDistance}
                      onChange={(e) =>
                        onChange({ ...settings, chunkDistance: parseInt(e.target.value), preset: 'custom' })
                      }
                      className="w-full custom-gold-slider"
                    />
                  </div>

                  {/* Vegetation Density Note */}
                  <div className="bg-amber-500/10 p-2.5 rounded border border-amber-500/30 flex items-center justify-between">
                    <div>
                      <span className="font-cinzel font-medium text-amber-200 text-xs block">Vegetationsdichte</span>
                      <span className="text-[11px] text-amber-300/70">Wird beim Erstellen der Welt in den Welt-Einstellungen festgelegt.</span>
                    </div>
                    <span className="text-xs font-mono font-bold text-amber-400 bg-black/80 px-2 py-1 rounded border border-amber-500/40">
                      Festgelegt
                    </span>
                  </div>

                  {/* Grass Render Distance Ratio */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="font-cinzel font-medium text-amber-200 text-xs">Gras-Render-Radius (Anteil Sichtweite)</span>
                      <span className="text-xs font-semibold font-mono text-emerald-300 bg-black/80 px-2 py-0.5 border border-emerald-500/40">
                        {Math.round((settings.grassRenderDistanceRatio ?? 0.67) * 100)}% ({Math.round((settings.grassRenderDistanceRatio ?? 0.67) * settings.chunkDistance * 64)}m)
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.2"
                      max="1.0"
                      step="0.05"
                      value={settings.grassRenderDistanceRatio ?? 0.67}
                      onChange={(e) =>
                        onChange({ ...settings, grassRenderDistanceRatio: parseFloat(e.target.value), preset: 'custom' })
                      }
                      className="w-full custom-gold-slider"
                    />
                    <p className="text-[10px] text-amber-400/50 mt-1">Standard: 67% (2/3 der Gesamt-Sichtweite)</p>
                  </div>

                  {/* Flight Speed */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="font-cinzel font-medium text-amber-200 text-xs">Fluggeschwindigkeit</span>
                      <span className="text-xs font-semibold font-mono text-amber-300 bg-black/80 px-2 py-0.5 border border-amber-500/40">
                        {settings.flySpeed ?? 35} m/s
                      </span>
                    </div>
                    <input
                      type="range"
                      min="15"
                      max="90"
                      step="5"
                      value={settings.flySpeed ?? 35}
                      onChange={(e) =>
                        onChange({ ...settings, flySpeed: parseInt(e.target.value), preset: 'custom' })
                      }
                      className="w-full custom-gold-slider"
                    />
                  </div>

                  {/* Shadow Quality */}
                  <div>
                    <label className="block text-amber-200 font-cinzel font-medium text-xs mb-1.5">Schattenqualität</label>
                    <div className="grid grid-cols-4 gap-2">
                      {(['off', 'low', 'medium', 'high'] as const).map((q) => (
                        <button
                          key={q}
                          onClick={() => onChange({ ...settings, shadowQuality: q, preset: 'custom' })}
                          className={`elden-button py-1.5 px-2 text-xs font-cinzel font-medium transition-all ${
                            settings.shadowQuality === q
                              ? 'bg-amber-500/40 border-amber-300 text-amber-100'
                              : 'bg-black/60 border-amber-500/20 text-amber-300/60'
                          }`}
                        >
                          {q === 'off' ? 'Aus' : q === 'low' ? 'Niedrig' : q === 'medium' ? 'Mittel' : 'Hoch'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Particle Count */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="font-cinzel font-medium text-amber-200 text-xs">Wetter-Partikel</span>
                      <span className="text-xs font-semibold font-mono text-cyan-300 bg-black/80 px-2 py-0.5 border border-cyan-500/40">
                        {settings.particleCount}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="500"
                      max="5000"
                      step="250"
                      value={settings.particleCount}
                      onChange={(e) =>
                        onChange({ ...settings, particleCount: parseInt(e.target.value), preset: 'custom' })
                      }
                      className="w-full custom-gold-slider"
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'audio' && (
              <motion.div
                key="audio"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                {/* Sound Master Switch */}
                <div className="flex items-center justify-between p-3 bg-black/60 border border-amber-500/30">
                  <div>
                    <div className="font-cinzel font-bold text-sm text-amber-200">Audio / Sound-Engine</div>
                    <div className="text-xs text-amber-300/60">Aktiviere prozedurale Umgebungs- & Windgeräusche</div>
                  </div>
                  <MorphSwitch
                    checked={settings.soundEnabled}
                    onChange={(val) => onChange({ ...settings, soundEnabled: val })}
                  />
                </div>

                {/* Master Volume */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-cinzel font-medium text-amber-200 text-xs">Master-Lautstärke</span>
                    <span className="text-xs font-mono font-semibold text-amber-300 bg-black/80 px-2 py-0.5 border border-amber-500/40">
                      {Math.round(settings.soundVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={settings.soundVolume}
                    onChange={(e) => onChange({ ...settings, soundVolume: parseFloat(e.target.value) })}
                    className="w-full custom-gold-slider"
                  />
                </div>

                {/* Toggles */}
                <div className="space-y-2 pt-2 border-t border-amber-500/20">
                  <div className="flex items-center justify-between p-2.5 bg-black/40 border border-amber-500/20">
                    <span className="font-cinzel text-xs text-amber-200">Umgebungs- & Wind-Effekte</span>
                    <MorphSwitch
                      checked={settings.ambientEffects}
                      onChange={(val) => onChange({ ...settings, ambientEffects: val })}
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 bg-black/40 border border-amber-500/20">
                    <span className="font-cinzel text-xs text-amber-200">Interface- & Klick-Sounds</span>
                    <MorphSwitch
                      checked={settings.uiSounds}
                      onChange={(val) => onChange({ ...settings, uiSounds: val })}
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'hud' && (
              <motion.div
                key="hud"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
                {/* FPS Display Toggle */}
                <div className="flex items-center justify-between p-3 bg-black/60 border border-amber-500/30">
                  <div>
                    <div className="font-cinzel font-bold text-sm text-amber-200">FPS-Anzeige (Bilder pro Sekunde)</div>
                    <div className="text-xs text-amber-300/60">Blende die Performance-Anzeige in der Oberleiste ein</div>
                  </div>
                  <MorphSwitch
                    checked={settings.showFps}
                    onChange={(val) => onChange({ ...settings, showFps: val })}
                    activeColor="bg-emerald-400"
                  />
                </div>

                {/* Coordinates Toggle */}
                <div className="flex items-center justify-between p-3 bg-black/60 border border-amber-500/30">
                  <div>
                    <div className="font-cinzel font-bold text-sm text-amber-200">Spieler-Koordinaten (X / Y / Z)</div>
                    <div className="text-xs text-amber-300/60">Zeigt deine Position oben an</div>
                  </div>
                  <MorphSwitch
                    checked={settings.showCoordinates}
                    onChange={(val) => onChange({ ...settings, showCoordinates: val })}
                    activeColor="bg-emerald-400"
                  />
                </div>

                {/* Biome Compass Toggle */}
                <div className="flex items-center justify-between p-3 bg-black/60 border border-amber-500/30">
                  <div>
                    <div className="font-cinzel font-bold text-sm text-amber-200">Biom- & Temperaturleiste</div>
                    <div className="text-xs text-amber-300/60">Zeigt Klimadaten und Biomnamen an</div>
                  </div>
                  <MorphSwitch
                    checked={settings.showCompass}
                    onChange={(val) => onChange({ ...settings, showCompass: val })}
                    activeColor="bg-emerald-400"
                  />
                </div>

                {/* Crosshair Style */}
                <div>
                  <label className="block text-amber-200 font-cinzel font-medium text-xs mb-1.5">Fadenkreuz-Stil</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'cross', label: 'Kreuz' },
                        { id: 'dot', label: 'Punkt' },
                        { id: 'off', label: 'Ausgang' },
                      ] as const
                    ).map((style) => (
                      <button
                        key={style.id}
                        onClick={() => onChange({ ...settings, crosshairStyle: style.id })}
                        className={`elden-button py-2 px-2 text-xs font-cinzel font-medium ${
                          settings.crosshairStyle === style.id
                            ? 'bg-amber-500/40 border-amber-300 text-amber-100'
                            : 'bg-black/60 border-amber-500/20 text-amber-300/60 hover:text-amber-200'
                        }`}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="p-3 bg-black/60 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200/80">
            <Monitor className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p>
              Hinweis: Alle Grafik- & HUD-Einstellungen werden direkt auf dein Gerät angepasst und sofort übernommen.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-amber-500/40 bg-black/60 flex justify-end">
          <button
            onClick={onClose}
            className="elden-button px-6 py-2.5 font-semibold text-xs shadow-lg"
          >
            Übernehmen & Schließen
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};


