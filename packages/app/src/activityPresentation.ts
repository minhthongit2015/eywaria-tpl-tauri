import { createSignal, onCleanup, type Accessor } from 'solid-js';
import type { StatusMarkTone } from '@eywaria-libs/ui-library';
import {
  ActivityState,
  eywariaTplTauriCoreAPI,
  type ActivitySnapshot,
} from '@eywaria-tpl-tauri/core';

/**
 * Core's activity snapshot, as something Solid re-renders on.
 *
 * A subscription, not a copy. The signal holds whatever core last published and
 * nothing else: no derived flags, no accumulated deltas, no second notion of
 * "still running". Core owns the state machine - including the `runId` that
 * discards a progress packet arriving after a cancel, which no page-local signal
 * could do - and this is only the wire that makes its transitions reactive.
 *
 * Any page may call it. Two callers get two signals over the one owner, which is
 * the point: there is still exactly one answer to "is it running".
 */
export function useActivitySnapshot(): Accessor<ActivitySnapshot> {
  const [snapshot, setSnapshot] = createSignal<ActivitySnapshot>(
    eywariaTplTauriCoreAPI.activity.snapshot(),
  );

  const unsubscribe = eywariaTplTauriCoreAPI.activity.subscribe((event) => {
    setSnapshot(event.snapshot);
  });
  onCleanup(unsubscribe);

  return snapshot;
}

/**
 * How this product's activity vocabulary is presented on screen.
 *
 * The mapping is product-specific - which of the shared tones "cancelled"
 * deserves is a wording decision, not a UI-library one - so it stays with the
 * pages. The rendering is still `@eywaria-libs/ui-library`'s `StatusMark`.
 */
const ACTIVITY_PRESENTATION: Record<ActivityState, { label: string; tone: StatusMarkTone }> = {
  [ActivityState.Idle]: { label: 'Idle', tone: 'neutral' },
  [ActivityState.Running]: { label: 'Running', tone: 'info' },
  [ActivityState.Cancelled]: { label: 'Cancelled', tone: 'warning' },
  [ActivityState.Finished]: { label: 'Finished', tone: 'success' },
};

export function activityLabel(state: ActivityState): string {
  return ACTIVITY_PRESENTATION[state].label;
}

export function activityTone(state: ActivityState): StatusMarkTone {
  return ACTIVITY_PRESENTATION[state].tone;
}
