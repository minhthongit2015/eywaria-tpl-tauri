import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REVEAL_FALLBACK_MS, scheduleWindowReveal } from '@eywaria-tpl-tauri/app';

/*
  The desktop window is created hidden, so `revealWindow` is the only thing that shows it. A hidden
  macOS web view never fires `requestAnimationFrame`; a reveal that depended on it alone left the
  app running with no window. Driven over a host that counts reveals and a frame callback the test
  fires, or never fires, by hand.
*/

let frameCallbacks: FrameRequestCallback[];

beforeEach(() => {
  vi.useFakeTimers();
  frameCallbacks = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frameCallbacks.push(callback);
    return frameCallbacks.length;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function countingHost(reveal: () => Promise<void> = async () => undefined) {
  const revealWindow = vi.fn(reveal);
  return { host: { revealWindow }, revealWindow };
}

describe('scheduleWindowReveal', () => {
  it('should reveal the window when the first frame fires, before the timer', async () => {
    const { host, revealWindow } = countingHost();

    scheduleWindowReveal(host);
    expect(revealWindow).not.toHaveBeenCalled();

    frameCallbacks[0]?.(0);
    expect(revealWindow).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(REVEAL_FALLBACK_MS);
    expect(revealWindow).toHaveBeenCalledTimes(1);
  });

  it('should reveal the window from the timer when no frame ever fires, as in a hidden macOS web view', async () => {
    const { host, revealWindow } = countingHost();

    scheduleWindowReveal(host);

    await vi.advanceTimersByTimeAsync(REVEAL_FALLBACK_MS - 1);
    expect(revealWindow).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(revealWindow).toHaveBeenCalledTimes(1);
  });

  it('should reveal once when the frame arrives after the timer', async () => {
    const { host, revealWindow } = countingHost();

    scheduleWindowReveal(host);
    await vi.advanceTimersByTimeAsync(REVEAL_FALLBACK_MS);
    frameCallbacks[0]?.(0);

    expect(revealWindow).toHaveBeenCalledTimes(1);
  });

  it('should warn instead of throwing when the reveal is refused', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { host } = countingHost(() => Promise.reject(new Error('no window')));

    scheduleWindowReveal(host);
    frameCallbacks[0]?.(0);
    await vi.advanceTimersByTimeAsync(0);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('the window did not reveal itself');
  });
});
