'use client';

/**
 * The desk before a clip exists: the approved "Dial" screen.
 *
 * At rest it is two columns — who you are and what you made on the left, the
 * dial on the right. Starting a take hands the whole window to the take: the
 * left column steps aside, the instrument widens to fill the window, the dial
 * folds into its centre and the record button travels down to become Stop.
 * One curve, one duration, every part moving together.
 *
 * It replaces the editor chrome rather than sitting inside it. The old stage
 * put an orb in the middle of a timeline, a tool strip and a transcript panel
 * that all had nothing to show yet — a full editor wrapped round an empty
 * room. The editor appears when there is a clip to edit.
 */

import type { MouseEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  PauseIcon,
  PlayIcon,
  RefreshIcon,
  SlidersHorizontalIcon,
  Upload01Icon,
} from '@hugeicons/core-free-icons';
import { Dial } from '@/components/media/dial/Dial';
import { Logo } from '@/components/media/Logo';
import UserAvatarButton from '@/components/mobile/auth/UserAvatarButton';
import type { CapturePhase } from '@/lib/capture/types';
import { cn } from '@/lib/utils';
import {
  captureCommitPill,
  deskCaptureColumn,
  deskCaptureInstrument,
  deskCapturePill,
  deskDockButton,
  deskPuck,
} from '@/lib/variants';
import { DeskIdleIntro } from './DeskIdleIntro';
import { DeskTakeBody } from './DeskTakeBody';

const PUCK_LAYOUT_ID = 'desk-puck';
const MORPH = { duration: 0.66, ease: [0.32, 0.72, 0, 1] } as const;

/** The status pill: what the mic is doing, in one word. */
const PILL: Record<Exclude<CapturePhase, 'idle'>, { label: string; tone: 'rec' | 'paused' | 'calm' }> = {
  recording: { label: 'REC', tone: 'rec' },
  paused: { label: 'PAUSED', tone: 'paused' },
  ready: { label: 'READY', tone: 'calm' },
  processing: { label: 'PROCESSING', tone: 'calm' },
};

export interface DeskCaptureScreenProps {
  phase: CapturePhase;
  /** Changes when a take is thrown away, so the record clock starts from zero. */
  takeId: number;
  audioLevel: number;
  isSpeaking: boolean;
  micDenied: boolean;
  /** Why the last start attempt failed, if it was not a permission refusal. */
  startError: string | null;
  canRecord: boolean;
  isStarting: boolean;
  /** 0–100, as `useAudioProcessing` reports it. */
  processingProgress: number;
  committedCaptionLines: string[];
  interimCaptionText: string;
  onPressStart: () => void;
  onPressEnd: () => void;
  onStop: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onProcess: () => void;
  onCancel: () => void;
  onUpload: () => void;
  onOpenSettings: () => void;
  onSelectClip: (sessionId: string, name: string, durationMs: number) => void;
  onAllClips: () => void;
}

