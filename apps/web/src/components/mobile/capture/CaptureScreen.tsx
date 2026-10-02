'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion, useDragControls, useReducedMotion } from 'framer-motion';
import type { PanInfo } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, RefObject } from 'react';
import { useHaptics } from '@/hooks/useHaptics';
import { FILE_ACCEPT_ATTRIBUTE } from '@/lib/fileValidation';
import type { FeatureKey } from '@/lib/featureGates';
import { OrdSheet, OrdSheetActions } from '@/components/ui/OrdSheet';
import { DangerBadge } from '@/components/ui/SheetGlyphs';
import { sheetButton } from '@/lib/variants';
import { CaptureHeader } from './CaptureHeader';
import { CaptureStage } from './CaptureStage';
import { CaptureDock } from './CaptureDock';
import { CaptureIdleDial } from './CaptureIdleDial';
import { CaptureSidebar } from './CaptureSidebar';
import { useRecentSessions } from '@/hooks/session/useRecentSessions';
import { formatDuration } from '@/components/saved-audio/formatters';
import { captureResumeChip, captureSheet } from '@/lib/variants';
import { deriveCapturePhase } from '@/lib/capture/phase';
import { computeSidebarRevealPx } from './sidebarReveal';
import type { RecordingSubPhase } from '@/lib/capture/types';

const RecordingSettingsSheet = dynamic(
  () => import('@/components/mobile/recording/RecordingSettingsSheet').then((m) => ({ default: m.RecordingSettingsSheet })),
  { ssr: false }
);

const FALLBACK_CONTAINER_PX = 440; // matches the outer container's max-w-[440px]
const FALLBACK_CONTAINER_HEIGHT_PX = 664; // an iPhone 12 in Safari, between the bars

/** The header row the sheet rises to meet while recording — `h-16`. */
const HEADER_PX = 64;
/** At rest the sheet's top sits at 30% of the screen, less this overlap. */
const IDLE_SHEET_RATIO = 0.3;
const IDLE_SHEET_OVERLAP_PX = 26;
/** The resume chip floats this far above the resting sheet. */
const RESUME_CHIP_GAP_PX = 52;

/**
 * The morph between idle and recording: one curve and one duration for every
 * part that moves, so the sheet, the puck and the dock arrive together.
 */
const MORPH = { duration: 0.62, ease: [0.32, 0.72, 0, 1] } as const;

/** Where the sheet rests while idle, measured down from the header. */
export function idleSheetOffsetPx(containerHeightPx: number): number {
  return Math.max(
    0,
    Math.round(containerHeightPx * IDLE_SHEET_RATIO) - IDLE_SHEET_OVERLAP_PX - HEADER_PX
  );
}

// Velocity-aware spring so a release mid-drag settles from the finger's actual
// momentum instead of restarting a fixed-duration tween (the old 0.44s tween
// read as lag). Tuned to settle in ~350ms without visible oscillation.
const SIDEBAR_SPRING = { type: 'spring', stiffness: 420, damping: 42, mass: 0.9 } as const;

// A flick past this speed (px/s) wins over position — matches platform sheet behavior.
const FLICK_VELOCITY_PX_S = 300;

interface CaptureScreenProps {
  currentState: 'idle' | 'recording' | 'processing';
  audioLevel: number;
  isSpeaking: boolean;
  isStarting: boolean;
  micDenied: boolean;
  /** Why the last start failed, when it was not a permission refusal. */
  startError?: string | null;
  canRecord: boolean;
  processingProgress: number;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  isPaused: boolean;
  committedCaptionLines: string[];
  interimCaptionText: string;
  onStartRecording: () => void;
  onPauseRecording: () => void;
  onResumeRecording: () => void;
  onStopRecording: () => void;
  onRestart: () => void;
  onProceed: () => void;
  onCancel: () => void;
  onLocked: (feature: FeatureKey) => void;
}

