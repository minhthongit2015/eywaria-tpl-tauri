import { describe, expect, it } from 'vitest';
import { ActivityService, ActivityState } from '@eywaria-tpl-tauri/core';

describe('ActivityService.reset', () => {
  it('should clear a cancelled run back to idle', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });
    service.cancel();

    const snapshot = service.reset();

    expect(snapshot.state).toBe(ActivityState.Idle);
    expect(snapshot.label).toBe('');
    expect(snapshot.completed).toBe(0);
    expect(snapshot.detail).toBe('');
  });

  it('should clear a finished run back to idle', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });
    service.finish();

    expect(service.reset().state).toBe(ActivityState.Idle);
  });

  it('should keep the run counter monotonic so the next start still moves forward', () => {
    const service = new ActivityService();
    const first = service.start({ label: 'First' });
    service.cancel();

    expect(service.reset().runId).toBe(first.runId);
    expect(service.start({ label: 'Second' }).runId).toBeGreaterThan(first.runId);
  });

  it('should refuse to reset a live run rather than strand its producer', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });

    expect(() => service.reset()).toThrow(/still running/);
    expect(service.snapshot().state).toBe(ActivityState.Running);
  });
});
