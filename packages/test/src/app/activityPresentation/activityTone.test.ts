import { describe, expect, it } from 'vitest';
import { ActivityState } from '@eywaria-tpl-tauri/core';
// Reached by path: see the note in `activityLabel.test.ts`.
import { activityTone } from '@eywaria-tpl-tauri/app';

describe('activityTone', () => {
  it('should give each state the tone this product chose for it', () => {
    expect(activityTone(ActivityState.Idle)).toBe('neutral');
    expect(activityTone(ActivityState.Running)).toBe('info');
    expect(activityTone(ActivityState.Cancelled)).toBe('warning');
    expect(activityTone(ActivityState.Finished)).toBe('success');
  });

  it('should not colour a cancelled run as a successful one', () => {
    // The whole reason core keeps `Cancelled` and `Finished` apart. A green
    // mark over an abandoned walk reports a total that was never completed.
    expect(activityTone(ActivityState.Cancelled)).not.toBe('success');
  });

  it('should not colour an idle app as though something were happening', () => {
    expect(activityTone(ActivityState.Idle)).not.toBe(activityTone(ActivityState.Running));
  });

  it('should carry a tone for every state core defines', () => {
    for (const state of Object.values(ActivityState)) {
      expect(activityTone(state)).toMatch(/\S/);
    }
  });
});
