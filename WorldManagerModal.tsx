import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SavedWorldData, WorldMetadata } from '../types';
import {
  listSavedWorlds,
  saveWorldToSlot,
  loadWorldFromSlot,
  deleteWorldSlot,
  createNewWorldData,
  exportWorldToFile,
  importWorldFromFile,
  CURRENT_FORMAT_VERSION,
} from '../game/saveSystem';
import {
  Globe,
  Download,
  Upload,
  Plus,
  Trash2,
  X,
  Sparkles,
  Layers,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

interface WorldManagerModalProps {
  currentWorld: SavedWorldData;
  onLoadWorld: (world: SavedWorldData) => void;
  onClose: () => void;
}

export const WorldManagerModal: React.FC<WorldManagerModalProps> = ({
  currentWorld,
  onLoadWorld,
  onClose,
}) => {
  const [savedWorlds, setSavedWorlds] = useState<WorldMetadata[]>(listSavedWorlds());
  const [newWorldName, setNewWorldName] = useState('');
  const [newWorldSeed, setNewWorldSeed] = useState<string>('');
  const [isImporting, setIsImporting] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const handleCreateNewWorld = (e: React.FormEvent) => {
    e.preventDefault();
    const seedNum = newWorldSeed ? parseInt(newWorldSeed, 10) : undefined;
    const newWorld = createNewWorldData(newWorldName || 'Neues Territorium', seedNum);
    saveWorldToSlot(newWorld);
    onLoadWorld(newWorld);
    setNotification(`Welt "${newWorld.metadata.name}" erfolgreich generiert!`);
  };

  const handleSelectWorld = (id: string) => {
    const loaded = loadWorldFromSlot(id);
    if (loaded) {
      onLoadWorld(loaded);
      onClose();
    }
  };

  const handleDeleteWorld = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteWorldSlot(id);
    setSavedWorlds(listSavedWorlds());
  };

  const handleExportCurrent = () => {
    exportWorldToFile(currentWorld);
    setNotification('Welt-Datei (.terrapoly) wurde heruntergeladen!');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsImporting(true);
      const imported = await importWorldFromFile(file);
      setSavedWorlds(listSavedWorlds());
      onLoadWorld(imported);
      setNotification(`Welt "${imported.metadata.name}" importiert & aktualisiert!`);
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 15 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="elden-panel w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-amber-100 border-2 border-amber-500/50"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-amber-500/40 bg-black/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/10 border border-amber-500/40 text-amber-400">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-cinzel font-bold tracking-wider text-amber-200">
                Welten-Manager & Dateiaustausch
              </h2>
              <p className="text-[11px] text-amber-400/60 font-mono">Speicherstände & Welten-Export</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-amber-300/70 hover:text-amber-100 hover:bg-amber-500/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm">
          {/* Notification toast banner */}
          <AnimatePresence>
            {notification && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="p-3 bg-amber-950/80 border border-amber-500/50 text-amber-200 rounded-2xl flex items-center justify-between text-xs font-medium font-cinzel"
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                  {notification}
                </span>
                <button onClick={() => setNotification(null)} className="text-amber-400 hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Current Active World Export Bar */}
          <div className="p-4 bg-black/50 border border-amber-500/30 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-amber-300/60 font-cinzel">Aktuelle Welt</div>
              <div className="text-lg font-cinzel font-bold text-amber-200 flex items-center gap-2">
                {currentWorld.metadata.name}
                <span className="text-xs font-mono font-normal text-amber-300/70 bg-black/60 px-2 py-0.5 rounded-lg border border-amber-500/30">
                  Seed: {currentWorld.metadata.seed}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleExportCurrent}
                className="elden-button flex-1 sm:flex-none px-4 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-lg"
              >
                <Download className="w-4 h-4" />
                Welt Herunterladen
              </button>

              <label className="flex-1 sm:flex-none px-4 py-2 bg-black/60 hover:bg-black/80 text-amber-200 rounded-xl text-xs font-cinzel font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all border border-amber-500/40">
                <Upload className="w-4 h-4 text-amber-400" />
                Importieren
                <input
                  type="file"
                  accept=".json,.terrapoly,.terraworld"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={isImporting}
                />
              </label>
            </div>
          </div>

          {/* Forward Compatibility Info Card */}
          <div className="p-3.5 bg-black/50 border border-amber-500/30 rounded-2xl text-xs text-amber-200/80 flex items-start gap-3">
            <Layers className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-cinzel font-semibold text-amber-300">Aufwärts- & Abwärtskompatible Welten (v{CURRENT_FORMAT_VERSION}.0)</div>
              <p className="mt-0.5 text-amber-200/70">
                Deine exportierten Welten basieren auf prozeduralen Seed-Algorithmen und lokaler Formatsynchronisierung. Wenn du das Spiel aktualisierst, bleibt dein Terrain exakt erhalten und neue Features werden nahtlos integriert.
              </p>
            </div>
          </div>

          {/* Create New World Form */}
          <form onSubmit={handleCreateNewWorld} className="p-4 bg-black/50 border border-amber-500/30 rounded-2xl space-y-3">
            <div className="text-xs font-cinzel font-semibold text-amber-300/80 uppercase tracking-widest flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400" />
              Neue Welt Generieren
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Weltname (z.B. Zwischenland-Tal)"
                value={newWorldName}
                onChange={(e) => setNewWorldName(e.target.value)}
                className="px-3.5 py-2 bg-black/70 border border-amber-500/30 rounded-xl text-xs text-amber-100 placeholder-amber-400/40 focus:outline-none focus:border-amber-400"
              />
              <input
                type="number"
                placeholder="Optionaler Seed (z.B. 482910)"
                value={newWorldSeed}
                onChange={(e) => setNewWorldSeed(e.target.value)}
                className="px-3.5 py-2 bg-black/70 border border-amber-500/30 rounded-xl text-xs text-amber-100 placeholder-amber-400/40 focus:outline-none focus:border-amber-400"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-black/60 hover:bg-black/80 border border-amber-500/40 text-amber-200 hover:text-amber-100 font-cinzel rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              Welt Erstellen & Starten
            </button>
          </form>

          {/* Saved Worlds List */}
          <div>
            <div className="text-xs font-cinzel font-semibold text-amber-300/80 uppercase tracking-widest mb-2.5">
              Gespeicherte Welten ({savedWorlds.length})
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {savedWorlds.map((world) => {
                const isActive = world.id === currentWorld.metadata.id;
                return (
                  <div
                    key={world.id}
                    onClick={() => handleSelectWorld(world.id)}
                    className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                      isActive
                        ? 'bg-amber-500/20 border-amber-400/80 text-amber-100'
                        : 'bg-black/40 border-amber-500/20 text-amber-200/80 hover:bg-black/60 hover:border-amber-500/40'
                    }`}
                  >
                    <div>
                      <div className="font-cinzel font-bold text-xs flex items-center gap-2">
                        {world.name}
                        {isActive && (
                          <span className="text-[10px] bg-amber-500/30 text-amber-200 px-1.5 py-0.5 rounded-lg border border-amber-400/50 font-mono">
                            Aktiv
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-amber-300/60 font-mono mt-0.5">
                        Seed: {world.seed} | Erstelldatum: {new Date(world.createdAt).toLocaleDateString('de-DE')}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => handleDeleteWorld(world.id, e)}
                        className="p-1.5 rounded-xl text-amber-300/50 hover:text-rose-400 hover:bg-rose-500/20 transition-colors"
                        title="Welt löschen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <ArrowRight className="w-4 h-4 text-amber-400" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-amber-500/30 bg-black/40 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-black/60 hover:bg-black/80 text-amber-200 rounded-xl font-cinzel font-semibold text-xs border border-amber-500/30 transition-all"
          >
            Schließen
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
