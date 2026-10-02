'use client';

/**
 * The two readouts every record screen draws while a take runs — how long it
 * has been, and whether the mic is hearing you.
 *
 * Lifted out of the phone's CaptureRecordView when the desk grew the same
 * record screen. ADR 0001 keeps the two viewports' components apart; it does
 * not ask each to keep its own clock, and two clocks would be two answers to
 * "how long is this take".
 */

import { useEffect, useRef, useState } from 'react';
import type { CapturePhase } from '@/lib/capture/types';

const TICK_MS = 50;
const LEVEL_SAMPLE_MS = 90;

/**
 * Elapsed recording time in ms. Counts only while recording: pausing freezes
 * it, resuming continues from where it stopped, and it survives into `ready`
 * so the finished length stays on screen. Remount (key on the take) to zero it.
 */
export function useTakeClock(phase: CapturePhase): number {
  const [elapsedMs, setElapsedMs] = useState(0);
  const bankedRef = useRef(0);

  useEffect(() => {
    if (phase !== 'recording') return;
    const startedAt = Date.now();
    const timer = setInterval(() => setElapsedMs(bankedRef.current + Date.now() - startedAt), TICK_MS);
    return () => {
      clearInterval(timer);
      bankedRef.current += Date.now() - startedAt;
      setElapsedMs(bankedRef.current);
    };
  }, [phase]);

  return elapsedMs;
}

/**
 * A rolling history of input level — one sample per slot, oldest first.
 * Samples only while recording, so a paused take shows a frozen wave rather
 * than a flat line that would read as "the mic died".
 */
export function useLevelHistory(phase: CapturePhase, audioLevel: number, bars: number): number[] {
  const levelRef = useRef(audioLevel);
  levelRef.current = audioLevel;
  const [history, setHistory] = useState<number[]>(() => Array(bars).fill(0));

  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = setInterval(() => {
      setHistory((prev) => [...prev.slice(1), Math.min(1, Math.max(0, levelRef.current))]);
    }, LEVEL_SAMPLE_MS);
    return () => clearInterval(timer);
  }, [phase]);

  return history;
}
