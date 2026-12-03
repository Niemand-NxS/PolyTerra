import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUp, Zap } from 'lucide-react';

interface TouchControlsProps {
  onMove: (forward: number, side: number) => void;
  onRotate: (deltaYaw: number, deltaPitch: number) => void;
  onJump: () => void;
  onSetUpInput?: (up: number) => void;
  onToggleSprint: () => void;
  isSprinting: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onMove,
  onRotate,
  onJump,
  onSetUpInput,
  onToggleSprint,
  isSprinting,
}) => {
  // Dynamic Joystick State
  const [joystickVisible, setJoystickVisible] = useState(false);
  const [joystickCenter, setJoystickCenter] = useState({ x: 0, y: 0 });
  const [joystickOffset, setJoystickOffset] = useState({ x: 0, y: 0 });
  const joystickTouchId = useRef<number | null>(null);

  // Camera Rotate Touch State
  const lookTouchId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Handle touch events on left screen half for dynamic joystick
  const handleLeftTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.clientX < window.innerWidth / 2 && joystickTouchId.current === null) {
        joystickTouchId.current = touch.identifier;
        setJoystickCenter({ x: touch.clientX, y: touch.clientY });
        setJoystickOffset({ x: 0, y: 0 });
        setJoystickVisible(true);
      }
    }
  };

  const handleLeftTouchMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === joystickTouchId.current) {
        const dx = touch.clientX - joystickCenter.x;
        const dy = touch.clientY - joystickCenter.y;
        const maxRadius = 48; // Joystick radius limit

        const dist = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);
        const clampedDist = Math.min(dist, maxRadius);

        const px = Math.cos(angle) * clampedDist;
        const py = Math.sin(angle) * clampedDist;

        setJoystickOffset({ x: px, y: py });

        // Normalize -1 to 1 for forward and side movement
        const normalizedSide = px / maxRadius;
        const normalizedForward = -py / maxRadius; // Invert Y for forward
        onMove(normalizedForward, normalizedSide);
      }
    }
  };

  const handleLeftTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joystickTouchId.current) {
        joystickTouchId.current = null;
        setJoystickVisible(false);
        setJoystickOffset({ x: 0, y: 0 });
        onMove(0, 0);
      }
    }
  };

  // Touch Camera Look Zone (Right half touch area)
  const handleLookStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.clientX >= window.innerWidth / 2 && lookTouchId.current === null) {
        lookTouchId.current = touch.identifier;
        lastLookPos.current = { x: touch.clientX, y: touch.clientY };
      }
    }
  };

  const handleLookMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === lookTouchId.current) {
        const rawDx = touch.clientX - lastLookPos.current.x;
        const rawDy = touch.clientY - lastLookPos.current.y;

        const clampedDx = Math.max(-40, Math.min(40, rawDx));
        const clampedDy = Math.max(-40, Math.min(40, rawDy));

        onRotate(clampedDx * 0.0035, clampedDy * 0.0035);
        lastLookPos.current = { x: touch.clientX, y: touch.clientY };
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-10 flex flex-col justify-end p-4 sm:p-6">
      {/* Left-Half Touch Zone for Dynamic Joystick */}
      <div
        className="absolute top-16 left-0 bottom-0 w-1/2 pointer-events-auto touch-none z-0"
        onTouchStart={handleLeftTouchStart}
        onTouchMove={handleLeftTouchMove}
        onTouchEnd={handleLeftTouchEnd}
        onTouchCancel={handleLeftTouchEnd}
      />

      {/* Right-Half Touch Zone for Camera Rotation */}
      <div
        className="absolute top-16 right-0 bottom-0 w-1/2 pointer-events-auto touch-none z-0"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Dynamic Floating Touch Joystick (Appears exact where touched) */}
      <AnimatePresence>
        {joystickVisible && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.1 }}
            className="fixed w-28 h-28 bg-black/75 border border-amber-500/50 shadow-2xl flex items-center justify-center pointer-events-none z-20"
            style={{
              left: joystickCenter.x - 56,
              top: joystickCenter.y - 56,
            }}
          >
            {/* Inner Grid Crosshair Guide */}
            <div className="absolute inset-2 border border-amber-500/20" />
            <div
              className="w-10 h-10 bg-amber-500/90 border border-amber-300 shadow-md absolute flex items-center justify-center"
              style={{
                transform: `translate(${joystickOffset.x}px, ${joystickOffset.y}px)`,
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right Action Buttons (Uniform Sharp Square Buttons) */}
      <div className="absolute bottom-6 right-6 flex flex-col gap-2.5 pointer-events-auto z-20">
        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={onToggleSprint}
          className={`w-14 h-14 flex items-center justify-center transition-all border ${
            isSprinting
              ? 'bg-cyan-500/40 border-cyan-300 text-cyan-200'
              : 'elden-panel border-amber-500/40 text-amber-200 hover:border-amber-400'
          }`}
          title="Sprinten"
        >
          <Zap className="w-6 h-6 text-cyan-400" />
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.88 }}
          onTouchStart={(e) => {
            e.stopPropagation();
            onJump();
            onSetUpInput?.(1);
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            onSetUpInput?.(0);
          }}
          onTouchCancel={(e) => {
            e.stopPropagation();
            onSetUpInput?.(0);
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            onJump();
            onSetUpInput?.(1);
          }}
          onMouseUp={(e) => {
            e.stopPropagation();
            onSetUpInput?.(0);
          }}
          onMouseLeave={(e) => {
            e.stopPropagation();
            onSetUpInput?.(0);
          }}
          className="w-14 h-14 elden-button border border-amber-300/80 text-amber-100 flex items-center justify-center shadow-xl active:bg-amber-600/80"
          title="Springen / Hochsteigen (Halten)"
        >
          <ArrowUp className="w-7 h-7" />
        </motion.button>
      </div>
    </div>
  );
};
