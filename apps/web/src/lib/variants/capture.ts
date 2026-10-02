/**
 * Chrome for the recording screen — its buttons, hero and sheet.
 */

import { cva } from 'class-variance-authority';

/**
 * Unified Capture screen — dock/header primitives for the idle → recording → paused →
 * ready → processing morphing shell. Matches the Claude Design "Unified Capture" mockup's
 * black/white iOS aesthetic directly (kept distinct from the acid system below — this
 * screen's visual language comes from the commissioned design, not the acid palette).
 */
/**
 * Glossy dark sphere — the shared look for every round icon button in this feature (header
 * nav, sidebar search/gear, dock settings/stop/cancel). `.capture-glossy-btn` (globals.css)
 * carries the radial-gradient + inset-shadow combo, since that's unwieldy as a utility string.
 */
const captureGlossyBtn =
  'capture-glossy-btn shrink-0 rounded-full flex items-center justify-center ' +
  'text-white cursor-pointer transition-transform duration-300';

/** 44px — the minimum touch target, and the size the approved capture design draws. */
export const captureNavBtn = `${captureGlossyBtn} w-11 h-11`;

/**
 * Round dock button — settings/stop/pause/play/restart/cancel, 40px (down from the mockup's
 * earlier 54-64px pass). Tone maps to what the action *means*, using the acid semantic
 * tokens instead of one undifferentiated red: `primary` (lime) for the confident "stop and
 * review" action, `warning` (amber) for pause, `success` (green) for resume, `danger` (red)
 * for restart since it discards the current take.
 */
export const captureRoundBtn = cva('shrink-0 rounded-full flex items-center justify-center transition-transform duration-150 active:scale-94', {
  variants: {
    /** `md` is the desk transport's 40px; `lg` is the phone dock's 56px thumb target. */
    size: {
      md: 'w-10 h-10',
      lg: 'w-14 h-14 short:w-12 short:h-12',
    },
    tone: {
      neutral: `${captureGlossyBtn}`,
      primary: 'border-none cursor-pointer text-acid-on-accent bg-acid-accent',
      warning: 'cursor-pointer text-acid-warning bg-acid-warning/16 border border-acid-warning/50',
      success: 'cursor-pointer text-acid-success bg-acid-success/16 border border-acid-success/50',
      danger: 'cursor-pointer text-acid-error bg-acid-error/16 border border-acid-error/50',
    },
  },
  defaultVariants: { tone: 'neutral', size: 'md' },
});

/**
 * The take's primary control while recording: a coral stop square inside a
 * ringed well, the shape every voice-memo app uses for "stop", so it is found
 * without reading the label.
 */
export const captureStopHero =
  'shrink-0 w-21 h-21 short:w-18 short:h-18 rounded-full flex items-center justify-center cursor-pointer ' +
  'bg-acid-bg-base border-3 border-acid-error/40 shadow-[0_0_0_8px_color-mix(in_srgb,var(--acid-error)_8%,transparent)] ' +
  'transition-transform duration-150 active:scale-94';

/** The lime commit pill, raised on its own darker lip — the sticker press. */
export const captureCommitPill =
  'h-14 short:h-12 flex-1 min-w-0 rounded-full border-none cursor-pointer bg-acid-accent text-acid-on-accent ' +
  'text-base font-semibold shadow-[0_3px_0_var(--acid-accent-lip)] transition-[transform,box-shadow] duration-100 ' +
  'active:translate-y-0.75 active:shadow-none';

/**
 * The record button on the idle dial's face — a paper puck with a red dot,
 * lifted off the dial by its shadow. Once a take starts it travels into the
 * dock and becomes `captureStopHero` (the two share a framer `layoutId`).
 */
export const captureDialPuck =
  'flex h-25 w-25 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-acid-text-1 p-0 ' +
  'shadow-[0_10px_28px_rgba(0,0,0,0.55)] transition-transform duration-150 active:scale-94 ' +
  'disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-acid-accent';

/** "Upload a file" at the foot of the idle sheet: a label with a paper well holding the glyph. */
export const captureUploadPill =
  'flex h-14 cursor-pointer items-center gap-7 rounded-full border border-acid-border-subtle bg-acid-surface-2 ' +
  'pr-2 pl-5.5 text-base text-acid-text-1 transition-transform duration-150 active:scale-97';

