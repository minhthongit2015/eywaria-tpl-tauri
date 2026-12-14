/**
 * Everything the product surface needs from whichever shell is delivering it.
 *
 * This package owns the pages and knows nothing about how they reach a reader.
 * A delivery package - the browser build, the Tauri shell - supplies one of
 * these, and that is the entire seam between them.
 *
 * Declared as plain types with no shell implementation on purpose. The moment
 * this file imports `@tauri-apps/api`, every page imports it too: the browser
 * build then fails on a module that has no window to talk to, and a test has to
 * boot a desktop binary to render a card. The types below are the contract; the
 * `@tauri-apps/*` calls live in `packages/desktop`, which is the only package
 * allowed to know that word.
 */

/** Which delivery package supplied the running host. */
export type DeliveryKind = 'browser' | 'desktop';

/**
 * What the running shell can say about itself.
 *
 * Every field a browser cannot answer is `string | null` rather than an empty
 * string or a guess: "unknown" and "none" need opposite fixes, and a UI that
 * renders `''` for both has already lost the difference.
 */
export interface ShellRuntime {
  /** Which delivery is running. The one fact every shell can answer. */
  readonly delivery: DeliveryKind;
  /** The shell's own name, for display - "Tauri", "Browser". */
  readonly shellName: string;
  /** The shell framework's version, where the shell reports one. */
  readonly shellVersion: string | null;
  /** Host operating system - "windows", "macos", "linux". `null` in a browser. */
  readonly osName: string | null;
  /** Host OS version, where the shell can read it. */
  readonly osVersion: string | null;
  /** The packaged application's version. `null` where nothing was packaged. */
  readonly appVersion: string | null;
}

/**
 * One tick of the example long-running operation.
 *
 * A walk over a directory tree: the operation is deliberately something only a
 * desktop shell can do, because the point of this port is the capability a
 * browser tab does not have.
 */
export interface CountProgress {
  readonly files: number;
  readonly directories: number;
  readonly bytes: number;
  /** What the shell is reading right now, so a stalled walk is visible. */
  readonly currentPath: string;
}

/** How a walk ended. */
export interface CountResult {
  readonly root: string;
  readonly files: number;
  readonly directories: number;
  readonly bytes: number;
  readonly elapsedMs: number;
  /**
   * True when the reader stopped it.
   *
   * A cancelled walk still returns its counts, and they are still true - of the
   * part that was walked. The flag is what stops the UI presenting a partial
   * total as a complete one.
   */
  readonly cancelled: boolean;
}

/** A walk that has already started. */
export interface CountRun {
  /**
   * Resolves when the walk ends, whether it finished or was cancelled.
   *
   * Rejects only when the walk could not run at all - an unreadable root, a
   * shell that has no filesystem. Cancellation is an outcome, not an error, so
   * it arrives here as `cancelled: true` rather than as a rejection.
   */
  readonly done: Promise<CountResult>;
  /**
   * Asks the shell to stop. Idempotent, and safe after `done` has settled.
   *
   * Deliberately synchronous and returning nothing: a cancel that a caller has
   * to await is a cancel that cannot be wired to a button in a cleanup
   * handler, which is exactly where it is needed most.
   */
  cancel(): void;
}

export interface AppHostHandle {
  /** Releases everything `start` acquired. */
  dispose(): Promise<void>;
}

/**
 * The port. Implemented once per delivery, and nowhere else.
 *
 * Kept narrow on purpose: every method here is a capability the product surface
 * actually renders. A port that mirrors the shell's whole API surface becomes a
 * second copy of the shell, and the pages start depending on the copy.
 */
export interface AppHost {
  /** What the running shell is, for display. Read on mount and on demand. */
  readRuntime(): Promise<ShellRuntime>;

  /**
   * Opens the shell's native folder picker.
   *
   * Resolves to the chosen absolute path, or `null` when the reader dismissed
   * the picker - and also `null` where the delivery has no picker at all. The
   * caller distinguishes the two from `ShellRuntime.delivery`, which it already
   * has; a separate "unsupported" channel would be a second way to say the same
   * thing.
   */
  chooseDirectory(): Promise<string | null>;

  /**
   * Starts the example long-running operation over `root`.
   *
   * `onProgress` is called by the shell as the walk advances; the run ends
   * through the returned handle. Progress as a callback rather than a stream so
   * that a shell delivering it over an event channel, a polled command, or a
   * synchronous loop all satisfy the same signature.
   */
  runCount(root: string, onProgress: (progress: CountProgress) => void): CountRun;

  /**
   * Brings the shell into the state the app expects, and returns the handle
   * that undoes it. Called once, after the first paint.
   */
  start(): Promise<AppHostHandle>;

  /**
   * Shows the application window.
   *
   * A desktop shell creates its window hidden and reveals it here, once the
   * first route has painted, so the reader never sees an unstyled or empty
   * frame. A browser has nothing to reveal and does nothing.
   */
  revealWindow(): Promise<void>;
}

/** Raised by a host asked for a capability its delivery does not have. */
export class UnsupportedInShellError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedInShellError';
  }
}

/**
 * The host for a delivery that is only a browser tab.
 *
 * Every method is deliberately present rather than absent: a delivery that
 * supplies nothing still satisfies the contract, and no page needs a branch of
 * its own. Where the browser genuinely cannot answer, it says so - `null` for a
 * value it does not have, a rejection for an operation it cannot perform - and
 * never a plausible-looking substitute. A fabricated file count is worse than
 * no file count, because the reader cannot tell it apart from a real one.
 */
export const browserAppHost: AppHost = {
  readRuntime: async () => ({
    delivery: 'browser',
    shellName: 'Browser',
    shellVersion: null,
    osName: null,
    osVersion: null,
    appVersion: null,
  }),

  chooseDirectory: async () => null,

  runCount: (root) => {
    const done = Promise.reject(
      new UnsupportedInShellError(
        `A browser tab cannot read ${root || 'the filesystem'}. Run the desktop delivery to walk a folder.`,
      ),
    );
    /*
      Mark it handled, and still hand the caller a promise that rejects.

      `done` is rejected the moment it exists, so a caller that starts a run and
      then cancels without awaiting - exactly what a page unmounting mid-run
      does - would otherwise leave an unhandled rejection, which crashes a Node
      process and logs an error nobody caused in a browser. `catch` returns a
      new promise and marks this one as attended to; the original still rejects
      for whoever does await it.

      Deferring the rejection instead would not help: an async function with no
      `await` before its `throw` rejects in the same tick too.
    */
    done.catch(() => undefined);
    return { done, cancel: () => undefined };
  },

  start: async () => ({ dispose: async () => undefined }),

  revealWindow: async () => undefined,
};
