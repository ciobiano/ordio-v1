'use client';

/**
 * What the risen instrument shows above its dock: the take's clock, the wave
 * and the running transcript — or, once processing, the same three slots
 * holding the percentage, the pulsing mark and the pipeline's real stages.
 *
 * The desk's own copy of the phone's record view (ADR 0001). The clock and
 * the level history come from the same hooks, so the two cannot disagree
 * about how long a take is.
 */

import { OrdioMark } from '@/components/ui/OrdioMark';
import { deriveStatusText } from '@/lib/capture/phase';
import { formatRecordClock } from '@/lib/capture/recordClock';
import { PROCESSING_STEPS, processingStepState } from '@/lib/capture/processingSteps';
import { useLevelHistory, useTakeClock } from '@/hooks/recording/useTakeMeters';
import type { CapturePhase } from '@/lib/capture/types';
import { cn } from '@/lib/utils';

/** Bars to the left of the playhead, and empty slots still ahead of it. */
const WAVE_BARS = 56;
const WAVE_AHEAD = 18;

const STATUS_LINE: Record<ReturnType<typeof deriveStatusText>['kind'], string> = {
  idle: '',
  paused: 'Paused',
  'too-quiet': 'Too quiet — move a little closer',
  listening: 'Listening',
  'voice-detected': 'Recording',
  ready: 'Ready to process',
};

interface DeskTakeBodyProps {
  phase: Exclude<CapturePhase, 'idle'>;
  audioLevel: number;
  isSpeaking: boolean;
  committedCaptionLines: string[];
  interimCaptionText: string;
  /** 0–100, as `useAudioProcessing` reports it. Not a 0–1 fraction. */
  processingProgress: number;
}

export function DeskTakeBody(props: DeskTakeBodyProps) {
  if (props.phase === 'processing') return <DeskProcessingBody progress={props.processingProgress} />;
  return <DeskRecordBody {...props} phase={props.phase} />;
}

function DeskRecordBody({
  phase,
  audioLevel,
  isSpeaking,
  committedCaptionLines,
  interimCaptionText,
}: DeskTakeBodyProps & { phase: 'recording' | 'paused' | 'ready' }) {
  const clock = formatRecordClock(useTakeClock(phase));
  const history = useLevelHistory(phase, audioLevel, WAVE_BARS);
  const status = deriveStatusText({ phase, audioLevel, isSpeaking });
  const isLive = phase === 'recording';

  const hasInterim = interimCaptionText.trim().length > 0;
  const pastLine = hasInterim ? committedCaptionLines.at(-1) : committedCaptionLines.at(-2);
  const currentLine = hasInterim ? interimCaptionText : (committedCaptionLines.at(-1) ?? '');

  return (
    <>
      <div className="flex flex-col items-center gap-2.5 pt-11">
        <span
          role="timer"
          aria-label={`Recorded ${clock.spoken}`}
          className="font-acid-mono text-[64px] leading-none tracking-tighter text-acid-text-1 tabular-nums"
        >
          {clock.main}
          <span className="text-acid-text-3">.{clock.hundredths}</span>
        </span>
        <span className="text-sm text-acid-text-3" aria-live="polite">
          {STATUS_LINE[status.kind]}
        </span>
      </div>

      <div aria-hidden="true" className="mt-6 flex h-40 w-full shrink-0 items-center justify-center gap-1.5 overflow-hidden">
        {history.map((level, i) => (
          <span
            key={i}
            className="w-1 shrink-0 rounded-full bg-acid-text-1 transition-[height] duration-100 ease-out"
            style={{ height: `${Math.max(3, level * 100)}%`, opacity: 0.2 + (0.8 * i) / (WAVE_BARS - 1) }}
          />
        ))}
        <span className={cn('ml-1 h-full w-0.5 shrink-0 rounded-full', isLive ? 'bg-acid-error' : 'bg-acid-warning')} />
        {Array.from({ length: WAVE_AHEAD }, (_, i) => (
          <span key={`ahead-${i}`} className="h-1 w-1 shrink-0 rounded-full bg-acid-text-1/12" />
        ))}
      </div>

      <section
        aria-label="Live transcript"
        className="mt-6 flex min-h-0 w-full max-w-190 flex-1 flex-col gap-3 overflow-hidden rounded-[28px] border border-acid-border-subtle bg-acid-bg-subtle px-7 py-6"
      >
        <div className="flex items-center justify-between">
          <span className="font-acid-mono text-[11px] tracking-widest text-acid-text-3">LIVE TRANSCRIPT</span>
          <span className="text-[13px] text-acid-text-3">Final captions after you stop</span>
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden" aria-live="polite">
          {currentLine.length === 0 ? (
            <p className="m-0 text-[22px] leading-snug text-acid-text-3">
              {isLive ? 'Start talking — your words land here as you say them.' : 'Nothing transcribed yet.'}
            </p>
          ) : (
            <>
              {pastLine && <p className="m-0 line-clamp-2 text-[22px] leading-snug text-acid-text-3">{pastLine}</p>}
              <p className="m-0 text-[22px] leading-snug text-acid-text-1">
                {currentLine}
                {isLive && <span className="ml-0.5 inline-block h-5.5 w-0.5 translate-y-1 animate-pulse bg-acid-text-1" />}
              </p>
            </>
          )}
        </div>
      </section>
    </>
  );
}

/**
 * Processing in the same frame: nothing jumps when Process is pressed, the
 * content of each slot just changes.
 */
function DeskProcessingBody({ progress }: { progress: number }) {
  /* A percentage, clamped: a stage that overshoots must not read 104%. */
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  const current = PROCESSING_STEPS.find((_, i) => processingStepState(i, pct) === 'now');

  return (
    <>
      <div className="flex flex-col items-center gap-2.5 pt-11">
        <span
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label="Processing"
          className="font-acid-mono text-[64px] leading-none tracking-tighter text-acid-text-1 tabular-nums"
        >
          {`${pct}%`}
        </span>
        <span className="text-sm text-acid-text-3" aria-live="polite">
          {current ? current.label : 'Finishing up'}
        </span>
      </div>

      <div className="mt-6 flex h-40 shrink-0 items-center justify-center">
        <OrdioMark motion="pulse" size={200} className="text-acid-text-1" />
      </div>

      <ol className="m-0 mt-6 flex w-full max-w-90 list-none flex-col gap-3 p-0">
        {PROCESSING_STEPS.map((step, i) => {
          const state = processingStepState(i, pct);
          return (
            <li key={step.label} data-state={state} className="flex items-center gap-3 text-[15px]">
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-4.5 flex-none items-center justify-center rounded-full border text-[10px]',
                  state === 'done' && 'border-acid-text-2 text-acid-text-2',
                  state === 'now' && 'border-dashed border-acid-accent',
                  state === 'todo' && 'border-acid-text-4'
                )}
              >
                {state === 'done' ? '✓' : ''}
              </span>
              <span
                className={cn(
                  state === 'done' && 'text-acid-text-2',
                  state === 'now' && 'font-semibold text-acid-text-1',
                  state === 'todo' && 'text-acid-text-3'
                )}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
}
