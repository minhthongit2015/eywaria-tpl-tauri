import { describe, expect, it } from 'vitest';
import { ActivityService, ActivityState } from '@eywaria-tpl-tauri/core';

describe('ActivityService.progress', () => {
  it('should advance a running operation and carry its latest detail', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });

    const snapshot = service.progress({ completed: 4, detail: 'Reading manifests' });

    expect(snapshot.completed).toBe(4);
    expect(snapshot.detail).toBe('Reading manifests');
    expect(snapshot.state).toBe(ActivityState.Running);
  });

  it('should keep the previous detail when a report carries none', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10, detail: 'Starting' });

    expect(service.progress({ completed: 1 }).detail).toBe('Starting');
  });

  it('should clamp a report to the declared total instead of exceeding 100%', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });

    expect(service.progress({ completed: 99 }).completed).toBe(10);
  });

  it('should clamp a negative report to zero', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });

    expect(service.progress({ completed: -5 }).completed).toBe(0);
  });

  it('should not clamp when the total is unknown', () => {
    const service = new ActivityService();
    service.start({ label: 'Streaming' });

    expect(service.progress({ completed: 812 }).completed).toBe(812);
  });

  it('should drop a packet belonging to a previous run', () => {
    const service = new ActivityService();
    const first = service.start({ label: 'First', total: 10 });
    const second = service.start({ label: 'Second', total: 10 });

    const snapshot = service.progress({ completed: 9, runId: first.runId });

    expect(snapshot.runId).toBe(second.runId);
    expect(snapshot.completed).toBe(0);
    expect(snapshot.label).toBe('Second');
  });

  it('should ignore a packet that lands after the run was cancelled', () => {
    const service = new ActivityService();
    const run = service.start({ label: 'Indexing', total: 10 });
    service.cancel('Operator stopped it.');

    // The producer runs on another thread and cannot know it was cancelled until
    // its next packet. Reopening the bar here is the exact regression the run id
    // and this guard exist to prevent.
    const snapshot = service.progress({ completed: 7, runId: run.runId });

    expect(snapshot.state).toBe(ActivityState.Cancelled);
    expect(snapshot.completed).toBe(0);
  });
});