export function CaptureScreen({
  currentState,
  audioLevel,
  isSpeaking,
  isStarting,
  micDenied,
  startError = null,
  canRecord,
  processingProgress,
  fileInputRef,
  onFileUpload,
  isPaused,
  committedCaptionLines,
  interimCaptionText,
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onStopRecording,
  onRestart,
  onProceed,
  onCancel,
  onLocked,
}: CaptureScreenProps) {
  const [recordingSubPhase, setRecordingSubPhase] = useState<RecordingSubPhase>('recording');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  // Restart and cancel both discard whatever's been captured so far — gated behind
  // a confirm (matching CaptureSidebar's delete-recording flow) instead of firing
  // on a single tap. Lives here, not in CaptureDock, so the header's back arrow
  // (a second entry point to the same cancel action) goes through the same gate.
  const [pendingAction, setPendingAction] = useState<'restart' | 'cancel' | null>(null);
  // Bumped whenever a take is thrown away, so the record clock restarts at zero.
  const [takeId, setTakeId] = useState(0);
  const { trigger } = useHaptics();

  const pressActiveRef = useRef(false);
  const pressStartRef = useRef(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();
  const [revealPx, setRevealPx] = useState(() => computeSidebarRevealPx(FALLBACK_CONTAINER_PX));
  const [containerHeight, setContainerHeight] = useState(FALLBACK_CONTAINER_HEIGHT_PX);
  const reduceMotion = useReducedMotion();
  const morph = reduceMotion ? { duration: 0 } : MORPH;

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => {
      setRevealPx(computeSidebarRevealPx(node.offsetWidth));
      // jsdom reports 0 for every box; keep the fallback rather than collapse.
      if (node.offsetHeight > 0) setContainerHeight(node.offsetHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const phase = deriveCapturePhase({ currentState, recordingSubPhase, isPaused });
  const isIdle = phase === 'idle';
  const sheetOffset = idleSheetOffsetPx(containerHeight);
  const chipOffset = sheetOffset - RESUME_CHIP_GAP_PX;

  // The newest take, offered back on the idle screen. Waits for the answer:
  // a chip that blinks in a beat after the page would read as a layout bug.
  const recent = useRecentSessions(1);
  const lastTake = recent.returning ? recent.sessions[0] : null;

  const canPress = canRecord && !isStarting && !micDenied;
  const blockedReason = micDenied
    ? 'Ordio cannot reach your microphone. Allow it in your browser settings, then reload.'
    : !canRecord
      ? 'This browser cannot record audio. Upload a file instead.'
      : startError;

  // Matches the mockup's onPrimaryDown/finishPress model: pressing down starts recording
  // immediately (no artificial hold delay — a plain tap must work), and a long hold that's
  // still active on release auto-advances straight to 'ready', as a quick-finish shortcut.
  const handlePrimaryDown = useCallback(() => {
    if (!canRecord || isStarting || micDenied || phase !== 'idle') return;
    pressActiveRef.current = true;
    pressStartRef.current = Date.now();
    setRecordingSubPhase('recording');
    onStartRecording();
  }, [canRecord, isStarting, micDenied, phase, onStartRecording]);

  const handleGoReady = useCallback(() => {
    trigger('heavy');
    setRecordingSubPhase('stopped');
    onStopRecording();
  }, [onStopRecording, trigger]);

  // A press started from idle that's still held past this threshold on release auto-advances
  // to 'ready' — a quick-finish shortcut. A plain tap just leaves the recording running.
  const PRESS_AUTO_FINISH_MS = 350;
  const finishPress = useCallback(() => {
    if (!pressActiveRef.current) return;
    pressActiveRef.current = false;
    const held = Date.now() - pressStartRef.current;
    if (held > PRESS_AUTO_FINISH_MS) handleGoReady();
  }, [handleGoReady]);

  const handlePause = useCallback(() => {
    trigger('light');
    onPauseRecording();
  }, [onPauseRecording, trigger]);

  const handleResume = useCallback(() => {
    trigger('medium');
    onResumeRecording();
  }, [onResumeRecording, trigger]);

  const handleRestart = useCallback(() => {
    trigger('medium');
    setRecordingSubPhase('recording');
    setTakeId((id) => id + 1);
    onRestart();
  }, [onRestart, trigger]);

  const handleProcess = useCallback(() => {
    trigger('success');
    onProceed();
  }, [onProceed, trigger]);

  const handleCancel = useCallback(() => {
    trigger('medium');
    setRecordingSubPhase('recording');
    setTakeId((id) => id + 1);
    onCancel();
  }, [onCancel, trigger]);

  const requestRestart = useCallback(() => setPendingAction('restart'), []);
  const requestCancel = useCallback(() => setPendingAction('cancel'), []);

  const confirmPendingAction = useCallback(() => {
    if (pendingAction === 'restart') handleRestart();
    else if (pendingAction === 'cancel') handleCancel();
    setPendingAction(null);
  }, [pendingAction, handleRestart, handleCancel]);

  const closeFiles = useCallback(() => setFilesOpen(false), []);

  const handleSidebarDragEnd = useCallback(
    (_event: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
      if (Math.abs(info.velocity.x) > FLICK_VELOCITY_PX_S) {
        setFilesOpen(info.velocity.x > 0);
        return;
      }
      const draggedTo = (filesOpen ? revealPx : 0) + info.offset.x;
      setFilesOpen(draggedTo > revealPx / 2);
    },
    [filesOpen, revealPx]
  );

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-[440px] h-dvh mx-auto overflow-hidden select-none"
      style={{ perspective: '1400px' }}
    >
      {/* Sidebar sits behind the page at all times; revealed as the page slides right.
          Its width matches the reveal distance — content laid out at full container
          width would put row actions (e.g. swipe-to-delete) under the covering page. */}
      <div className="absolute inset-y-0 left-0 z-1 bg-[color:var(--sheet-bg)]" style={{ width: revealPx }}>
        <CaptureSidebar
          onOpenSettings={() => setSettingsOpen(true)}
          onClose={closeFiles}
        />
      </div>

      {!filesOpen && (
        <div
          role="button"
          aria-label="Open recordings by swiping"
          className="absolute left-0 top-0 bottom-0 z-3 w-6"
          onPointerDown={(e) => dragControls.start(e)}
        />
      )}

      <motion.div
        className="absolute inset-0 z-2 flex flex-col bg-acid-bg-base text-acid-text-1 overflow-hidden safe-pt"
        drag="x"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ left: 0, right: revealPx }}
        dragElastic={0}
        dragMomentum={false}
        onDragEnd={handleSidebarDragEnd}
        animate={{
          x: filesOpen ? revealPx : 0,
          borderTopLeftRadius: filesOpen ? 40 : 0,
          borderBottomLeftRadius: filesOpen ? 40 : 0,
        }}
        transition={SIDEBAR_SPRING}
        style={{
          willChange: 'transform',
          boxShadow: filesOpen ? '-18px 0 40px rgba(0,0,0,.55)' : 'none',
        }}
      >
        {filesOpen && (
          <button
            type="button"
            aria-label="Close recordings"
            onClick={closeFiles}
            onPointerDown={(e) => dragControls.start(e)}
            className="absolute inset-0 z-100 border-none bg-transparent cursor-default"
          />
        )}

        <CaptureHeader
          phase={phase}
          onOpenFiles={() => setFilesOpen(true)}
          onBack={requestCancel}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {/* A faint light falling on the top of the idle screen, from above. */}
        <motion.div
          aria-hidden="true"
          className="capture-idle-glow"
          initial={false}
          animate={{ opacity: isIdle ? 1 : 0 }}
          transition={morph}
        />

        <div className="relative min-h-0 flex-1">
          {isIdle && lastTake && chipOffset >= 8 && (
            <Link
              href={`/create/export/${lastTake.id}`}
              className={captureResumeChip}
              style={{ top: chipOffset }}
            >
              <span className="truncate">
                Resume · {lastTake.name} · {formatDuration(lastTake.durationMs)}
              </span>
            </Link>
          )}

          {/* The sheet: rests low with the dial on it, and rises to the header
              as the take starts — the record screen is the same sheet, risen. */}
          <motion.section
            className={captureSheet}
            initial={false}
            animate={{ top: isIdle ? sheetOffset : 0 }}
            transition={morph}
          >
            {isIdle ? (
              <CaptureIdleDial
                canPress={canPress}
                blockedReason={blockedReason}
                onPressStart={handlePrimaryDown}
                onPressEnd={finishPress}
                // Straight to the browser's own picker. iOS Safari always shows
                // its native chooser (Photo Library / Take Video / Choose File)
                // for a file input, so a sheet of ours in front of it meant two
                // sheets in a row asking the same question. Synchronous on
                // purpose: the click must stay inside the tap's user gesture.
                onOpenUpload={() => fileInputRef.current?.click()}
              />
            ) : (
              <div className="flex h-full min-h-0 flex-col">
                <motion.div
                  className="flex min-h-0 flex-1 flex-col"
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={morph}
                >
                  <CaptureStage
                    phase={phase}
                    committedCaptionLines={committedCaptionLines}
                    interimCaptionText={interimCaptionText}
                    audioLevel={audioLevel}
                    isSpeaking={isSpeaking}
                    processingProgress={processingProgress}
                    takeId={takeId}
                  />
                </motion.div>

                <CaptureDock
                  phase={phase}
                  onGoReady={handleGoReady}
                  onProcess={handleProcess}
                  onPause={handlePause}
                  onResume={handleResume}
                  onRestart={requestRestart}
                  onCancel={requestCancel}
                />
              </div>
            )}
          </motion.section>
        </div>

        <RecordingSettingsSheet isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} onLocked={onLocked} />

        <OrdSheet
          open={pendingAction !== null}
          onOpenChange={(open) => !open && setPendingAction(null)}
          role="alertdialog"
          title={pendingAction === 'restart' ? 'Restart recording?' : 'Discard recording?'}
          description={
            pendingAction === 'restart'
              ? 'This take will be discarded and you’ll start over.'
              : 'This recording will be lost.'
          }
          icon={<DangerBadge kind="bin" />}
          footer={
            <OrdSheetActions>
              <button type="button" className={sheetButton({ tone: 'secondary' })} onClick={() => setPendingAction(null)}>
                Cancel
              </button>
              <button type="button" className={sheetButton({ tone: 'danger' })} onClick={confirmPendingAction}>
                {pendingAction === 'restart' ? 'Restart' : 'Discard'}
              </button>
            </OrdSheetActions>
          }
        />

        <input
          ref={fileInputRef}
          type="file"
          accept={FILE_ACCEPT_ATTRIBUTE}
          className="hidden"
          onChange={onFileUpload}
        />
      </motion.div>
    </div>
  );
}
