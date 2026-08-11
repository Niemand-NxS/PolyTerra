import React from 'react';
import { motion } from 'motion/react';
import { Camera, Download, X } from 'lucide-react';

interface PhotoModalProps {
  dataUrl: string;
  onClose: () => void;
}

export const PhotoModal: React.FC<PhotoModalProps> = ({ dataUrl, onClose }) => {
  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `terrapoly_photo_${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
        className="elden-panel rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col text-amber-100"
      >
        <div className="flex items-center justify-between p-4 border-b border-amber-500/30 bg-black/40">
          <div className="flex items-center gap-2 font-cinzel font-bold text-sm text-amber-200">
            <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-400">
              <Camera className="w-4 h-4" />
            </div>
            Fotomodus – Screenshot-Vorschau
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-amber-300/70 hover:text-white hover:bg-amber-500/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex items-center justify-center bg-black/80">
          <img
            src={dataUrl}
            alt="TerraPoly Screenshot"
            className="max-h-[65vh] rounded-2xl border border-amber-500/30 object-contain shadow-2xl"
          />
        </div>

        <div className="p-4 border-t border-amber-500/30 flex justify-end gap-3 bg-black/40">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-black/60 hover:bg-black/80 text-amber-200 border border-amber-500/30 rounded-xl text-xs font-cinzel font-semibold transition-all"
          >
            Verwerfen
          </button>
          <button
            onClick={handleDownload}
            className="elden-button px-5 py-2 text-xs font-semibold flex items-center gap-2 shadow-lg"
          >
            <Download className="w-4 h-4" />
            Foto Speichern
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
