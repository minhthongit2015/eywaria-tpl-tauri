import { describe, expect, it } from 'vitest';
import { RuntimeSurface } from '@eywaria-tpl-tauri/core';
/*
  Reached by path rather than through `@eywaria-tpl-tauri/app`, which does not
  export `runtimePresentation.ts`. See the fuller note in
  `../activityPresentation/activityLabel.test.ts`.
*/
import { surfaceLabel } from '@eywaria-tpl-tauri/app';

describe('surfaceLabel', () => {
  it('should word each declared surface for a reader', () => {
    expect(surfaceLabel(RuntimeSurface.Browser)).toBe('Browser build');
    expect(surfaceLabel(RuntimeSurface.DesktopShell)).toBe('Tauri desktop shell');
  });

  it('should say that nobody has spoken yet, rather than "Unknown"', () => {
    // This is the state a page shows in the window between core loading and the
    // delivery declaring itself. "Unknown" reads as a detection that failed;
    // what actually happened is that nothing has been asked yet.
    const label = surfaceLabel(RuntimeSurface.Unknown);

    expect(label).toBe('No delivery has declared itself');
    expect(label).not.toMatch(/unknown/i);
  });

  it('should carry a label for every surface core defines', () => {
    for (const surface of Object.values(RuntimeSurface)) {
      expect(surfaceLabel(surface)).toMatch(/\S/);
    }
  });

  it('should not let two surfaces read the same on screen', () => {
    const labels = Object.values(RuntimeSurface).map(surfaceLabel);

    expect(new Set(labels).size).toBe(labels.length);
  });
});
