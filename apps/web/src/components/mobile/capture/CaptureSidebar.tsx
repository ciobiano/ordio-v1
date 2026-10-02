'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useConvexAuth, useMutation, usePaginatedQuery } from 'convex/react';
import { useUser, useClerk } from '@clerk/nextjs';
import { notifyError } from '@/lib/errors/notify';
import { HugeiconsIcon } from '@hugeicons/react';
import { Search01Icon, SlidersHorizontalIcon } from '@hugeicons/core-free-icons';
import { api } from '@Ordio/convex';
import { captureNavBtn, sheetButton } from '@/lib/variants';
import { formatDuration } from '@/components/saved-audio/formatters';
import { RecordingRow } from './RecordingRow';
import { useSwipeHint } from './useSwipeHint';
import { OrdSheet, OrdSheetActions } from '@/components/ui/OrdSheet';
import { DangerBadge } from '@/components/ui/SheetGlyphs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from '@/components/ui/dropdown-menu';

const PAGE_SIZE = 8;

function formatRecentMeta(durationMs: number, createdAt: number): string {
  const created = new Date(createdAt);
  const now = new Date();
  const isToday = created.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = created.toDateString() === yesterday.toDateString();

  const day = isToday
    ? 'Today'
    : isYesterday
      ? 'Yesterday'
      : created.toLocaleDateString(undefined, { weekday: 'short' });

  return `${formatDuration(durationMs)} · ${day}`;
}

interface CaptureSidebarProps {
  /** Mic and enhancement — they govern the next take, so they live beside the list of takes. */
  onOpenSettings: () => void;
  onClose: () => void;
}

export function CaptureSidebar({ onOpenSettings, onClose }: CaptureSidebarProps) {
  const { isAuthenticated } = useConvexAuth();
  const router = useRouter();
  const { user } = useUser();
  const { signOut, openUserProfile } = useClerk();
  const displayName = user?.firstName ?? user?.username ?? 'Account';
  const email = user?.emailAddresses?.[0]?.emailAddress ?? '';

  const { results: sessions, status } = usePaginatedQuery(
    api.sessions.listMySessionsPaginated,
    isAuthenticated ? {} : 'skip',
    { initialNumItems: PAGE_SIZE }
  );
  const loaded = isAuthenticated && status !== 'LoadingFirstPage';

  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () => (needle ? sessions.filter((s) => s.name.toLowerCase().includes(needle)) : sessions),
    [sessions, needle]
  );

  const handleSelect = (sessionId: string) => {
    router.push(`/create/export/${sessionId}`);
    onClose();
  };

  const deleteSession = useMutation(api.sessions.deleteSession);
  const [pendingDelete, setPendingDelete] = useState<(typeof sessions)[number] | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [swipeOpenId, setSwipeOpenId] = useState<string | null>(null);

  const { hintRowId, onHintPlayed, onUserSwiped } = useSwipeHint(sessions[0]?.id);

  const renameSession = useMutation(api.sessions.renameSession);
  // Id, not string: RecordingRow is presentational and knows ids only as
  // strings, but the mutation is typed against the table. Taking the branded id
  // here keeps the cast out of the component and the call site type-checked.
  const handleRename = useCallback(
    async (sessionId: (typeof sessions)[number]['id'], title: string) => {
      try {
        await renameSession({ sessionId, title });
      } catch (err) {
        // The row has already dropped back to its label by now, and Convex is
        // the source of truth for it — so a failure just means the old name
        // stays put, and the toast is what explains why.
        notifyError(err, { fallback: 'SESSION_RENAME_FAILED' });
      }
    },
    [renameSession]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await deleteSession({ sessionId: pendingDelete.id });
    } catch (err) {
      notifyError(err, { fallback: 'SESSION_DELETE_FAILED' });
    } finally {
      setIsDeleting(false);
      setPendingDelete(null);
      setSwipeOpenId(null);
    }
  }, [deleteSession, pendingDelete]);

  return (
    <div className="flex flex-col h-full">
      {/* Search filters the takes already loaded. It used to be a round
          button that opened nothing. */}
      <div className="px-4 pt-4.5">
        <label className="flex h-11 items-center gap-2.5 rounded-[14px] bg-acid-surface-2 px-3.5 text-acid-text-3 focus-within:ring-1 focus-within:ring-acid-border-strong">
          <HugeiconsIcon icon={Search01Icon} size={15} strokeWidth={2} aria-hidden="true" />
          <span className="sr-only">Search clips</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clips"
            className="min-w-0 flex-1 border-none bg-transparent text-sm text-acid-text-1 outline-none placeholder:text-acid-text-3"
          />
        </label>
      </div>

      <span className="px-5 pt-4.5 pb-1.5 font-acid-mono text-[11px] tracking-widest text-acid-text-3">CLIPS</span>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {loaded && sessions.length === 0 && (
          <p className="m-0 px-3 text-sm leading-normal text-acid-text-3">
            No clips yet. Every take you record or upload lands here.
          </p>
        )}
        {needle && shown.length === 0 && sessions.length > 0 && (
          <p className="m-0 px-3 text-sm leading-normal text-acid-text-3">Nothing matches “{query.trim()}”.</p>
        )}
        {shown.map((session) => (
          <RecordingRow
            key={session.id}
            session={session}
            meta={formatRecentMeta(session.durationMs, session.createdAt)}
            isSwipeOpen={swipeOpenId === session.id}
            onSwipeOpenChange={(open) => setSwipeOpenId(open ? session.id : null)}
            isHinting={hintRowId === session.id}
            onHintPlayed={onHintPlayed}
            onUserSwiped={onUserSwiped}
            onSelect={() => handleSelect(session.id)}
            onRequestDelete={() => setPendingDelete(session)}
            onRename={(title) => handleRename(session.id, title)}
          />
        ))}
      </div>

      <div className="flex h-17 shrink-0 items-center gap-2 border-t border-acid-border-subtle px-4">
        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl border-none bg-transparent py-1.5 pr-2 text-left text-acid-text-1 hover:bg-acid-surface-2"
            aria-label="Account options"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-acid-surface-3 text-xs font-semibold" aria-hidden="true">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <span className="truncate text-sm font-medium">{displayName}</span>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="start" side="top" className="w-56 p-2">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-3 py-2">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-foreground truncate">{displayName}</span>
                  {email && <span className="text-xs text-muted-foreground truncate">{email}</span>}
                </div>
              </DropdownMenuLabel>

              <DropdownMenuSeparator />

              <DropdownMenuItem onClick={() => openUserProfile()} className="cursor-pointer">
                Manage account
              </DropdownMenuItem>

              <DropdownMenuItem onClick={() => signOut()} variant="destructive" className="cursor-pointer">
                Sign out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenSettings();
          }}
          className={captureNavBtn}
          aria-label="Recording settings"
        >
          <HugeiconsIcon icon={SlidersHorizontalIcon} size={16} strokeWidth={2} />
        </button>
      </div>

      <OrdSheet
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setPendingDelete(null);
        }}
        dismissible={!isDeleting}
        role="alertdialog"
        title="Delete this recording?"
        description={pendingDelete ? `"${pendingDelete.name}" will be permanently deleted.` : undefined}
        icon={<DangerBadge kind="bin" />}
        footer={
          <OrdSheetActions>
            <button
              type="button"
              className={sheetButton({ tone: 'secondary' })}
              onClick={() => setPendingDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </button>
            <button
              type="button"
              className={sheetButton({ tone: 'danger' })}
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting…' : 'Delete'}
            </button>
          </OrdSheetActions>
        }
      />
    </div>
  );
}
