'use client';

/**
 * The desk's idle left column: where you are, and what you made.
 *
 * A first visit is told what Ordio does; a return visit is greeted and handed
 * its three newest takes. Neither renders until the session list has
 * answered — guessing "first time" and correcting it a beat later would greet
 * every returning visitor as a stranger first.
 */

import { useUser } from '@clerk/nextjs';
import { useRecentSessions } from '@/hooks/session/useRecentSessions';
import { formatDuration } from '@/components/saved-audio/formatters';
import { greeting } from '@/lib/capture/greeting';
import { deskRecentChip } from '@/lib/variants';

const RECENT_COUNT = 3;

interface DeskIdleIntroProps {
  onSelectClip: (sessionId: string, name: string, durationMs: number) => void;
  onAllClips: () => void;
}

export function DeskIdleIntro({ onSelectClip, onAllClips }: DeskIdleIntroProps) {
  const { user } = useUser();
  const recent = useRecentSessions(RECENT_COUNT);

  if (!recent.known) return <div className="flex-1" aria-busy="true" />;

  const returning = recent.returning;

  return (
    <>
      <div className="flex flex-col gap-3.5 pt-18">
        <h1 className="m-0 text-[46px] leading-[1.12] font-light tracking-tight text-acid-text-1">
          {returning ? greeting(user?.firstName) : 'Say it out loud.'}
          <br />
          <span className="text-acid-text-3">{returning ? 'What is next?' : 'We will caption it.'}</span>
        </h1>
        <p className="m-0 text-base leading-relaxed text-acid-text-3">
          {returning
            ? 'Pick up a recent clip, or start a new take on the dial.'
            : 'Talk for as long as you like. Every word comes back timed and styled, ready to post.'}
        </p>
      </div>

      <div className="flex-1" />

      {returning && (
        <nav aria-label="Recent clips" className="flex flex-col items-start gap-2.5">
          <span className="flex w-full items-center justify-between">
            <span className="font-acid-mono text-[11px] tracking-widest text-acid-text-3">RECENT</span>
            <button
              type="button"
              onClick={onAllClips}
              className="h-8 cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-acid-text-1 hover:text-acid-text-2"
            >
              All clips{recent.complete ? ` · ${recent.sessions.length}` : ''}
            </button>
          </span>
          {recent.sessions.slice(0, RECENT_COUNT).map((session) => (
            <button
              key={session.id}
              type="button"
              onClick={() => onSelectClip(session.id, session.name, session.durationMs)}
              className={deskRecentChip}
            >
              <span className="truncate">{session.name}</span>
              <span className="flex-none font-normal text-acid-text-3">· {formatDuration(session.durationMs)}</span>
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
