'use client';

import { OrdioMark } from '@/components/ui/OrdioMark';
import { PROCESSING_STEPS, processingStepState } from '@/lib/capture/processingSteps';
import { CaptureRecordView } from './CaptureRecordView';
import { ProcessingSteps } from './ProcessingSteps';
import type { CapturePhase } from '@/lib/capture/types';

interface CaptureStageProps {
  phase: CapturePhase;
  audioLevel: number;
  isSpeaking: boolean;
  /** Finished utterances, in order — the just-said line recedes above the active one. */
  committedCaptionLines: string[];
  /** Text of the utterance currently being transcribed, if any. */
  interimCaptionText: string;
  /** 0–100, from useAudioProcessing. */
  processingProgress: number;
  /** Changes when a take is thrown away, so the record clock starts from zero. */
  takeId: number;
}

/**
 * The risen sheet's body: the record screen while a take is live or waiting,
 * and the same frame with the pipeline's progress while it processes. Idle is
 * not drawn here — the resting sheet is CaptureIdleDial.
 */
export function CaptureStage({
  phase,
  audioLevel,
  isSpeaking,
  committedCaptionLines,
  interimCaptionText,
  processingProgress,
  takeId,
}: CaptureStageProps) {
  if (phase === 'recording' || phase === 'paused' || phase === 'ready') {
    return (
      <CaptureRecordView
        key={takeId}
        phase={phase}
        audioLevel={audioLevel}
        isSpeaking={isSpeaking}
        committedCaptionLines={committedCaptionLines}
        interimCaptionText={interimCaptionText}
      />
    );
  }

  if (phase === 'processing') {
    return <CaptureProcessingView progress={processingProgress} />;
  }

  return null;
}

/**
 * Processing, in the record screen's own frame: the percentage where the clock
 * was, the Ordio mark pulsing where the waveform was, and the four real
 * pipeline stages where the transcript was — so nothing jumps when you tap
 * Process, the content of each slot just changes.
 */
function CaptureProcessingView({ progress }: { progress: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  const current = PROCESSING_STEPS.find((_, i) => processingStepState(i, pct) === 'now');

  return (
    <div className="flex min-h-0 flex-1 flex-col px-4">
      <div className="flex flex-col items-center gap-1.5 pt-6 short:pt-2">
        <span
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label="Processing"
          className="font-acid-mono text-6xl leading-none tracking-tighter text-acid-text-1 tabular-nums short:text-5xl"
        >
          {pct}
          <span className="text-acid-text-3">%</span>
        </span>
        <span className="text-sm text-acid-text-3" aria-live="polite">
          {current ? current.label : 'Finishing up'}
        </span>
      </div>

      <div className="mt-7 flex h-33 shrink-0 items-center justify-center short:mt-4 short:h-22">
        <OrdioMark motion="pulse" size={170} className="text-acid-text-1 short:w-36 short:h-auto" />
      </div>

      <ProcessingSteps progress={pct} className="mt-5 short:mt-3" />
    </div>
  );
}
