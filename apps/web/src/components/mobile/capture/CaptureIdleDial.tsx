'use client';

/**
 * The idle capture sheet: one instruction, the dial, and two ways in.
 *
 * The approved "Dial" design. The orb it replaces was a shader that asked to be
 * held; the dial is an instrument with the record button on its face, which
 * reads as a thing you press. When a take starts, the button travels down into
 * the dock and becomes Stop (shared `layoutId` with CaptureDock), and the sheet
 * around it rises into the record screen, so nothing on screen is swapped for
 * something unrelated.
 */

import { motion } from 'framer-motion';
import type { MouseEvent } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Upload01Icon } from '@hugeicons/core-free-icons';
import { Dial } from '@/components/media/dial/Dial';
import { captureDialPuck, captureUploadPill } from '@/lib/variants';

/** Shared with CaptureDock's Stop button so the puck morphs into it. */
export const CAPTURE_PUCK_LAYOUT_ID = 'capture-puck';

interface CaptureIdleDialProps {
  /** False while a start is already in flight, or the browser cannot record. */
  canPress: boolean;
  /** Why recording cannot start, said where "Tap to record" would be. */
  blockedReason: string | null;
  onPressStart: () => void;
  onPressEnd: () => void;
  onOpenUpload: () => void;
}

export function CaptureIdleDial({
  canPress,
  blockedReason,
  onPressStart,
  onPressEnd,
  onOpenUpload,
}: CaptureIdleDialProps) {
  /* The record path is pointerdown, so a held press can auto-finish on
     release. A keyboard press only ever fires click — detail is 0 for those —
     so it starts the take there instead of doing nothing at all. */
  const handleKeyboardClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0) onPressStart();
  };

  return (
    <div className="flex h-full min-h-0 flex-col items-center">
      <p className="m-0 pt-6 text-center text-xl leading-tight tracking-tight text-acid-text-1 short:pt-4 short:text-lg">
        Hold your phone
        <br />
        <span className="text-acid-text-3">a hand away, then talk</span>
      </p>

      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-1.5 py-3">
        <div className="relative aspect-square h-full max-h-65 max-w-full">
          <span aria-hidden="true" className="capture-dial-well" />
          <Dial className="relative" />
          <div className="absolute inset-0 flex items-center justify-center">
            <motion.button
              type="button"
              layoutId={CAPTURE_PUCK_LAYOUT_ID}
              disabled={!canPress}
              onPointerDown={onPressStart}
              onPointerUp={onPressEnd}
              onPointerLeave={onPressEnd}
              onClick={handleKeyboardClick}
              className={captureDialPuck}
              aria-label="Start recording"
            >
              <motion.span layoutId={`${CAPTURE_PUCK_LAYOUT_ID}-mark`} className="h-3.5 w-3.5 rounded-full bg-acid-error" />
            </motion.button>
          </div>
        </div>

        {blockedReason ? (
          <p role="alert" className="m-0 max-w-72 px-4 text-center text-sm leading-snug text-acid-error">
            {blockedReason}
          </p>
        ) : (
          <span className="text-sm text-acid-text-2" aria-hidden="true">
            Tap to record
          </span>
        )}
      </div>

      <div className="flex w-full shrink-0 justify-center pb-5 short:pb-3">
        <button type="button" onClick={onOpenUpload} className={captureUploadPill}>
          Upload a file
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-acid-text-1 text-acid-bg-base">
            <HugeiconsIcon icon={Upload01Icon} size={16} strokeWidth={2} />
          </span>
        </button>
      </div>
    </div>
  );
}
