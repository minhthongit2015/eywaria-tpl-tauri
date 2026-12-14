import { getTauriVersion, getVersion } from '@tauri-apps/api/app';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { open } from '@tauri-apps/plugin-dialog';
import { platform, version as osRelease } from '@tauri-apps/plugin-os';
import type {
  AppHost,
  AppHostHandle,
  CountProgress,
  CountResult,
  CountRun,
  ShellRuntime,
} from '@eywaria-tpl-tauri/app';
import {
  cancelDirectoryScan,
  startDirectoryScan,
  toScanError,
  type ScanOutcome,
} from './scanBridge.js';

/**
 * The one place in the workspace that knows this app is running inside Tauri.
 *
 * It exists as an adapter rather than as `invoke` calls scattered through the
 * pages because the translation is real, not just forwarding: a Rust command
 * that streams over a channel and stops through a shared flag has to become a
 * promise with a `cancel()` beside it, and every one of these APIs is absent in
 * the browser build that ships from the same source. Pages calling `invoke`
 * directly would each re-derive that, and the browser build would break in a
 * different place every time one of them forgot.
 *
 * Nothing above this file imports `@tauri-apps/*`.
 */

/**
 * A scan id unique among the scans running in this process.
 *
 * `randomUUID` is available in every context this app runs in - `tauri://` and
 * `http://*.localhost` are both potentially-trustworthy origins - but it is
 * behind a guard rather than assumed, because the fallback is three lines and
 * the failure mode without one is a `TypeError` inside a click handler.
 */
let scanSequence = 0;
function newScanId(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return uuid;
  scanSequence += 1;
  return `scan-${Date.now().toString(36)}-${scanSequence.toString(36)}`;
}

/** What the running shell is, for display. */
async function readRuntime(): Promise<ShellRuntime> {
  const [shellVersion, appVersion] = await Promise.all([getTauriVersion(), getVersion()]);
  return {
    delivery: 'desktop',
    shellName: 'Tauri',
    shellVersion,
    // `platform()` and `version()` are synchronous in plugin-os v2: the values
    // are injected into the webview at startup rather than fetched over the
    // IPC. They return the OS's own vocabulary - 'windows', 'macos', 'linux' -
    // which is exactly what `ShellRuntime.osName` is documented to carry.
    osName: platform(),
    osVersion: osRelease(),
    appVersion,
  };
}

/**
 * Opens the native folder picker.
 *
 * `multiple: false` makes the return type a single path rather than an array,
 * which is the only reason the type guard below is a `typeof` and not a
 * length check. A dismissed dialog resolves to `null`, which is also what the
 * port asks for, so there is nothing to translate.
 */
async function chooseDirectory(): Promise<string | null> {
  const selected = await open({
    directory: true,
    multiple: false,
    title: 'Choose a folder to count',
  });
  return typeof selected === 'string' ? selected : null;
}

/**
 * Reports what the walk could not see.
 *
 * The host port's `CountResult` has no field for a blind spot, and inventing
 * one here would put this file ahead of the contract. So the numbers are not
 * dropped - they are logged, once, and only when there is something to say.
 * Give them a home in `CountResult` the first time a screen needs to show
 * them; the Rust side has counted them since the first commit.
 */
function reportBlindSpots(outcome: ScanOutcome): void {
  const { unreadable, skippedLinks, placeholderFiles } = outcome.counts;
  if (unreadable === 0 && skippedLinks === 0) return;
  console.warn(
    `[eywaria-tpl-tauri] counted ${outcome.root} with gaps:`,
    `${unreadable} entries unreadable,`,
    `${skippedLinks} linked directories not followed,`,
    `${placeholderFiles} counted files are cloud placeholders`,
  );
}

function toCountResult(outcome: ScanOutcome): CountResult {
  return {
    root: outcome.root,
    files: outcome.counts.files,
    directories: outcome.counts.directories,
    bytes: outcome.counts.bytes,
    elapsedMs: outcome.elapsedMs,
    cancelled: outcome.cancelled,
  };
}

