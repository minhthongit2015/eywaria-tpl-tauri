import { describe, expect, it } from 'vitest';
import { ActivityService, ActivityState, IDLE_ACTIVITY } from '@eywaria-tpl-tauri/core';

describe('ActivityService.start', () => {
  it('should begin idle, with nothing to report', () => {
    expect(new ActivityService().snapshot()).toEqual(IDLE_ACTIVITY);
  });

  it('should move to running and publish the label the operator will read', () => {
    const service = new ActivityService();

    const snapshot = service.start({ label: 'Indexing workspace', total: 40 });

    expect(snapshot.state).toBe(ActivityState.Running);
    expect(snapshot.label).toBe('Indexing workspace');
    expect(snapshot.completed).toBe(0);
    expect(snapshot.total).toBe(40);
  });

  it('should leave the total at zero when the operation cannot size its work', () => {
    const service = new ActivityService();

    // Zero means "unknown", which the surface renders as a spinner. A default of
    // 1 or 100 would render a progress bar that is lying about its denominator.
    expect(service.start({ label: 'Streaming' }).total).toBe(0);
  });

  it('should issue a fresh run id per start so late packets can be attributed', () => {
    const service = new ActivityService();

    const first = service.start({ label: 'First' });
    const second = service.start({ label: 'Second' });

    expect(second.runId).toBeGreaterThan(first.runId);
  });
});
