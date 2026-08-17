/**
 * The admission rules for a custom background, with no I/O.
 *
 * These decide whether an uploaded blob earns a `backgroundAssets` row. They
 * live here rather than beside the Convex mutation for the same reason the
 * credit ledger does — `packages/convex` has no test runner — but there is a
 * sharper reason too.
 *
 * The blob reaches Convex storage *before* this runs: the client POSTs to a
 * signed upload URL, then calls `uploadBackground` with the resulting
 * `storageId`. So a rejection is not merely "say no" — it is "say no and take
 * the blob back out of storage", and a rejection path that forgets the second
 * half leaks a file nothing can ever name again, because the only pointer to a
 * `storageId` is the row we just declined to write.
 *
 * Keeping the verdict pure is what makes that safe to review: the caller has
 * exactly one branch to get right, and it is visible in a single screen of
 * code.
 */

/**
 * Storage cost control: cap per-user custom backgrounds. Revisit after the
 * user test if real usage wants more.
 */
export const MAX_BACKGROUNDS_PER_USER = 10;

/**
 * Server-side ceiling mirrors the client transcode budget (≤2.5MB testing
 * spec) with headroom — reject anything that skipped the client transcode.
 */
export const MAX_BACKGROUND_BYTES = 4 * 1024 * 1024;

/** ≤10s spec + container rounding. */
export const MAX_BACKGROUND_DURATION_SEC = 11;

export type BackgroundMediaType = 'video' | 'image';

/**
 * Why a background was turned away. The caller maps these to cleanup and to
 * user-facing copy; the code is what lets a test assert *which* rule fired
 * without matching on prose.
 */
export type BackgroundRejectionReason = 'too_large' | 'bad_duration' | 'library_full';

export const BACKGROUND_REJECTION_MESSAGES: Record<BackgroundRejectionReason, string> = {
  too_large: 'Background exceeds the maximum stored size',
  bad_duration: 'Background must be between 0 and 10 seconds',
  library_full: `You can store up to ${MAX_BACKGROUNDS_PER_USER} backgrounds — delete one first`,
};

export interface BackgroundUploadCandidate {
  mediaType: BackgroundMediaType;
  sizeBytes: number;
  /** Required for video, absent for image. */
  durationSec?: number;
  /** How many backgrounds this user already owns. */
  existingCount: number;
}

export type BackgroundUploadVerdict =
  | { ok: true }
  | { ok: false; reason: BackgroundRejectionReason; message: string };

const accept = (): BackgroundUploadVerdict => ({ ok: true });

const reject = (reason: BackgroundRejectionReason): BackgroundUploadVerdict => ({
  ok: false,
  reason,
  message: BACKGROUND_REJECTION_MESSAGES[reason],
});

/**
 * True when a video's duration is missing, non-positive, or past the ceiling.
 * Images carry no duration and are never judged on it.
 */
export function hasBadDuration(candidate: BackgroundUploadCandidate): boolean {
  if (candidate.mediaType !== 'video') return false;
  const { durationSec } = candidate;
  return (
    durationSec === undefined ||
    Number.isNaN(durationSec) ||
    durationSec <= 0 ||
    durationSec > MAX_BACKGROUND_DURATION_SEC
  );
}

/**
 * Decide whether a freshly stored blob may become a background.
 *
 * Returns a verdict rather than throwing: the Convex caller must be able to
 * delete the orphaned blob *and commit* that deletion, which a thrown error
 * would roll back along with everything else in the mutation.
 */
export function validateBackgroundUpload(
  candidate: BackgroundUploadCandidate
): BackgroundUploadVerdict {
  // File first, account second. A user who is both at the cap and holding an
  // oversized clip hears about the clip, because that is the problem the file
  // picker in front of them can actually fix; deleting a background to make
  // room for a file that would be refused anyway is wasted work.
  if (candidate.sizeBytes > MAX_BACKGROUND_BYTES) return reject('too_large');
  if (hasBadDuration(candidate)) return reject('bad_duration');
  if (candidate.existingCount >= MAX_BACKGROUNDS_PER_USER) return reject('library_full');
  return accept();
}
