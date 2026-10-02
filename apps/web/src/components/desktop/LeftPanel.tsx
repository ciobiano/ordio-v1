'use client';

/**
 * The editor's left column: the open clip's transcript.
 *
 * It used to morph between two states — media (record, upload, saved clips)
 * with no clip open, transcript with one. The Dial screen took over the
 * no-clip state, so the editor and this column only exist once there is a
 * clip, and the column is only ever the transcript. The back arrow returns to
 * the Dial screen, where record, upload and the clips list now live.
 */

import { CollapseButton, CollapsedStrip } from './PanelCollapse';
import type { DeskLine } from '@/lib/desktop/deskState';
import { TranscriptPane } from './TranscriptPane';

interface LeftPanelProps {
  clipName: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onClearClip: () => void;
  lines: DeskLine[];
  selRow: number;
  cursor: number | null;
  accents: number[];
  t: number;
  findOpen: boolean;
  findText: string;
  replaceWith: string;
  copied: boolean;
  onSelectRow: (row: number) => void;
  onSetCursor: (index: number | null) => void;
  onToggleAccent: (flatIndex: number) => void;
  onToggleFind: () => void;
  onFindText: (value: string) => void;
  onReplaceWith: (value: string) => void;
  onReplaceAll: () => void;
  onAutoHighlight: () => void;
  onSplit: () => void;
  onMerge: (direction: 'up' | 'down') => void;
  onDelete: () => void;
  onCopy: () => void;
  editing: number | null;
  onBeginEdit: (index: number | null) => void;
  onCommitEdit: (index: number, text: string) => void;
}

export function LeftPanel({
  clipName,
  collapsed,
  onToggleCollapse,
  ...rest
}: LeftPanelProps) {
  const title = 'Transcript';

  if (collapsed) {
    return (
      <aside className="ord-transcript is-collapsed" aria-label={title}>
        <CollapsedStrip side="left" label={title} onExpand={onToggleCollapse} />
      </aside>
    );
  }

  return (
    <aside className="ord-transcript" aria-label={title}>
      <div className="flex flex-none items-center justify-end px-2 pt-2">
        <CollapseButton side="left" label="Hide panel" onClick={onToggleCollapse} />
      </div>

      {clipName && (
        <div className="flex flex-none items-center gap-2 border-b border-[var(--border-hairline)] px-4 py-2">
          <button
            type="button"
            onClick={rest.onClearClip}
            title="Back to your clips"
            aria-label="Back to your clips"
            className="flex size-6 flex-none cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors duration-[var(--dur-tap)] hover:bg-[var(--ord-paper)]/8 hover:text-[var(--ord-paper)]"
          >
            ←
          </button>
          <span className="min-w-0 flex-1 truncate ord-type-subtitle font-bold text-[var(--ord-paper)]">
            {clipName}
          </span>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col">
        <TranscriptPane
          lines={rest.lines}
          selRow={rest.selRow}
          cursor={rest.cursor}
          accents={rest.accents}
          t={rest.t}
          findOpen={rest.findOpen}
          findText={rest.findText}
          replaceWith={rest.replaceWith}
          copied={rest.copied}
          onSelectRow={rest.onSelectRow}
          onSetCursor={rest.onSetCursor}
          onToggleAccent={rest.onToggleAccent}
          onToggleFind={rest.onToggleFind}
          onFindText={rest.onFindText}
          onReplaceWith={rest.onReplaceWith}
          onReplaceAll={rest.onReplaceAll}
          onAutoHighlight={rest.onAutoHighlight}
          onSplit={rest.onSplit}
          onMerge={rest.onMerge}
          onDelete={rest.onDelete}
          onCopy={rest.onCopy}
          editing={rest.editing}
          onBeginEdit={rest.onBeginEdit}
          onCommitEdit={rest.onCommitEdit}
        />
      </div>
    </aside>
  );
}
