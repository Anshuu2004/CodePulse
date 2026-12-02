import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TimeTravelScrubber } from './time-travel-scrubber';

describe('TimeTravelScrubber', () => {
  it('syncs external currentTimestampMs changes without stale state and supports seeking', () => {
    const onSeek = vi.fn();
    const { rerender } = render(
      <TimeTravelScrubber durationMs={60000} currentTimestampMs={5000} onSeek={onSeek} />
    );

    expect(screen.getByText('00:05.0')).toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Forward 1 second'));
    expect(onSeek).toHaveBeenCalledWith(6000);
    expect(screen.getByText('00:06.0')).toBeInTheDocument();

    rerender(
      <TimeTravelScrubber durationMs={60000} currentTimestampMs={12000} onSeek={onSeek} />
    );
    expect(screen.getByText('00:12.0')).toBeInTheDocument();
  });

  it('advances via requestAnimationFrame, stops at duration, and cancels frame on unmount', () => {
    const rafCallbacks: FrameRequestCallback[] = [];
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      });
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    const nowSpy = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const onSeek = vi.fn();

    try {
      const { unmount } = render(
        <TimeTravelScrubber durationMs={10000} currentTimestampMs={0} onSeek={onSeek} />
      );

      fireEvent.click(screen.getByRole('button', { name: /Play/i }));
      expect(screen.getByRole('button', { name: /Pause/i })).toBeInTheDocument();
      expect(rafSpy).toHaveBeenCalledTimes(1);

      act(() => {
        rafCallbacks[0](3500);
      });
      expect(onSeek).toHaveBeenCalledWith(2500);
      expect(screen.getByText('00:02.5')).toBeInTheDocument();

      act(() => {
        rafCallbacks[rafCallbacks.length - 1](15000);
      });
      expect(onSeek).toHaveBeenLastCalledWith(10000);
      expect(screen.getByRole('button', { name: /Play/i })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Reset to Start/i }));
      expect(onSeek).toHaveBeenLastCalledWith(0);

      unmount();
      expect(cancelSpy).toHaveBeenCalled();
    } finally {
      rafSpy.mockRestore();
      cancelSpy.mockRestore();
      nowSpy.mockRestore();
    }
  });
});
