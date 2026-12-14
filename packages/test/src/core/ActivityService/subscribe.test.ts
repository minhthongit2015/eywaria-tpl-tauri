import { describe, expect, it } from 'vitest';
import {
  ActivityEvent,
  ActivityService,
  ActivityState,
  type ActivityEventObject,
} from '@eywaria-tpl-tauri/core';

describe('ActivityService.subscribe', () => {
  it('should report every transition in order through the wildcard channel', () => {
    const service = new ActivityService();
    const seen: string[] = [];
    service.subscribe((event) => void seen.push(event.type));

    service.start({ label: 'Indexing', total: 4 });
    service.progress({ completed: 2 });
    service.cancel();
    service.reset();

    expect(seen).toEqual([
      ActivityEvent.STARTED,
      ActivityEvent.PROGRESSED,
      ActivityEvent.CANCELLED,
      ActivityEvent.RESET,
    ]);
  });

  it('should carry the whole snapshot on the event, not a delta', () => {
    const service = new ActivityService();
    const events: ActivityEventObject[] = [];
    service.subscribe((event) => void events.push(event));

    service.start({ label: 'Indexing', total: 4 });

    // A listener that had to accumulate deltas would be a second copy of the
    // state machine living in the UI -- the thing owning this in core prevents.
    expect(events[0]?.snapshot.state).toBe(ActivityState.Running);
    expect(events[0]?.snapshot.label).toBe('Indexing');
  });

  it('should stay silent for a transition that was ignored', () => {
    const service = new ActivityService();
    const seen: string[] = [];
    service.subscribe((event) => void seen.push(event.type));

    service.cancel();
    service.progress({ completed: 1 });

    expect(seen).toEqual([]);
  });

  it('should stop notifying a listener once unsubscribed', () => {
    const service = new ActivityService();
    const seen: string[] = [];
    const unsubscribe = service.subscribe((event) => void seen.push(event.type));

    service.start({ label: 'Indexing' });
    unsubscribe();
    service.finish();

    expect(seen).toEqual([ActivityEvent.STARTED]);
  });

  it('should keep other listeners subscribed when one unsubscribes', () => {
    const service = new ActivityService();
    const kept: string[] = [];
    const dropped: string[] = [];
    const unsubscribe = service.subscribe((event) => void dropped.push(event.type));
    service.subscribe((event) => void kept.push(event.type));

    unsubscribe();
    service.start({ label: 'Indexing' });

    expect(dropped).toEqual([]);
    expect(kept).toEqual([ActivityEvent.STARTED]);
  });
});
