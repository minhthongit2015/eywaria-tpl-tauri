import { describe, expect, it } from 'vitest';
import { ActivityService, ActivityState } from '@eywaria-tpl-tauri/core';

describe('ActivityService.cancel', () => {
  it('should stop a running operation and keep the progress it had reached', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });
    service.progress({ completed: 6 });

    const snapshot = service.cancel('Operator stopped it.');

    expect(snapshot.state).toBe(ActivityState.Cancelled);
    expect(snapshot.completed).toBe(6);
    expect(snapshot.detail).toBe('Operator stopped it.');
  });

  it('should stay distinguishable from a completed run', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });

    // A single "stopped" state would let the surface report success for an
    // abandoned run, which is the whole reason these are two states.
    expect(service.cancel().state).not.toBe(ActivityState.Finished);
  });

  it('should ignore a cancel that races a finished run', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });
    service.finish('All done.');

    const snapshot = service.cancel('Too late.');

    expect(snapshot.state).toBe(ActivityState.Finished);
    expect(snapshot.detail).toBe('All done.');
  });

  it('should ignore a cancel while nothing is running', () => {
    const service = new ActivityService();

    expect(service.cancel().state).toBe(ActivityState.Idle);
  });
});
