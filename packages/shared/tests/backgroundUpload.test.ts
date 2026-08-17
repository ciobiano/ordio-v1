import { describe, it, expect } from 'vitest';
import {
  MAX_BACKGROUNDS_PER_USER,
  MAX_BACKGROUND_BYTES,
  MAX_BACKGROUND_DURATION_SEC,
  BACKGROUND_REJECTION_MESSAGES,
  hasBadDuration,
  validateBackgroundUpload,
  type BackgroundUploadCandidate,
} from '../src/backgroundUpload';

/** A candidate that passes every rule, so each test can violate exactly one. */
const validVideo = (over: Partial<BackgroundUploadCandidate> = {}): BackgroundUploadCandidate => ({
  mediaType: 'video',
  sizeBytes: 1_000_000,
  durationSec: 8,
  existingCount: 0,
  ...over,
});

const validImage = (over: Partial<BackgroundUploadCandidate> = {}): BackgroundUploadCandidate => ({
  mediaType: 'image',
  sizeBytes: 1_000_000,
  existingCount: 0,
  ...over,
});

describe('validateBackgroundUpload — acceptance', () => {
  it('accepts a well-formed video', () => {
    expect(validateBackgroundUpload(validVideo())).toEqual({ ok: true });
  });

  it('accepts a well-formed image', () => {
    expect(validateBackgroundUpload(validImage())).toEqual({ ok: true });
  });

  it('accepts a file sitting exactly on the size ceiling', () => {
    expect(validateBackgroundUpload(validImage({ sizeBytes: MAX_BACKGROUND_BYTES })).ok).toBe(true);
  });

  it('accepts a video sitting exactly on the duration ceiling', () => {
    expect(
      validateBackgroundUpload(validVideo({ durationSec: MAX_BACKGROUND_DURATION_SEC })).ok
    ).toBe(true);
  });

  it('accepts the upload that fills the last free slot', () => {
    expect(
      validateBackgroundUpload(validImage({ existingCount: MAX_BACKGROUNDS_PER_USER - 1 })).ok
    ).toBe(true);
  });
});

describe('validateBackgroundUpload — rejection', () => {
  // Each case violates exactly one rule, so the verdict is unambiguous no
  // matter which order the checks run in.

  it('rejects a file past the size ceiling', () => {
    const verdict = validateBackgroundUpload(validImage({ sizeBytes: MAX_BACKGROUND_BYTES + 1 }));
    expect(verdict).toEqual({
      ok: false,
      reason: 'too_large',
      message: BACKGROUND_REJECTION_MESSAGES.too_large,
    });
  });

  it('rejects a video longer than the duration ceiling', () => {
    const verdict = validateBackgroundUpload(
      validVideo({ durationSec: MAX_BACKGROUND_DURATION_SEC + 0.5 })
    );
    expect(verdict).toMatchObject({ ok: false, reason: 'bad_duration' });
  });

  it('rejects a video with no duration at all', () => {
    // The client reads duration off the transcoded blob; if that read failed we
    // have no idea how long the clip is, and an unbounded loop is exactly what
    // the ceiling exists to prevent.
    expect(validateBackgroundUpload(validVideo({ durationSec: undefined }))).toMatchObject({
      ok: false,
      reason: 'bad_duration',
    });
  });

  it('rejects a zero-length video', () => {
    expect(validateBackgroundUpload(validVideo({ durationSec: 0 }))).toMatchObject({
      ok: false,
      reason: 'bad_duration',
    });
  });

  it('rejects a user already at the library cap', () => {
    const verdict = validateBackgroundUpload(
      validImage({ existingCount: MAX_BACKGROUNDS_PER_USER })
    );
    expect(verdict).toMatchObject({ ok: false, reason: 'library_full' });
  });

  it('rejects a user somehow over the cap', () => {
    // Two uploads racing through the cap check can both pass it, so the stored
    // count can legitimately exceed the maximum. `>=`, never `===`.
    expect(
      validateBackgroundUpload(validImage({ existingCount: MAX_BACKGROUNDS_PER_USER + 3 }))
    ).toMatchObject({ ok: false, reason: 'library_full' });
  });

  it('carries the message the caller shows the user', () => {
    const verdict = validateBackgroundUpload(validImage({ sizeBytes: MAX_BACKGROUND_BYTES + 1 }));
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.message).toMatch(/maximum stored size/);
  });
});

describe('hasBadDuration', () => {
  it('never judges an image on duration', () => {
    // Images carry no duration; if this ever returned true, every image upload
    // would be rejected and deleted.
    expect(hasBadDuration(validImage())).toBe(false);
    expect(hasBadDuration(validImage({ durationSec: undefined }))).toBe(false);
  });

  it('treats NaN as bad rather than letting the comparison swallow it', () => {
    // NaN > MAX and NaN <= 0 are both false, so a naive range check lets NaN
    // through as valid.
    expect(hasBadDuration(validVideo({ durationSec: Number.NaN }))).toBe(true);
  });

  it('accepts a duration inside the range', () => {
    expect(hasBadDuration(validVideo({ durationSec: 5 }))).toBe(false);
  });
});

describe('the rejection contract the Convex caller depends on', () => {
  // `uploadBackground` deletes the already-stored blob on exactly the `!ok`
  // branch. These assertions guard the shape that branch keys off — if a
  // rejection ever came back without `ok: false`, the mutation would fall
  // through to the insert and store a row it meant to refuse.
  it('always reports a machine-readable reason alongside the prose', () => {
    const rejections = [
      validateBackgroundUpload(validImage({ sizeBytes: MAX_BACKGROUND_BYTES + 1 })),
      validateBackgroundUpload(validVideo({ durationSec: 99 })),
      validateBackgroundUpload(validImage({ existingCount: MAX_BACKGROUNDS_PER_USER })),
    ];
    for (const verdict of rejections) {
      expect(verdict.ok).toBe(false);
      if (!verdict.ok) {
        expect(BACKGROUND_REJECTION_MESSAGES[verdict.reason]).toBe(verdict.message);
      }
    }
  });

  it('never returns a reason on the accepting branch', () => {
    expect(validateBackgroundUpload(validVideo())).not.toHaveProperty('reason');
  });
});
