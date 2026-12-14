import { Channel, invoke } from '@tauri-apps/api/core';

/**
 * The wire contract with `src-tauri/src/scan.rs`.
 *
 * Written by hand rather than generated, and kept in one file rather than
 * spread through the host adapter, because it is the seam where a Rust type
 * and a TypeScript type have to agree with nothing checking that they do. When
 * `scan.rs` changes, this file changes in the same commit; anything that reads
 * these shapes goes through the functions at the bottom and never touches
 * `invoke` itself.
 *
 * Command arguments are declared in Rust as `scan_id` / `on_event` and passed
 * from here as `scanId` / `onEvent`: Tauri converts snake_case parameters to
 * camelCase across the IPC boundary, and a literal `scan_id` key silently
 * arrives as a missing argument.
 */

/** Mirrors `ScanCounts` in scan.rs. */
export interface ScanCounts {
  readonly files: number;
  readonly directories: number;
  readonly bytes: number;
  /** Entries the walk could not read at all - the scan's blind spot. */
  readonly unreadable: number;
  /** Directory reparse points (junctions, mount points) not descended into. */
  readonly skippedLinks: number;
  /** Counted files that are cloud placeholders or deduplication stubs. */
  readonly placeholderFiles: number;
}

/** Mirrors `ScanEvent` in scan.rs - adjacently tagged, so this is a union. */
export type ScanEvent =
  | { readonly event: 'started'; readonly data: { readonly scanId: string; readonly root: string } }
  | {
      readonly event: 'progress';
      readonly data: {
        readonly scanId: string;
        readonly counts: ScanCounts;
        readonly current: string | null;
      };
    };

/** Mirrors `ScanOutcome` in scan.rs - what the command resolves to. */
export interface ScanOutcome {
  readonly scanId: string;
  readonly root: string;
  readonly counts: ScanCounts;
  readonly elapsedMs: number;
  readonly cancelled: boolean;
}

/** Mirrors the serialised form of `ScanError` in src-tauri/src/error.rs. */
export interface ScanErrorPayload {
  readonly kind: 'scanAlreadyRunning' | 'unreadableRoot' | 'workerLost';
  readonly message: string;
}

function isScanErrorPayload(value: unknown): value is ScanErrorPayload {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { kind?: unknown }).kind === 'string' &&
    typeof (value as { message?: unknown }).message === 'string'
  );
}

/**
 * Turns whatever `invoke` rejected with into an `Error`.
 *
 * `invoke` rejects with the command's serialised error value, not with an
 * `Error`, so an untouched rejection reaches a `catch` block as a plain object
 * and prints as `[object Object]` in the one place anyone will look. The
 * discriminant is preserved as `cause` for a caller that wants to branch on it
 * rather than on the sentence.
 */
export function toScanError(rejection: unknown): Error {
  if (isScanErrorPayload(rejection)) {
    return new Error(rejection.message, { cause: rejection.kind });
  }
  return new Error(String(rejection));
}

/**
 * Starts a walk and returns the promise for its outcome.
 *
 * The scan id is the caller's, and is what `cancelDirectoryScan` needs. It is
 * minted here rather than in Rust so that a Stop button works during the first
 * directory listing, which on a cold network share is the longest single wait
 * in the whole scan and exactly when someone reaches for it.
 */
export function startDirectoryScan(
  scanId: string,
  root: string,
  onEvent: (event: ScanEvent) => void,
): Promise<ScanOutcome> {
  const channel = new Channel<ScanEvent>();
  channel.onmessage = onEvent;

  /*
   * A channel, not `listen`. Tauri's event system evaluates JavaScript on the
   * webview side for every emission and its own documentation says it is "not
   * designed for low latency or high throughput"; a channel is an ordered
   * stream addressed to this one caller. It also cannot be received by another
   * window, which matters here only in that nothing else has to filter by
   * scan id.
   */
  return invoke<ScanOutcome>('start_directory_scan', { scanId, root, onEvent: channel });
}

/**
 * Asks a running scan to stop.
 *
 * Resolves to `false` when there was no such scan, which is normal: a scan
 * that finished microseconds before the reader clicked Stop is already gone.
 */
export function cancelDirectoryScan(scanId: string): Promise<boolean> {
  return invoke<boolean>('cancel_directory_scan', { scanId });
}
