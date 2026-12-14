import { describe, expect, it } from 'vitest';
import { ActivityState } from '@eywaria-tpl-tauri/core';
/*
  Reached by path rather than through `@eywaria-tpl-tauri/app`.

  The app package exports one entry point and `activityPresentation.ts` is not
  on it, so there is no specifier that names this module. The import below is
  the honest description of that: this suite is testing an internal of the
  package next door. Adding the export there would let it read
  `from '@eywaria-tpl-tauri/app'` like the host suites do.
*/
import { activityLabel } from '@eywaria-tpl-tauri/app';

describe('activityLabel', () => {
  it('should word each state the way the product says it', () => {
    expect(activityLabel(ActivityState.Idle)).toBe('Idle');
    expect(activityLabel(ActivityState.Running)).toBe('Running');
    expect(activityLabel(ActivityState.Cancelled)).toBe('Cancelled');
    expect(activityLabel(ActivityState.Finished)).toBe('Finished');
  });

  it('should carry a label for every state core defines, including the forgotten one', () => {
    // Cancelled is the state a presentation map is written without: three
    // states feel like the whole lifecycle until a reader stops a run. Driving
    // the loop off `ActivityState` itself means a fifth state added to core
    // fails here rather than rendering `undefined` on the page.
    for (const state of Object.values(ActivityState)) {
      expect(activityLabel(state)).toMatch(/\S/);
    }
  });

  it('should not report an abandoned run in the words of a completed one', () => {
    expect(activityLabel(ActivityState.Cancelled)).not.toBe(activityLabel(ActivityState.Finished));
  });

  it('should give every state a distinct label', () => {
    const labels = Object.values(ActivityState).map(activityLabel);

    expect(new Set(labels).size).toBe(labels.length);
  });
});
