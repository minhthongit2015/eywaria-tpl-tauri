import { describe, expect, it } from 'vitest';
import { ActivityService, ActivityState } from '@eywaria-tpl-tauri/core';

describe('ActivityService.finish', () => {
  it('should complete a running operation and fill the bar', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });
    service.progress({ completed: 7 });

    const snapshot = service.finish('Indexed 10 files.');

    expect(snapshot.state).toBe(ActivityState.Finished);
    expect(snapshot.completed).toBe(10);
    expect(snapshot.detail).toBe('Indexed 10 files.');
  });

  it('should leave the count alone when the total was never known', () => {
    const service = new ActivityService();
    service.start({ label: 'Streaming' });
    service.progress({ completed: 812 });

    expect(service.finish().completed).toBe(812);
  });

  it('should ignore a finish that races a cancelled run', () => {
    const service = new ActivityService();
    service.start({ label: 'Indexing', total: 10 });
    service.cancel('Operator stopped it.');

    expect(service.finish('All done.').state).toBe(ActivityState.Cancelled);
  });

  it('should ignore a finish while nothing is running', () => {
    const service = new ActivityService();

    expect(service.finish().state).toBe(ActivityState.Idle);
  });
});
