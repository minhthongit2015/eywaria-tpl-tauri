/**
 * The lifecycle of the one long-running operation this product tracks.
 *
 * `Cancelled` and `Finished` are separate terminal states rather than one
 * "stopped": the desktop shell's example Rust command streams progress and can
 * be interrupted, and a UI that cannot tell "the user stopped it" from "it
 * completed" reports success for an abandoned run.
 */
export const ActivityState = Object.freeze({
  Idle: 'idle',
  Running: 'running',
  Cancelled: 'cancelled',
  Finished: 'finished',
} as const);

export type ActivityState = (typeof ActivityState)[keyof typeof ActivityState];

export interface ActivitySnapshot {
  readonly state: ActivityState;
  /** What is running, in the words the UI shows. Empty while idle. */
  readonly label: string;
  readonly completed: number;
  /** Zero means the total is not known yet -- render a spinner, not a 0% bar. */
  readonly total: number;
  /** The last thing the operation said about itself: a step name, or why it stopped. */
  readonly detail: string;
  /**
   * Increments on every `start`.
   *
   * A progress report carrying a stale run id is discarded rather than applied.
   * Without it, a cancelled run whose last packet is still in flight -- routine
   * when the producer is a Rust command on another thread -- reopens the bar
   * after the user has already been told it stopped.
   */
  readonly runId: number;
}

export const IDLE_ACTIVITY: ActivitySnapshot = Object.freeze({
  state: ActivityState.Idle,
  label: '',
  completed: 0,
  total: 0,
  detail: '',
  runId: 0,
});

export interface ActivityStartRequest {
  label: string;
  /** Omit when the operation cannot say how much work there is. */
  total?: number;
  detail?: string;
}

export interface ActivityProgressReport {
  completed: number;
  detail?: string;
  /** Pass the `runId` the start returned to have late packets dropped. */
  runId?: number;
}
