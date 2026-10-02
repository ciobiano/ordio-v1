'use client';

import { HugeiconsIcon } from '@hugeicons/react';
import { motion, useReducedMotion } from 'framer-motion';
import { PauseIcon, PlayIcon, RefreshIcon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { captureCommitPill, captureRoundBtn, captureStopHero } from '@/lib/variants';
import { CAPTURE_PUCK_LAYOUT_ID } from './CaptureIdleDial';
import type { ReactNode } from 'react';
import type { CapturePhase } from '@/lib/capture/types';

interface CaptureDockProps {
  phase: CapturePhase;
  onGoReady: () => void;
  onProcess: () => void;
  onPause: () => void;
  onResume: () => void;
  /** Caller is expected to confirm before this fires — it discards the current take. */
  onRestart: () => void;
  /** Caller is expected to confirm before this fires — it discards the current take. */
  onCancel: () => void;
}

export function CaptureDock({
  phase,
  onGoReady,
  onProcess,
  onPause,
  onResume,
  onRestart,
  onCancel,
}: CaptureDockProps) {
  // Idle has no dock: the dial sheet carries record and upload (CaptureIdleDial).
  if (phase === 'idle') return null;

  const dockClass = 'relative z-20 shrink-0 px-5 pt-5 safe-pb-dock short:pt-3';

  if (phase === 'processing') {
    return (
      <div className={dockClass}>
        <div className="flex justify-center">
          <DockSlot label="Cancel">
            <button type="button" onClick={onCancel} className={captureRoundBtn({ size: 'lg' })} aria-label="Cancel processing">
              <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} />
            </button>
          </DockSlot>
        </div>
      </div>
    );
  }

  if (phase === 'ready') {
    return (
      <div className={dockClass}>
        <div className="flex items-start gap-4">
          <DockSlot label="Restart">
            <button type="button" onClick={onRestart} className={captureRoundBtn({ size: 'lg' })} aria-label="Restart recording">
              <HugeiconsIcon icon={RefreshIcon} size={20} strokeWidth={2} />
            </button>
          </DockSlot>
          <button type="button" onClick={onProcess} className={captureCommitPill}>
            Process recording
          </button>
          <DockSlot label="Discard">
            <button type="button" onClick={onCancel} className={captureRoundBtn({ size: 'lg' })} aria-label="Discard recording">
              <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} />
            </button>
          </DockSlot>
        </div>
      </div>
    );
  }

  // recording | paused — the approved record dock: restart, stop, pause.
  const isPaused = phase === 'paused';
  return (
    <div className={dockClass}>
      <div className="flex items-center justify-between px-5">
        <DockSlot label="Restart" grow>
          <button type="button" onClick={onRestart} className={captureRoundBtn({ size: 'lg' })} aria-label="Restart take">
            <HugeiconsIcon icon={RefreshIcon} size={20} strokeWidth={2} />
          </button>
        </DockSlot>
        <DockSlot label="Stop" strong>
          {/* The idle dial's puck, arrived: same layoutId, so it travels here
              from the dial's face rather than appearing. */}
          <motion.button
            type="button"
            layoutId={CAPTURE_PUCK_LAYOUT_ID}
            onClick={onGoReady}
            className={captureStopHero}
            aria-label="Stop and review recording"
          >
            <motion.span
              layoutId={`${CAPTURE_PUCK_LAYOUT_ID}-mark`}
              className="h-7.5 w-7.5 rounded-[8px] bg-acid-error short:h-6.5 short:w-6.5"
            />
          </motion.button>
        </DockSlot>
        <DockSlot label={isPaused ? 'Resume' : 'Pause'} grow>
          <button
            type="button"
            onClick={isPaused ? onResume : onPause}
            className={captureRoundBtn({ size: 'lg', tone: isPaused ? 'success' : 'neutral' })}
            aria-label={isPaused ? 'Resume recording' : 'Pause recording'}
          >
            <HugeiconsIcon icon={isPaused ? PlayIcon : PauseIcon} size={20} strokeWidth={2} />
          </button>
        </DockSlot>
      </div>
    </div>
  );
}

interface DockSlotProps {
  label: string;
  strong?: boolean;
  /**
   * Grow out of the puck as the take starts. Restart and Pause flank Stop
   * only once there is a take to restart or pause, so they arrive with it
   * instead of being there already when the sheet lands.
   */
  grow?: boolean;
  children: ReactNode;
}

const GROW = { duration: 0.62, ease: [0.32, 0.72, 0, 1] } as const;

function DockSlot({ label, strong = false, grow = false, children }: DockSlotProps) {
  const reduceMotion = useReducedMotion();
  const animateIn = grow && !reduceMotion;
  return (
    <motion.div
      className="flex flex-col items-center gap-2 short:gap-1.5"
      initial={animateIn ? { opacity: 0, scale: 0.4 } : false}
      animate={{ opacity: 1, scale: 1 }}
      transition={GROW}
    >
      {children}
      <span className={strong ? 'text-xs text-acid-text-2' : 'text-xs text-acid-text-3'} aria-hidden="true">
        {label}
      </span>
    </motion.div>
  );
}
