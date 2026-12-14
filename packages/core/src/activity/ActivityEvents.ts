import type { AsEventMap, CustomListener, ExtractEvents } from '@eywaria/common-event';
import type { ActivitySnapshot } from './ActivityState.js';

/**
 * The event names the activity owner publishes.
 *
 * Frozen and `as const` so the names are literal types rather than `string`:
 * that is what lets `AsEventMap` build a discriminated map, and what makes a
 * typo in `on('activity:progresed', ...)` a compile error instead of a listener
 * that never fires.
 *
 * There is deliberately no `changed` event covering all of them. The emitter
 * already has a wildcard channel (`CustomEventName.ALL`), which `subscribe`
 * below uses, and a hand-rolled aggregate event is a second thing to keep in
 * step with the four real ones.
 */
export const ActivityEvent = Object.freeze({
  STARTED: 'activity:started',
  PROGRESSED: 'activity:progressed',
  CANCELLED: 'activity:cancelled',
  FINISHED: 'activity:finished',
  RESET: 'activity:reset',
} as const);

export type ActivityEventName = (typeof ActivityEvent)[keyof typeof ActivityEvent];

/**
 * Every event carries the whole snapshot rather than a delta.
 *
 * A listener that has to accumulate deltas is a second copy of the state
 * machine, living in the UI -- exactly what owning this in core is meant to
 * prevent.
 */
export type ActivityEventMap = AsEventMap<{
  [ActivityEvent.STARTED]: { snapshot: ActivitySnapshot };
  [ActivityEvent.PROGRESSED]: { snapshot: ActivitySnapshot };
  [ActivityEvent.CANCELLED]: { snapshot: ActivitySnapshot };
  [ActivityEvent.FINISHED]: { snapshot: ActivitySnapshot };
  [ActivityEvent.RESET]: { snapshot: ActivitySnapshot };
}>;

/** The union of the event objects above: `{ type, snapshot }`. */
export type ActivityEventObject = ExtractEvents<ActivityEventMap>;

export type ActivityListener = CustomListener<ActivityEventObject>;
