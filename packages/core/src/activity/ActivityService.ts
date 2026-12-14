import { CustomEventEmitterImpl, CustomEventName } from '@eywaria/common-event';
import {
  ActivityEvent,
  type ActivityEventMap,
  type ActivityEventName,
  type ActivityListener,
} from './ActivityEvents.js';
import {
  ActivityState,
  IDLE_ACTIVITY,
  type ActivityProgressReport,
  type ActivitySnapshot,
  type ActivityStartRequest,
} from './ActivityState.js';

/**
 * The owner of the long-running operation's state.
 *
 * This lives in core, not in a UI signal, because two renderers consume it: the
 * browser delivery, where the operation is simulated in JavaScript, and the
 * desktop shell, where a Rust command streams progress across the Tauri bridge.
 * A signal in either entry package would be a state machine the other one does
 * not have, and the transition rules below -- late packets dropped, cancel after
 * finish ignored -- would then exist in one delivery and not the other.
 *
 * The emitter is held as a private field rather than inherited so that nothing
 * outside this class can emit an activity event it did not cause.
 */
export class ActivityService {
  readonly #events = new CustomEventEmitterImpl<ActivityEventMap>();
  #snapshot: ActivitySnapshot = IDLE_ACTIVITY;
  #runs = 0;

  snapshot(): ActivitySnapshot {
    return this.#snapshot;
  }

  /**
   * Begins a run, replacing whatever came before it.
   *
   * Starting while another run is live is allowed and cancels nothing: the
   * previous run's id stops matching, so its remaining packets are dropped by
   * `progress` rather than being attributed to the new run.
   */
  start(request: ActivityStartRequest): ActivitySnapshot {
    this.#runs += 1;

    return this.#transition(ActivityEvent.STARTED, {
      state: ActivityState.Running,
      label: request.label,
      completed: 0,
      total: Math.max(0, request.total ?? 0),
      detail: request.detail ?? '',
      runId: this.#runs,
    });
  }

  /**
   * Applies a progress report from a running operation.
   *
   * Reports for a run that is not the current one, or that arrive once the run
   * has stopped, are dropped and the current snapshot is returned unchanged.
   * That is not a silent failure to hide: a producer on another thread cannot
   * know it has been cancelled until its next packet, so late packets are the
   * normal case rather than a bug worth throwing over.
   */
  progress(report: ActivityProgressReport): ActivitySnapshot {
    if (this.#snapshot.state !== ActivityState.Running) return this.#snapshot;
    if (report.runId !== undefined && report.runId !== this.#snapshot.runId) return this.#snapshot;

    const floor = Math.max(0, report.completed);
    const completed = this.#snapshot.total > 0 ? Math.min(floor, this.#snapshot.total) : floor;

    return this.#transition(ActivityEvent.PROGRESSED, {
      ...this.#snapshot,
      completed,
      detail: report.detail ?? this.#snapshot.detail,
    });
  }

  /** Stops a running operation. A cancel that races a completed run is ignored. */
  cancel(reason = 'Cancelled by the operator.'): ActivitySnapshot {
    if (this.#snapshot.state !== ActivityState.Running) return this.#snapshot;

    return this.#transition(ActivityEvent.CANCELLED, {
      ...this.#snapshot,
      state: ActivityState.Cancelled,
      detail: reason,
    });
  }

  /** Completes a running operation. A finish that races a cancel is ignored. */
  finish(summary = 'Completed.'): ActivitySnapshot {
    if (this.#snapshot.state !== ActivityState.Running) return this.#snapshot;

    return this.#transition(ActivityEvent.FINISHED, {
      ...this.#snapshot,
      state: ActivityState.Finished,
      completed: this.#snapshot.total > 0 ? this.#snapshot.total : this.#snapshot.completed,
      detail: summary,
    });
  }

  /**
   * Clears a stopped run so the surface can offer a fresh start.
   *
   * Throws while a run is live rather than discarding it. A reset there would
   * leave the producer still running with nothing tracking it, and the operator
   * looking at an idle screen -- which is how a cancel button ends up not
   * cancelling anything.
   */
  reset(): ActivitySnapshot {
    if (this.#snapshot.state === ActivityState.Running) {
      throw new Error(
        `ActivityService.reset(): "${this.#snapshot.label}" is still running. ` +
          'Cancel or finish it first.',
      );
    }

    return this.#transition(ActivityEvent.RESET, { ...IDLE_ACTIVITY, runId: this.#runs });
  }

  /**
   * Subscribes to every transition through the emitter's wildcard channel.
   *
   * Returns the unsubscribe rather than expecting callers to keep the listener
   * reference and call `off` themselves -- the reference they would need is the
   * one thing a component teardown reliably loses.
   */
  subscribe(listener: ActivityListener): () => void {
    this.#events.on(CustomEventName.ALL, listener);

    return () => {
      this.#events.off(CustomEventName.ALL, listener);
    };
  }

  #transition(type: ActivityEventName, next: ActivitySnapshot): ActivitySnapshot {
    this.#snapshot = Object.freeze(next);
    this.#events.emit(type, { snapshot: this.#snapshot });
    return this.#snapshot;
  }
}
