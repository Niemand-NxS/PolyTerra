import React from 'react';
import { motion } from 'motion/react';
import { Mountain, Compass, Sparkles, Loader2 } from 'lucide-react';

interface LoadingOverlayProps {
  progress: number; // 0 to 100
  statusMessage: string;
  worldName: string;
  seed: number;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  progress,
  statusMessage,
  worldName,
  seed,
}) => {
  const roundedProgress = Math.min(100, Math.max(0, Math.round(progress)));

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/92 backdrop-blur-2xl p-6 text-amber-100 select-none"
    >
      <div className="w-full max-w-md elden-panel rounded-3xl p-8 shadow-2xl flex flex-col items-center text-center relative overflow-hidden">
        {/* Glow backdrop effect */}
        <div className="absolute -top-20 -left-20 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-48 h-48 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header Icon */}
        <div className="w-16 h-16 rounded-2xl bg-black/60 border border-amber-500/40 flex items-center justify-center mb-5 shadow-inner relative">
          <Mountain className="w-8 h-8 text-amber-400" />
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 8, ease: 'linear' }}
            className="absolute -top-1 -right-1"
          >
            <Sparkles className="w-5 h-5 text-amber-300" />
          </motion.div>
        </div>

        {/* Title */}
        <h2 className="text-2xl font-cinzel font-bold tracking-wider text-amber-200 flex items-center gap-2">
          {worldName}
        </h2>
        <div className="flex items-center gap-1.5 text-xs text-amber-300/60 font-mono mt-1 mb-6">
          <Compass className="w-3.5 h-3.5 text-amber-400" />
          Seed: {seed}
        </div>

        {/* Progress Bar Container */}
        <div className="w-full bg-black/80 rounded-full h-3.5 p-0.5 border border-amber-500/30 overflow-hidden relative mb-3">
          <motion.div
            className="h-full bg-gradient-to-r from-amber-600 via-amber-400 to-amber-200 rounded-full shadow-lg shadow-amber-500/30"
            initial={{ width: '0%' }}
            animate={{ width: `${roundedProgress}%` }}
            transition={{ ease: 'easeOut', duration: 0.2 }}
          />
        </div>

        {/* Status Info */}
        <div className="w-full flex justify-between items-center text-xs font-mono text-amber-200/80">
          <span className="flex items-center gap-1.5 text-amber-300/70 font-cinzel">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
            {statusMessage || 'Lade Welt...'}
          </span>
          <span className="font-bold font-mono text-amber-300">{roundedProgress}%</span>
        </div>
      </div>
    </motion.div>
  );
};
