import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Trees,
  Circle,
  X,
  RotateCcw,
} from 'lucide-react';

interface TerraformToolbarProps {
  tool: 'raise' | 'lower' | 'flatten' | 'plant';
  plantType: 'oak_tree' | 'pine_tree' | 'palm_tree' | 'cactus' | 'rock' | 'crystal' | 'grass' | 'short_grass' | 'tall_grass' | 'clover_grass' | 'bush' | 'fallen_log';
  brushSize: number;
  onSelectTool: (tool: 'raise' | 'lower' | 'flatten' | 'plant') => void;
  onSelectPlantType: (
    type: 'oak_tree' | 'pine_tree' | 'palm_tree' | 'cactus' | 'rock' | 'crystal' | 'grass' | 'short_grass' | 'tall_grass' | 'clover_grass' | 'bush' | 'fallen_log'
  ) => void;
  onChangeBrushSize: (size: number) => void;
  onUndoLast: () => void;
  onClose: () => void;
}

export const TerraformToolbar: React.FC<TerraformToolbarProps> = ({
  tool,
  plantType,
  brushSize,
  onSelectTool,
  onSelectPlantType,
  onChangeBrushSize,
  onUndoLast,
  onClose,
}) => {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 25, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 25, scale: 0.92 }}
      transition={{ type: 'spring', damping: 22, stiffness: 300 }}
      className="absolute bottom-28 sm:bottom-12 left-1/2 -translate-x-1/2 z-30 elden-panel border-2 border-amber-500/50 p-2.5 shadow-2xl flex flex-col md:flex-row items-center gap-2.5 text-amber-100 max-w-[95vw] pointer-events-auto"
    >
      {/* Primary Tool Buttons */}
      <div className="flex items-center gap-1 bg-black/70 p-1 border border-amber-500/40">
        {(
          [
            { id: 'raise', label: 'Anheben', icon: TrendingUp },
            { id: 'lower', label: 'Absenken', icon: TrendingDown },
            { id: 'flatten', label: 'Glätten', icon: Minus },
            { id: 'plant', label: 'Pflanzen', icon: Trees },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const isActive = tool === t.id;
          return (
            <motion.button
              key={t.id}
              whileTap={{ scale: 0.94 }}
              onClick={() => onSelectTool(t.id)}
              className={`px-3 py-1.5 text-xs font-cinzel font-semibold flex items-center gap-1.5 transition-all relative ${
                isActive ? 'text-amber-100' : 'text-amber-300/60 hover:text-amber-200'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeToolBg"
                  className="absolute inset-0 bg-amber-600/80 border border-amber-300/60 shadow-md z-0"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Sub-menu if Plant Tool active */}
      <AnimatePresence mode="wait">
        {tool === 'plant' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="flex items-center gap-1 bg-black/70 p-1 border border-amber-500/40 overflow-x-auto max-w-full"
          >
            {(
              [
                { id: 'short_grass', label: 'Kurzer Rasen' },
                { id: 'tall_grass', label: 'Hohes Gras' },
                { id: 'clover_grass', label: 'Klee-Gras' },
                { id: 'bush', label: 'Busch' },
                { id: 'oak_tree', label: 'Eiche' },
                { id: 'pine_tree', label: 'Kiefer' },
                { id: 'palm_tree', label: 'Palme' },
                { id: 'fallen_log', label: 'Baumstamm' },
                { id: 'cactus', label: 'Kaktus' },
                { id: 'rock', label: 'Fels' },
                { id: 'crystal', label: 'Kristall' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => onSelectPlantType(item.id)}
                className={`px-2.5 py-1 text-xs font-cinzel font-medium transition-all whitespace-nowrap ${
                  plantType === item.id
                    ? 'bg-amber-500/30 text-amber-200 border border-amber-400/60'
                    : 'text-amber-300/60 hover:text-amber-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Brush Size Slider */}
      <div className="flex items-center gap-2 px-2">
        <Circle className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
        <span className="text-xs font-mono font-semibold text-amber-200 w-8">{brushSize}m</span>
        <input
          type="range"
          min="2"
          max="18"
          step="1"
          value={brushSize}
          onChange={(e) => onChangeBrushSize(parseInt(e.target.value))}
          className="w-24 custom-gold-slider"
        />
      </div>

      <div className="flex items-center gap-1 border-l border-amber-500/30 pl-2">
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onUndoLast}
          className="p-1.5 text-amber-300/70 hover:text-amber-100 hover:bg-amber-500/20 transition-all border border-amber-500/30"
          title="Rückgängig"
        >
          <RotateCcw className="w-4 h-4" />
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onClose}
          className="p-1.5 text-amber-300/70 hover:text-rose-400 hover:bg-rose-500/20 transition-all border border-amber-500/30"
          title="Schließen"
        >
          <X className="w-4 h-4" />
        </motion.button>
      </div>
    </motion.div>
  );
};
