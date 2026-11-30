'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useConvex } from 'convex/react';
import { api } from '@Ordio/convex';
import type { GenericId } from 'convex/values';
import type { ConvexReactClient } from 'convex/react';
import type { Background } from '@Ordio/shared/schemas';
import { useUIStore, useProcessingStore } from '@/stores';
import { OrdioError, isAbortError } from '@/lib/errors/OrdioError';
import { exportCodeFor } from '@/lib/errors/classify';
import { encodeVideo, hasWebCodecsSupport, supportsVideoBackgrounds } from '@Ordio/engine/video';
import { encodeVideoFFmpeg } from '@Ordio/engine/video';
import { getCuratedBackground } from '@Ordio/engine/backgrounds/backgroundLibrary';
import { loadCustomBackgroundImage, loadPresetBackgroundImage } from '@Ordio/engine/loaders/backgroundLoader';

/**
 * Fetch the selected video background as a Blob for export compositing.
 * Any failure returns undefined — export falls back to the solid color,
 * never a broken export. (Only browsers that pass supportsVideoBackgrounds
 * composite video; the picker disables the option everywhere else.)
 */
async function resolveBackgroundBlob(
  background: Background | undefined,
  convex: ConvexReactClient,
  signal: AbortSignal
): Promise<Blob | undefined> {
  if (background?.type !== 'video' || !supportsVideoBackgrounds()) return undefined;
  try {
    const url =
      background.source === 'curated'
        ? (getCuratedBackground(background.assetId)?.videoPath ?? null)
        : await convex.query(api.backgrounds.getBackgroundUrl, {
            assetId: background.assetId as GenericId<'backgroundAssets'>,
          });
    if (!url) return undefined;
    const res = await fetch(url, { signal });
    if (!res.ok) return undefined;
    return await res.blob();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return undefined;
  }
}

/**
 * Load the selected image background for export compositing — a bundled
 * canvas preset (static path) or a user's custom upload (signed Convex
 * URL). Any failure returns undefined — export falls back to the solid
 * color, never a broken export, same contract as resolveBackgroundBlob.
 */
async function resolveBackgroundImage(
  background: Background | undefined,
  convex: ConvexReactClient
): Promise<HTMLImageElement | undefined> {
  if (background?.type !== 'image') return undefined;
  try {
    if (background.source === 'preset') {
      return await loadPresetBackgroundImage(background.assetId);
    }
    const url = await convex.query(api.backgrounds.getBackgroundUrl, {
      assetId: background.assetId as GenericId<'backgroundAssets'>,
    });
    if (!url) return undefined;
    return await loadCustomBackgroundImage(background.assetId, url);
  } catch {
    return undefined;
  }
}

interface UseVideoExporterReturn {
  isExporting: boolean;
  exportProgress: number;
  exportedUrl: string | null;
  exportMimeType: string | null;
  /** Why the last export stopped, by name. Null while one runs or after success. */
  error: OrdioError | null;
  startExport: (canvas: HTMLCanvasElement, audioBuffer: AudioBuffer, showWatermark?: boolean) => Promise<void>;
  cancelExport: () => void;
}

function fileExtension(mimeType: string): string {
  return mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';
}

export function useVideoExporter(): UseVideoExporterReturn {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportMimeType, setExportMimeType] = useState<string | null>(null);
  const [error, setError] = useState<OrdioError | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const prevUrlRef = useRef<string | null>(null);
  const convex = useConvex();

  const startExport = useCallback(
    async (canvas: HTMLCanvasElement, audioBuffer: AudioBuffer, showWatermark = false) => {
      try {
        setError(null);
        setExportProgress(0);

        if (prevUrlRef.current) {
          URL.revokeObjectURL(prevUrlRef.current);
          prevUrlRef.current = null;
        }

        setIsExporting(true);

        const abortController = new AbortController();
        abortRef.current = abortController;

        // Read current style/variant state from store
        const { transcript, captionGroups } = useProcessingStore.getState();
        const { style, waveformStyle, canvasLayout, graphicStyle, captionTransform } = useUIStore.getState();

        const [backgroundVideo, backgroundImage] = await Promise.all([
          resolveBackgroundBlob(style.background, convex, abortController.signal),
          resolveBackgroundImage(style.background, convex),
        ]);

        const encode = hasWebCodecsSupport() ? encodeVideo : encodeVideoFFmpeg;
        const result = await encode({
          canvas,
          audioBuffer,
          transcript,
          captionGroups,
          style,
          waveformStyle,
          canvasLayout,
          showWatermark,
          graphicStyle,
          captionTransform,
          backgroundVideo,
          backgroundImage,
          onProgress: (progress) => setExportProgress(progress * 100),
          signal: abortController.signal,
        });

        const url = URL.createObjectURL(result.blob);
        prevUrlRef.current = url;
        setExportedUrl(url);
        setExportMimeType(result.mimeType);
        setExportProgress(100);
      } catch (err) {
        if (isAbortError(err)) {
          // Cancelled by user — not an error
          return;
        }
        const failure = new OrdioError(exportCodeFor(err), {
          message: err instanceof Error ? err.message : undefined,
          cause: err,
        });
        console.error(`[useVideoExporter] ${failure.code}`, err);
        setError(failure);
      } finally {
        setIsExporting(false);
        abortRef.current = null;
      }
    },
    [convex]
  );

  const cancelExport = useCallback(() => {
    abortRef.current?.abort();
    setIsExporting(false);
    setExportProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  return {
    isExporting,
    exportProgress,
    exportedUrl,
    exportMimeType,
    error,
    startExport,
    cancelExport,
  };
}

export { fileExtension };
