import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  encodeVideo,
  hasWebCodecsSupport,
  supportsVideoBackgrounds,
  type EncodeVideoOptions,
} from '@Ordio/engine/video/videoEncoder';

const mb = vi.hoisted(() => ({
  canEncodeAudio: vi.fn(),
  videoAdd: vi.fn(),
  audioAdd: vi.fn(),
  registerAacEncoder: vi.fn(),
}));

vi.mock('mediabunny', () => ({
  canEncodeAudio: mb.canEncodeAudio,
  Mp4OutputFormat: class {},
  BufferTarget: class {
    buffer = new ArrayBuffer(4);
  },
  Output: class {
    addVideoTrack = vi.fn();
    addAudioTrack = vi.fn();
    start = vi.fn().mockResolvedValue(undefined);
    finalize = vi.fn().mockResolvedValue(undefined);
  },
  CanvasSource: class {
    add = mb.videoAdd;
    close = vi.fn();
  },
  AudioBufferSource: class {
    add = mb.audioAdd;
    close = vi.fn();
  },
}));

vi.mock('@mediabunny/aac-encoder', () => ({
  registerAacEncoder: mb.registerAacEncoder,
}));

vi.mock('@Ordio/engine/loaders', () => ({
  loadFont: vi.fn().mockResolvedValue(undefined),
  loadGraphic: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@Ordio/engine/video/frameRenderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@Ordio/engine/video/frameRenderer')>()),
  renderFrame: vi.fn(),
}));

const SAMPLE_RATE = 48_000;
const DURATION = 0.1; // 3 frames at 30fps

function options(): EncodeVideoOptions {
  const audioBuffer = {
    duration: DURATION,
    length: SAMPLE_RATE * DURATION,
    sampleRate: SAMPLE_RATE,
    numberOfChannels: 1,
    getChannelData: () => new Float32Array(SAMPLE_RATE * DURATION),
  };
  return {
    canvas: { width: 0, height: 0, getContext: () => ({}) },
    audioBuffer,
    transcript: [],
    style: { fontFamily: 'Inter', width: 1080, height: 1920 },
    waveformStyle: 'bars',
  } as unknown as EncodeVideoOptions;
}

describe('lib: videoEncoder', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('hasWebCodecsSupport', () => {
    it('should return boolean', () => {
      const result = hasWebCodecsSupport();
      expect(typeof result).toBe('boolean');
    });

    it('should be consistent across calls', () => {
      const result1 = hasWebCodecsSupport();
      const result2 = hasWebCodecsSupport();
      expect(result1).toBe(result2);
    });

    it('needs only a VideoEncoder — Safari before 26 has no AudioEncoder', () => {
      vi.stubGlobal('VideoEncoder', class {});
      vi.stubGlobal('AudioEncoder', undefined);
      expect(hasWebCodecsSupport()).toBe(true);
    });

    it('is false without a VideoEncoder, which sends Export to ffmpeg.wasm', () => {
      vi.stubGlobal('VideoEncoder', undefined);
      vi.stubGlobal('AudioEncoder', class {});
      expect(hasWebCodecsSupport()).toBe(false);
    });
  });

  describe('supportsVideoBackgrounds', () => {
    it('allows video Backgrounds where both encoders exist', () => {
      vi.stubGlobal('VideoEncoder', class {});
      vi.stubGlobal('AudioEncoder', class {});
      expect(supportsVideoBackgrounds()).toBe(true);
    });

    it('keeps them off on Safari before 26 until tested there', () => {
      vi.stubGlobal('VideoEncoder', class {});
      vi.stubGlobal('AudioEncoder', undefined);
      expect(supportsVideoBackgrounds()).toBe(false);
    });
  });

  describe('encodeVideo audio', () => {
    beforeEach(() => {
      vi.clearAllMocks();
      mb.videoAdd.mockResolvedValue(undefined);
      mb.audioAdd.mockResolvedValue(undefined);
    });

    it('leaves native AAC alone', async () => {
      mb.canEncodeAudio.mockResolvedValue(true);

      const result = await encodeVideo(options());

      expect(mb.registerAacEncoder).not.toHaveBeenCalled();
      expect(result.mimeType).toBe('video/mp4');
    });

    it('registers the WASM AAC encoder when the browser has no native AAC', async () => {
      mb.canEncodeAudio.mockResolvedValue(false);

      const result = await encodeVideo(options());

      expect(mb.registerAacEncoder).toHaveBeenCalledOnce();
      expect(result.mimeType).toBe('video/mp4');
    });

    it('registers before any audio reaches the encoder', async () => {
      mb.canEncodeAudio.mockResolvedValue(false);

      await encodeVideo(options());

      const [registered] = mb.registerAacEncoder.mock.invocationCallOrder;
      const [firstAudio] = mb.audioAdd.mock.invocationCallOrder;
      expect(registered).toBeLessThan(firstAudio);
    });

    it("asks about the Recording's own channel count and sample rate", async () => {
      mb.canEncodeAudio.mockResolvedValue(true);

      await encodeVideo(options());

      expect(mb.canEncodeAudio).toHaveBeenCalledWith('aac', {
        numberOfChannels: 1,
        sampleRate: SAMPLE_RATE,
        bitrate: 128_000,
      });
    });
  });
});
