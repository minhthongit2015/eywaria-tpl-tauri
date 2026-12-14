import type { AppHost } from '../host/AppHost.js';

/**
 * How long the first paint may take before the window is shown anyway.
 *
 * A frame fires within ~16 ms on a visible page, so on Windows this timer always finds the window
 * already shown and does nothing. It exists for macOS, where the window is created hidden and its
 * web view is not painted while hidden, so `requestAnimationFrame` never fires. 150 ms is short
 * enough to read as "the app is there", long enough never to race a frame that is coming.
 */
export const REVEAL_FALLBACK_MS = 150;

/**
 * Shows the window once the first render is on its way, by whichever of two signals comes first.
 *
 * The window is created with `visible: false` (tauri.conf.json), so `host.revealWindow()` is the
 * only thing that puts the app on screen; if it is never called the process runs and nothing
 * appears. The first signal is the frame that holds the first render, which turns the usual white
 * flash into an app that is simply there. The second is a timer, because that frame does not exist
 * in a hidden macOS web view - the failure this function is for. A delivery with no window to
 * reveal resolves immediately, so calling it there is a documented no-op.
 */
export function scheduleWindowReveal(host: Pick<AppHost, 'revealWindow'>): void {
  let revealed = false;

  const reveal = (): void => {
    if (revealed) return;
    revealed = true;
    void host.revealWindow().catch((error: unknown) => {
      console.warn('[eywaria-tpl-tauri] the window did not reveal itself', error);
    });
  };

  requestAnimationFrame(reveal);
  setTimeout(reveal, REVEAL_FALLBACK_MS);
}