/**
 * Starts the walk, and hands back the two things a caller needs: when it ends,
 * and how to stop it.
 *
 * Synchronous, as the port requires, which is what lets a component wire the
 * Stop button in the same statement that starts the work. The id exists before
 * anything crosses the IPC, so `cancel()` is meaningful from the first tick -
 * including during the first directory listing, before a single progress
 * message has arrived.
 */
function runCount(root: string, onProgress: (progress: CountProgress) => void): CountRun {
  const scanId = newScanId();
  let cancelSent = false;

  const done = startDirectoryScan(scanId, root, (event) => {
    // The `started` event carries the canonicalised root, which the port has
    // nowhere to put mid-run; it arrives again in `CountResult.root`.
    if (event.event !== 'progress') return;
    onProgress({
      files: event.data.counts.files,
      directories: event.data.counts.directories,
      bytes: event.data.counts.bytes,
      // `null` where a path is not valid UTF-8. The entry is still counted;
      // only the label for it is missing, and an empty string renders as the
      // absence it is.
      currentPath: event.data.current ?? '',
    });
  }).then(
    (outcome) => {
      reportBlindSpots(outcome);
      return toCountResult(outcome);
    },
    (rejection: unknown) => {
      // `invoke` rejects with the serialised `ScanError`, not with an `Error`.
      // Rethrowing it untouched puts `[object Object]` in the console and in
      // any UI that renders `error.message`.
      throw toScanError(rejection);
    },
  );

  return {
    done,
    cancel: () => {
      // Idempotent, as the port requires, and safe after `done` settles: the
      // command answers `false` for an id it does not know, which a scan that
      // has already finished is.
      if (cancelSent) return;
      cancelSent = true;
      void cancelDirectoryScan(scanId).catch((error: unknown) => {
        console.warn('[eywaria-tpl-tauri] the scan could not be asked to stop', error);
      });
    },
  };
}

/**
 * Suppresses the webview's own context menu, outside of text.
 *
 * A right-click offering "Reload" and "Inspect element" is the clearest signal
 * that a desktop app is a web page in a shell. Selection, inputs and
 * contenteditable regions keep theirs, because that menu is how copy and paste
 * are reached and a desktop app that cannot copy is worse than one that looks
 * like a browser.
 *
 * Production only: the inspector is the reason `tauri dev` is usable.
 *
 * This is why `start()` exists at all, and why it returns a disposer - the
 * listener is on `document`, and a delivery that adds one without a way to
 * remove it cannot be torn down in a test.
 */
function suppressContextMenu(): () => void {
  const isEditable = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement);

  const handler = (event: MouseEvent): void => {
    if (isEditable(event.target)) return;
    if (window.getSelection()?.toString()) return;
    event.preventDefault();
  };

  document.addEventListener('contextmenu', handler);
  return () => document.removeEventListener('contextmenu', handler);
}

async function start(): Promise<AppHostHandle> {
  const release = import.meta.env.PROD ? suppressContextMenu() : () => undefined;
  return {
    dispose: async () => {
      release();
    },
  };
}

/**
 * Shows the window, once.
 *
 * The window is created with `visible: false` in tauri.conf.json, so this call
 * is not a refinement - it is the only thing that puts the app on screen. It
 * runs from `mountApp` inside `requestAnimationFrame`, after the frame holding
 * the first render has been committed, which is what turns the usual white
 * flash into an app that is simply there.
 */
async function revealWindow(): Promise<void> {
  const appWindow = getCurrentWindow();
  await appWindow.show();
  // Windows creates a hidden window without focus, so a `show()` alone leaves
  // the app visible and unable to receive a keystroke.
  await appWindow.setFocus();
}

/**
 * The Tauri implementation of the product surface's host port.
 *
 * This object is the only thing this package exports to the app, and this
 * file - with `scanBridge.ts` beside it - is the only place in the workspace
 * that imports `@tauri-apps/*`.
 */
export const eywariaTplTauriHost: AppHost = {
  readRuntime,
  chooseDirectory,
  runCount,
  start,
  revealWindow,
};
