import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CaptureScreen, idleSheetOffsetPx } from '@/components/mobile/capture/CaptureScreen';

vi.mock('next/dynamic', () => ({
  default: () => () => null,
}));

vi.mock('@/hooks/useHaptics', () => ({
  useHaptics: () => ({ trigger: vi.fn() }),
}));

vi.mock('convex/react', () => ({
  useConvexAuth: () => ({ isAuthenticated: false }),
  usePaginatedQuery: () => ({ results: [] }),
  useMutation: () => vi.fn(),
}));

vi.mock('@Ordio/convex', () => ({
  api: {
    sessions: {
      listMySessionsPaginated: 'sessions:listMySessionsPaginated',
      deleteSession: 'sessions:deleteSession',
    },
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: null }),
  useClerk: () => ({ signOut: vi.fn(), openUserProfile: vi.fn() }),
}));

const baseProps = {
  currentState: 'idle' as const,
  audioLevel: 0,
  isSpeaking: false,
  isStarting: false,
  micDenied: false,
  canRecord: true,
  processingProgress: 0,
  fileInputRef: { current: null },
  onFileUpload: vi.fn(),
  isPaused: false,
  committedCaptionLines: [],
  interimCaptionText: '',
  onStartRecording: vi.fn(),
  onPauseRecording: vi.fn(),
  onResumeRecording: vi.fn(),
  onStopRecording: vi.fn(),
  onRestart: vi.fn(),
  onProceed: vi.fn(),
  onCancel: vi.fn(),
  onLocked: vi.fn(),
};

describe('CaptureScreen sidebar swipe zones', () => {
  it('renders the left-edge swipe hitbox when the sidebar is closed', () => {
    render(<CaptureScreen {...baseProps} />);
    expect(screen.getByLabelText('Open recordings by swiping')).toBeInTheDocument();
    expect(screen.queryByLabelText('Close recordings')).not.toBeInTheDocument();
  });
});

describe('CaptureScreen idle dial', () => {
  it('starts a take when the dial is pressed', () => {
    const onStartRecording = vi.fn();
    render(<CaptureScreen {...baseProps} onStartRecording={onStartRecording} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Start recording' }));
    expect(onStartRecording).toHaveBeenCalledTimes(1);
  });

  it('starts a take from the keyboard, which only ever sends click', () => {
    const onStartRecording = vi.fn();
    render(<CaptureScreen {...baseProps} onStartRecording={onStartRecording} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }), { detail: 0 });
    expect(onStartRecording).toHaveBeenCalledTimes(1);
  });

  /* One sheet, the browser's. Ours used to open first and then hand off to
     iOS Safari's own chooser, which asked the same question again. */
  it('opens the native file picker straight from Upload a file', () => {
    const fileInputRef = { current: null as HTMLInputElement | null };
    const { container } = render(<CaptureScreen {...baseProps} fileInputRef={fileInputRef} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const click = vi.spyOn(input, 'click').mockImplementation(() => {});

    fireEvent.click(screen.getByRole('button', { name: 'Upload a file' }));
    expect(click).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Add a recording')).toBeNull();
  });

  /* A refused microphone used to leave a button that did nothing, silently. */
  it('says why it cannot record when the microphone was refused', () => {
    const onStartRecording = vi.fn();
    render(<CaptureScreen {...baseProps} micDenied onStartRecording={onStartRecording} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/cannot reach your microphone/i);
    expect(screen.getByRole('button', { name: 'Start recording' })).toBeDisabled();
  });

  it('shows the reason a start failed', () => {
    render(<CaptureScreen {...baseProps} startError="Your microphone is in use by another app." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Your microphone is in use by another app.');
  });

  it('swaps the dial for the record dock once a take is running', () => {
    render(<CaptureScreen {...baseProps} currentState="recording" />);
    expect(screen.queryByRole('button', { name: 'Start recording' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Stop and review recording' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause recording' })).toBeInTheDocument();
  });
});

describe('idleSheetOffsetPx', () => {
  it('rests the sheet at 30% of the screen, less the overlap, below the header', () => {
    // 664 * 0.3 = 199.2 -> 199; 199 - 26 - 64 = 109
    expect(idleSheetOffsetPx(664)).toBe(109);
  });

  it('never pushes the sheet above the header on a tiny screen', () => {
    expect(idleSheetOffsetPx(200)).toBe(0);
  });
});