export function DeskCaptureScreen(props: DeskCaptureScreenProps) {
  const { phase } = props;
  const isIdle = phase === 'idle';
  const reduceMotion = useReducedMotion();
  const morph = reduceMotion ? { duration: 0 } : MORPH;

  return (
    <div className="relative h-full min-h-160 min-w-270 overflow-hidden bg-acid-bg-base text-acid-text-1">
      <div aria-hidden="true" className="desk-capture-glow" />

      <div className="absolute top-0 left-14 flex h-22 items-center">
        <Logo size="md" />
      </div>

      <div className={deskCaptureColumn({ live: !isIdle })} aria-hidden={!isIdle}>
        {isIdle && <DeskIdleIntro onSelectClip={props.onSelectClip} onAllClips={props.onAllClips} />}
      </div>

      <DeskTopRight {...props} />

      <section className={deskCaptureInstrument({ live: !isIdle })} aria-label="Recorder">
        <AnimatePresence initial={false}>
          {isIdle ? (
            <motion.div
              key="idle"
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.3 }}
            >
              <DeskIdleFace {...props} morph={morph} />
            </motion.div>
          ) : (
            <motion.div
              key="live"
              className="absolute inset-0 flex flex-col items-center px-6"
              initial={{ opacity: 0, y: 32 }}
              animate={{ opacity: 1, y: 0 }}
              transition={morph}
            >
              <DeskTakeBody
                key={props.takeId}
                phase={phase}
                audioLevel={props.audioLevel}
                isSpeaking={props.isSpeaking}
                committedCaptionLines={props.committedCaptionLines}
                interimCaptionText={props.interimCaptionText}
                processingProgress={props.processingProgress}
              />
              <DeskTakeDock {...props} phase={phase} morph={morph} />
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}

/** Account and settings at rest; the status pill, Cancel and settings during a take. */
function DeskTopRight({ phase, onCancel, onOpenSettings }: DeskCaptureScreenProps) {
  if (phase === 'idle') {
    return (
      <div className="absolute top-6 right-10 flex items-center gap-3">
        <button type="button" onClick={onOpenSettings} className={deskDockButton({ size: 'sm' })} aria-label="Audio settings">
          <HugeiconsIcon icon={SlidersHorizontalIcon} size={16} strokeWidth={2} />
        </button>
        <UserAvatarButton />
      </div>
    );
  }

  const pill = PILL[phase];
  return (
    <>
      <span className={cn(deskCapturePill({ tone: pill.tone }), 'absolute top-7 left-1/2 -translate-x-1/2')}>
        <span aria-hidden="true" className="size-2 rounded-full bg-current" />
        <span className="font-acid-mono text-xs tracking-widest">{pill.label}</span>
      </span>
      <div className="absolute top-5.5 right-10 flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 cursor-pointer rounded-full border-0 bg-acid-surface-2 px-4.5 text-sm font-medium text-acid-text-1 hover:bg-acid-surface-3"
          aria-label={phase === 'processing' ? 'Cancel and discard processing' : 'Cancel and discard this take'}
        >
          Cancel
        </button>
        {/* Settings shape the next take. Mid-take they would only mislead, so
            they are offered once this one is finished. */}
        {phase === 'ready' && (
          <button type="button" onClick={onOpenSettings} className={deskDockButton({ size: 'sm' })} aria-label="Audio settings">
            <HugeiconsIcon icon={SlidersHorizontalIcon} size={16} strokeWidth={2} />
          </button>
        )}
      </div>
    </>
  );
}

/** The resting instrument: tip, dial with the record button on its face, upload. */
function DeskIdleFace({
  canRecord,
  isStarting,
  micDenied,
  startError,
  onPressStart,
  onPressEnd,
  onUpload,
  morph,
}: DeskCaptureScreenProps & { morph: object }) {
  const pressable = canRecord && !micDenied && !isStarting;
  const blocked = micDenied
    ? 'Ordio cannot reach your microphone. Allow it in your browser, then try again.'
    : !canRecord
      ? 'This browser cannot record audio. Try Chrome or Edge, or upload a file instead.'
      : startError;

  /* Pointerdown starts the take so a held press can finish it on release; a
     keyboard press only ever fires click (detail 0), so it starts there. */
  const onKeyboardClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0 && pressable) onPressStart();
  };

  return (
    <>
      <span aria-hidden="true" className="desk-dial-well" />

      <p className="absolute inset-x-0 top-11.5 m-0 text-center text-[26px] leading-tight tracking-tight text-acid-text-1">
        Sit about an arm away
        <br />
        <span className="text-acid-text-3">from your mic, then talk</span>
      </p>

      <div className="absolute top-1/2 left-1/2 size-92 -translate-x-1/2 -translate-y-1/2">
        <motion.div className="size-full" exit={{ scale: 0.18, opacity: 0 }} transition={morph}>
          <Dial />
        </motion.div>
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.button
            type="button"
            layoutId={PUCK_LAYOUT_ID}
            disabled={!pressable}
            onPointerDown={pressable ? onPressStart : undefined}
            onPointerUp={onPressEnd}
            onPointerLeave={onPressEnd}
            onClick={onKeyboardClick}
            className={deskPuck({ live: false })}
            aria-label="Start recording"
            title="Start recording · Space"
          >
            <motion.span layoutId={`${PUCK_LAYOUT_ID}-mark`} className="size-5 rounded-full bg-acid-error" />
          </motion.button>
        </div>
      </div>

      <div className="absolute inset-x-0 top-[calc(50%+200px)] flex justify-center px-8">
        {blocked ? (
          <p role="alert" className="m-0 max-w-90 text-center text-sm leading-snug text-acid-error">
            {blocked}
          </p>
        ) : (
          <span className="text-sm text-acid-text-2" aria-hidden="true">
            Click to record
          </span>
        )}
      </div>

      <div className="absolute inset-x-0 bottom-10 flex justify-center">
        <button
          type="button"
          onClick={onUpload}
          className="flex h-16 cursor-pointer items-center gap-12 rounded-full border border-acid-border-subtle bg-acid-surface-2 pr-2 pl-7 text-[17px] text-acid-text-1 transition-colors hover:bg-acid-surface-3"
        >
          Upload a file
          <span className="flex size-11 items-center justify-center rounded-full bg-acid-text-1 text-acid-bg-base">
            <HugeiconsIcon icon={Upload01Icon} size={16} strokeWidth={2} />
          </span>
        </button>
      </div>
    </>
  );
}

