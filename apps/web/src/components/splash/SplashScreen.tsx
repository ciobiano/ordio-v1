'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAuth, useClerk } from '@clerk/nextjs';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Orb } from '@/components/primitives/orb/Orb';
import { SlideToContinue } from './SlideToContinue';
import { useNavigate, useOverlayLoading } from '@/components/NavigationTransition';
import { acidCta, acidEyebrow, acidHeading } from '@/lib/variants';

type CycleType = 'time-based' | 'welcome-back';

interface GreetingConfig {
  text: string;
  /** Acid semantic token — never a raw hex. */
  color: string;
}

function getTimeBasedGreeting(): GreetingConfig {
  const hour = new Date().getHours();
  if (hour < 12) return { text: 'Good morning', color: 'text-acid-success' };
  if (hour < 17) return { text: 'Good afternoon', color: 'text-acid-info' };
  return { text: 'Good evening', color: 'text-acid-warning' };
}

const GREETING_OPTIONS: Record<CycleType, () => GreetingConfig> = {
  'time-based': getTimeBasedGreeting,
  'welcome-back': () => ({ text: 'Welcome back', color: 'text-acid-accent' }),
};

const CYCLE_TYPES: CycleType[] = ['time-based', 'welcome-back'];

const ENTRANCE_EASE = [0.22, 1, 0.36, 1] as const;

/** Circle mark + wordmark. Aligned to the same 24px inset as the footer copy. */
function Logo() {
  return (
    <div className="flex items-center gap-2">
      <span className="h-6 w-6 rounded-full bg-acid-accent" aria-hidden="true" />
      <span className="font-acid-display text-acid-label font-bold text-acid-text-1">
        Ordio
      </span>
    </div>
  );
}

/**
 * Shared shell for both auth states.
 *
 * Layout is a flex column, not absolute positioning: the old screen anchored
 * copy to `var(--splash-bottom)`, dashes to `bottom-24` and the CTA to
 * `bottom-7` — three unrelated magic numbers that drifted apart. A single
 * column with one gap scale means the footer stack can't misalign, and the
 * Orb is centred by the layout rather than by a hand-tuned offset.
 */
function SplashShell({
  children,
  action,
}: {
  children: React.ReactNode;
  action: React.ReactNode;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <main className="flex min-h-dvh flex-col bg-acid-bg-base safe-pt safe-pb">
      <header className="px-6 pt-5">
        <Logo />
      </header>

      {/* Stage — the Orb owns its own glow ring, so no separate halo element
          can fall out of concentric alignment with it. */}
      <div className="grid flex-1 place-items-center px-6">
        <Orb state="idle" intensity={0} ariaLabel="Ordio" />
      </div>

      <motion.footer
        initial={reducedMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: ENTRANCE_EASE }}
        className="flex flex-col gap-acid-xl px-6 pb-7"
      >
        <div className="flex flex-col gap-acid-sm">{children}</div>
        {action}
      </motion.footer>
    </main>
  );
}

export function SplashScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const { openSignUp } = useClerk();
  const { navigate } = useNavigate();
  useOverlayLoading(!isLoaded);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!isSignedIn) return;
    const interval = setInterval(() => {
      setIndex((i) => (i + 1) % CYCLE_TYPES.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [isSignedIn]);

  const greeting = useMemo(() => GREETING_OPTIONS[CYCLE_TYPES[index]](), [index]);

  if (!isLoaded) return null;

  if (isSignedIn) {
    return (
      <SplashShell action={<SlideToContinue onComplete={() => navigate('/create')} />}>
        <AnimatePresence mode="wait">
          <motion.p
            key={greeting.text}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: ENTRANCE_EASE }}
            className={`${acidEyebrow} ${greeting.color}`}
            aria-live="polite"
          >
            {greeting.text}
          </motion.p>
        </AnimatePresence>
        <h1 className={acidHeading({ level: 'display' })}>
          <span className="font-normal text-acid-text-2">Ready to</span>{' '}
          <span className="font-black">create?</span>
        </h1>
      </SplashShell>
    );
  }

  return (
    <SplashShell
      action={
        <button type="button" onClick={() => openSignUp()} className={acidCta()}>
          Get started
        </button>
      }
    >
      <p className={acidEyebrow}>Record. Transcribe. Share.</p>
      <h1 className={acidHeading({ level: 'display' })}>
        <span className="font-normal text-acid-text-2">Turn your voice into a</span>{' '}
        <span className="font-black">shareable story</span>
      </h1>
    </SplashShell>
  );
}
