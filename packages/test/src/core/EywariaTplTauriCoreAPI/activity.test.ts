import { afterEach, describe, expect, it } from 'vitest';
import { ActivityEvent, ActivityState, eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';

/**
 * The shared instance, not a freshly constructed service.
 *
 * These assert the wiring: that the `activity` branch delegates to a real state
 * owner rather than to a per-call object, and that the state the desktop
 * shell's Rust command drives is the same state the UI renders.
 */
describe('eywariaTplTauriCoreAPI.activity', () => {
  afterEach(() => {
    if (eywariaTplTauriCoreAPI.activity.snapshot().state === ActivityState.Running) {
      eywariaTplTauriCoreAPI.activity.cancel('Test teardown.');
    }
    eywariaTplTauriCoreAPI.activity.reset();
  });

  it('should remember a run across separate calls through the branch', () => {
    eywariaTplTauriCoreAPI.activity.start({ label: 'Indexing', total: 8 });
    eywariaTplTauriCoreAPI.activity.progress({ completed: 3 });

    expect(eywariaTplTauriCoreAPI.activity.snapshot().completed).toBe(3);
  });

  it('should drive the full lifecycle from the branch alone', () => {
    eywariaTplTauriCoreAPI.activity.start({ label: 'Indexing', total: 8 });
    eywariaTplTauriCoreAPI.activity.cancel('Operator stopped it.');

    expect(eywariaTplTauriCoreAPI.activity.snapshot().state).toBe(ActivityState.Cancelled);
  });

  it('should notify a subscriber registered through the branch', () => {
    const seen: string[] = [];
    const unsubscribe = eywariaTplTauriCoreAPI.activity.subscribe(
      (event) => void seen.push(event.type),
    );

    eywariaTplTauriCoreAPI.activity.start({ label: 'Indexing' });
    unsubscribe();

    expect(seen).toEqual([ActivityEvent.STARTED]);
  });

  it('should return a snapshot that survives JSON serialisation intact', () => {
    eywariaTplTauriCoreAPI.activity.start({ label: 'Indexing', total: 8 });

    const snapshot = eywariaTplTauriCoreAPI.activity.snapshot();

    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
  });
});