/** Restart · Stop · Pause while recording; Restart · Process · Discard once stopped. */
function DeskTakeDock({
  phase,
  onStop,
  onPause,
  onResume,
  onRestart,
  onProcess,
  onCancel,
  morph,
}: DeskCaptureScreenProps & { phase: Exclude<CapturePhase, 'idle'>; morph: object }) {
  const grow = { initial: { opacity: 0, scale: 0.4 }, animate: { opacity: 1, scale: 1 }, transition: morph };

  /* Processing has nothing to press here; Cancel sits top right, where it
     sat for the whole take. */
  if (phase === 'processing') return <div className="h-8 shrink-0" />;

  if (phase === 'ready') {
    return (
      <div className="flex w-full max-w-190 shrink-0 items-start gap-5 pt-6 pb-8">
        <DockSlot label="Restart">
          <button type="button" onClick={onRestart} className={deskDockButton()} aria-label="Restart recording">
            <HugeiconsIcon icon={RefreshIcon} size={22} strokeWidth={2} />
          </button>
        </DockSlot>
        <button type="button" onClick={onProcess} className={cn(captureCommitPill, 'mt-0.5 h-15')}>
          Process recording
        </button>
        <DockSlot label="Discard">
          <button type="button" onClick={onCancel} className={deskDockButton()} aria-label="Discard recording">
            <HugeiconsIcon icon={Cancel01Icon} size={20} strokeWidth={2} />
          </button>
        </DockSlot>
      </div>
    );
  }

  const isPaused = phase === 'paused';
  return (
    <div className="flex shrink-0 items-center justify-center gap-26 pt-6 pb-6">
      <motion.div {...grow}>
        <DockSlot label="Restart">
          <button type="button" onClick={onRestart} className={deskDockButton()} aria-label="Restart take">
            <HugeiconsIcon icon={RefreshIcon} size={22} strokeWidth={2} />
          </button>
        </DockSlot>
      </motion.div>

      <DockSlot label="Stop" strong>
        {/* The dial's record button, arrived: same layoutId, so it travels
            here from the dial's face rather than appearing. */}
        <motion.button
          type="button"
          layoutId={PUCK_LAYOUT_ID}
          onClick={onStop}
          className={deskPuck({ live: true })}
          aria-label="Stop and review recording"
          title="Stop and review"
        >
          <motion.span layoutId={`${PUCK_LAYOUT_ID}-mark`} className="size-8 rounded-[9px] bg-acid-error" />
        </motion.button>
      </DockSlot>

      <motion.div {...grow}>
        <DockSlot label={isPaused ? 'Resume' : 'Pause'}>
          <button
            type="button"
            onClick={isPaused ? onResume : onPause}
            className={deskDockButton({ tone: isPaused ? 'success' : 'neutral' })}
            aria-label={isPaused ? 'Resume recording' : 'Pause recording'}
            title={`${isPaused ? 'Resume' : 'Pause'} · Space`}
          >
            <HugeiconsIcon icon={isPaused ? PlayIcon : PauseIcon} size={22} strokeWidth={2} />
          </button>
        </DockSlot>
      </motion.div>
    </div>
  );
}

function DockSlot({ label, strong = false, children }: { label: string; strong?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-none flex-col items-center gap-2">
      {children}
      <span aria-hidden="true" className={cn('text-[13px]', strong ? 'text-acid-text-2' : 'text-acid-text-3')}>
        {label}
      </span>
    </div>
  );
}
