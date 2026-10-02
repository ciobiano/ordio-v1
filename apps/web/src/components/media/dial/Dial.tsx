/**
 * The record dial: a ring of ticks with a needle sweeping round it.
 *
 * It is the idle capture screen's instrument on both viewports — the record
 * button sits on its centre, and when a take starts the dial folds into that
 * centre while the waveform rises out of the same line. It lives under
 * `media/` rather than either viewport because, like the Orb, it is a visual
 * both trees draw; ADR 0001 keeps the screens separate, not their artwork.
 *
 * Pure SVG in a 260-unit box, so it scales to whatever square it is given.
 * Decorative: the button on top of it carries the label.
 */

import { cn } from '@/lib/utils';

const SIZE = 260;
const C = SIZE / 2;
/** A tick every 5°, with a longer one every 30° to read as a clock face. */
const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

/** The needle and its fading trail, leading edge first. */
const SWEEP = [
  { angle: 214, y1: 10, y2: 40, width: 3, tone: 'stroke-acid-accent' },
  { angle: 207, y1: 12, y2: 34, width: 2.4, tone: 'stroke-acid-text-1/85' },
  { angle: 201, y1: 12, y2: 30, width: 2.4, tone: 'stroke-acid-text-1/85' },
  { angle: 196, y1: 12, y2: 27, width: 2, tone: 'stroke-acid-text-1/40' },
] as const;

interface DialProps {
  className?: string;
}

export function Dial({ className }: DialProps) {
  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      aria-hidden="true"
      className={cn('block h-full w-full overflow-visible', className)}
    >
      {TICKS.map((angle) => (
        <line
          key={angle}
          x1={C}
          y1={12}
          x2={C}
          y2={angle % 30 === 0 ? 26 : 21}
          strokeWidth={2}
          strokeLinecap="round"
          className="stroke-acid-text-1/40"
          transform={`rotate(${angle} ${C} ${C})`}
        />
      ))}

      <g className="dial-sweep">
        {SWEEP.map((s) => (
          <line
            key={s.angle}
            x1={C}
            y1={s.y1}
            x2={C}
            y2={s.y2}
            strokeWidth={s.width}
            strokeLinecap="round"
            className={s.tone}
            transform={`rotate(${s.angle} ${C} ${C})`}
          />
        ))}
      </g>

      {/* Two faint guides crossing the face — a viewfinder's alignment marks. */}
      <line x1={40} y1={148} x2={96} y2={140} strokeWidth={1} strokeDasharray="3 4" className="stroke-acid-text-1/20" />
      <line x1={166} y1={168} x2={176} y2={232} strokeWidth={1} strokeDasharray="3 4" className="stroke-acid-text-1/20" />
      <circle cx={C} cy={C} r={74} fill="none" strokeWidth={1.5} className="stroke-acid-text-1/12" />
      <path d="M 74 178 A 74 74 0 0 0 186 178" fill="none" strokeWidth={22} className="stroke-acid-text-1/5" />
    </svg>
  );
}