/**
 * The capture sheet: one rounded card that rests low under the dial while
 * idle and rises to the header for the take. Its `top` is animated by
 * framer-motion (CaptureScreen), so only the static frame lives here.
 */
export const captureSheet =
  'absolute inset-x-2 bottom-2 overflow-hidden rounded-[40px] border border-acid-border-subtle bg-acid-surface-1';

/** "Resume · <name> · 0:42" — the newest take, above the resting sheet. Top is set by the caller. */
export const captureResumeChip =
  'absolute left-4 flex h-8.5 max-w-[calc(100%-2rem)] items-center rounded-full border border-acid-border-subtle ' +
  'bg-acid-surface-2 px-3.5 text-[13px] font-medium text-acid-text-1 no-underline transition-colors hover:bg-acid-surface-3';

/* ── Desk capture: the "Dial" screen at desktop widths ────────────────────
   The phone's capture chrome above, opened up for a window. Separate
   definitions because the desk's sizes are its own (ADR 0001); the same
   tokens, because there is one design system. */

const DESK_MORPH = 'duration-[660ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none';

/** The idle left column. Steps aside, and out, while a take runs. */
export const deskCaptureColumn = cva(
  `absolute top-22 bottom-10 left-14 flex w-105 flex-col transition-[opacity,transform] ${DESK_MORPH}`,
  {
    variants: {
      live: {
        false: 'translate-x-0 opacity-100',
        true: 'pointer-events-none -translate-x-12 opacity-0',
      },
    },
    defaultVariants: { live: false },
  }
);

/**
 * The instrument card. At rest it holds the dial to the right of the column;
 * for the take it widens to the whole window. `left` transitions in CSS — a
 * min() at rest so a 1080px window still leaves the dial its room.
 */
export const deskCaptureInstrument = cva(
  `absolute top-22 right-6 bottom-6 overflow-hidden rounded-[48px] border border-acid-border-subtle bg-acid-surface-1 transition-[left] ${DESK_MORPH}`,
  {
    variants: {
      live: {
        false: 'left-[min(560px,40%)]',
        true: 'left-6',
      },
    },
    defaultVariants: { live: false },
  }
);

/** The record button: a paper puck at rest, the ringed Stop well once live. */
export const deskPuck = cva(
  'flex shrink-0 cursor-pointer items-center justify-center rounded-full p-0 transition-transform duration-150 active:scale-95 ' +
    'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-acid-accent disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      live: {
        false: 'size-35.5 border-0 bg-acid-text-1 shadow-[0_14px_40px_rgba(0,0,0,0.55),inset_0_-3px_0_rgba(10,11,9,0.1)]',
        true: 'size-23 border-3 border-acid-error/40 bg-acid-bg-base shadow-[0_0_0_10px_color-mix(in_srgb,var(--acid-error)_8%,transparent)]',
      },
    },
    defaultVariants: { live: false },
  }
);

/** Round dock buttons either side of the puck, and the top-right icon buttons. */
export const deskDockButton = cva(
  'flex shrink-0 cursor-pointer items-center justify-center rounded-full border-0 transition-colors duration-150 ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acid-accent',
  {
    variants: {
      size: {
        sm: 'size-11',
        md: 'size-16',
      },
      tone: {
        neutral: 'bg-acid-surface-2 text-acid-text-1 hover:bg-acid-surface-3',
        success: 'border border-acid-success/50 bg-acid-success/16 text-acid-success',
      },
    },
    defaultVariants: { size: 'md', tone: 'neutral' },
  }
);

/** REC / PAUSED / READY / PROCESSING, centred over the take. */
export const deskCapturePill = cva('flex h-8 items-center gap-2 rounded-full px-3', {
  variants: {
    tone: {
      rec: 'bg-acid-error/12 text-acid-error',
      paused: 'bg-acid-warning/12 text-acid-warning',
      calm: 'bg-acid-text-1/8 text-acid-text-2',
    },
  },
  defaultVariants: { tone: 'calm' },
});

/** A recent take on the idle column: its name and length, one tap from the editor. */
export const deskRecentChip =
  'flex h-10 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-acid-border-subtle bg-acid-surface-2 px-4 ' +
  'text-sm font-medium text-acid-text-1 transition-colors duration-150 hover:border-acid-border-strong hover:bg-acid-surface-3';
