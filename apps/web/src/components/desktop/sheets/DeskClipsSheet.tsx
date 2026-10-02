'use client';

/**
 * Every saved take, from the idle desk's "All clips".
 *
 * The idle column only ever shows three. The full list used to live in the
 * editor's left panel, which no longer exists until a clip is open — so this
 * is the way to any take older than the newest three.
 */

import { useMemo, useState } from 'react';
import { useConvexAuth, usePaginatedQuery } from 'convex/react';
import { api } from '@Ordio/convex';
import { formatDuration } from '@/components/saved-audio/formatters';
import { listRow } from '@/lib/variants';
import { ClipGlyph } from '../DeskIcons';
import { DeskSheet, DeskSheetHeader } from './DeskSheet';

const PAGE_SIZE = 30;

interface DeskClipsSheetProps {
  onClose: () => void;
  onSelectClip: (sessionId: string, name: string, durationMs: number) => void;
}

export function DeskClipsSheet({ onClose, onSelectClip }: DeskClipsSheetProps) {
  const { isAuthenticated } = useConvexAuth();
  const { results: sessions, status, loadMore } = usePaginatedQuery(
    api.sessions.listMySessionsPaginated,
    isAuthenticated ? {} : 'skip',
    { initialNumItems: PAGE_SIZE }
  );

  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () => (needle ? sessions.filter((s) => s.name.toLowerCase().includes(needle)) : sessions),
    [sessions, needle]
  );

  return (
    <DeskSheet title="All clips" onClose={onClose} width="wide">
      <DeskSheetHeader title="All clips" onClose={onClose} />

      <label className="flex h-11 flex-none items-center rounded-[14px] bg-acid-surface-2 px-3.5 focus-within:ring-1 focus-within:ring-acid-border-strong">
        <span className="sr-only">Search clips</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search clips"
          className="min-w-0 flex-1 border-none bg-transparent text-sm text-acid-text-1 outline-none placeholder:text-acid-text-3"
        />
      </label>

      <div data-scroll className="-mx-2 flex min-h-0 flex-col overflow-y-auto">
        {status === 'LoadingFirstPage' ? (
          <span className="ord-mono px-3 py-2">Loading…</span>
        ) : shown.length === 0 ? (
          <span className="px-3 py-2 text-sm text-acid-text-3">
            {needle ? `Nothing matches “${query.trim()}”.` : 'No clips yet. Every take you record or upload lands here.'}
          </span>
        ) : (
          shown.map((session) => (
            <button
              key={session.id}
              type="button"
              onClick={() => onSelectClip(session.id, session.name, session.durationMs)}
              className={listRow({ selected: false }) + ' items-center'}
            >
              <span className="flex size-[30px] flex-none items-center justify-center rounded-xl bg-[var(--ord-paper)]/8 text-[var(--text-body)]">
                <ClipGlyph size={15} />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-acid-text-1">{session.name}</span>
              <span className="ord-mono flex-none">{formatDuration(session.durationMs)}</span>
            </button>
          ))
        )}
        {status === 'CanLoadMore' && !needle && (
          <button
            type="button"
            onClick={() => loadMore(PAGE_SIZE)}
            className="mx-3 mt-2 h-10 cursor-pointer rounded-full border border-acid-border-subtle bg-transparent text-sm text-acid-text-2 hover:text-acid-text-1"
          >
            Show more
          </button>
        )}
      </div>
    </DeskSheet>
  );
}
