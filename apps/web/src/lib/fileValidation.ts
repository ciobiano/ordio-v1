/**
 * File upload validation for the Create page.
 * Pure functions — no React, no side effects.
 */
import type { ErrorCode } from '@/lib/errors/catalog';

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

const ACCEPTED_MIME_TYPES = new Set([
  'audio/flac',
  'audio/m4a',
  'audio/mp3',
  'audio/mpeg',
  'audio/mpga',
  'audio/oga',
  'audio/ogg',
  'audio/wav',
  'audio/mp4',
  'audio/aac',
  'audio/webm',
  'audio/x-flac',
  'audio/x-m4a',
  'audio/x-wav',
  // m4b — an MPEG-4 audiobook. Same container as m4a, different extension, and
  // no registered type: platforms report it as audio/mp4, audio/x-m4b, or
  // nothing at all, so the extension below is what usually carries it.
  'audio/m4b',
  'audio/x-m4b',
  'video/mp4',
  'video/mpeg',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
]);

const ACCEPTED_EXTENSIONS = new Set([
  'flac',
  'm4a',
  'm4b',
  'mp3',
  'mp4',
  'mpeg',
  'mpga',
  'oga',
  'ogg',
  'wav',
  'webm',
  'aac',
  'mov',
  'mkv',
]);

function getExtension(filename: string): string | undefined {
  return filename.split('.').pop()?.toLowerCase();
}

function isAcceptedFileType(file: File): boolean {
  if (ACCEPTED_MIME_TYPES.has(file.type)) return true;
  // Fallback: check extension when MIME is empty or generic (e.g. application/octet-stream)
  const ext = getExtension(file.name);
  return ext ? ACCEPTED_EXTENSIONS.has(ext) : false;
}

export type FileValidationError = 'empty' | 'too_large' | 'unsupported_format' | 'episode_too_large';

export function validateFile(file: File): FileValidationError | null {
  if (file.size === 0) return 'empty';
  if (file.size > MAX_FILE_SIZE_BYTES) return 'too_large';
  if (!isAcceptedFileType(file)) return 'unsupported_format';
  return null;
}

export const MAX_EPISODE_FILE_BYTES = 250 * 1024 * 1024; // episodes route, per design

export function validateEpisodeFile(file: File): FileValidationError | null {
  if (file.size === 0) return 'empty';
  if (file.size > MAX_EPISODE_FILE_BYTES) return 'episode_too_large';
  if (!isAcceptedFileType(file)) return 'unsupported_format';
  return null;
}

/** The catalog entry each validation failure is reported as. */
export const FILE_ERROR_CODES: Record<FileValidationError, ErrorCode> = {
  empty: 'FILE_EMPTY',
  too_large: 'FILE_TOO_LARGE',
  unsupported_format: 'FILE_UNSUPPORTED_FORMAT',
  episode_too_large: 'EPISODE_FILE_TOO_LARGE',
};

/**
 * The <input type="file" accept="..."> string, derived from the same sets
 * validateFile() checks.
 *
 * **This is the only accept list. Never hand-write another one.** A duplicate
 * is what greys out files the app would happily take: `audio/*` is not reliably
 * expanded by every browser/OS file dialog, so each format needs its extension
 * spelled out, and a copy of the list always drifts from this one.
 *
 * It has now caused the same bug twice. First for m4a, which was patched into
 * the copy rather than fixed at the source; then for mp3, which the copy never
 * gained — so the picker greyed out mp3 files that validateFile() accepted.
 * Both copies are gone: the old mobile `UploadActionSheet` (which overwrote
 * `input.accept` at click time, so the JSX value never survived the tap) was
 * removed in favour of the native picker, and `StudioDesk` imports this.
 */
export const FILE_ACCEPT_ATTRIBUTE = [
  ...Array.from(ACCEPTED_MIME_TYPES),
  ...Array.from(ACCEPTED_EXTENSIONS, (ext) => `.${ext}`),
].join(',');
