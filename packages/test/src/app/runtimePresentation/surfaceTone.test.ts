import { describe, expect, it } from 'vitest';
import { RuntimeSurface } from '@eywaria-tpl-tauri/core';
// Reached by path: see the note in `surfaceLabel.test.ts`.
import { surfaceTone } from '@eywaria-tpl-tauri/app';

describe('surfaceTone', () => {
  it('should give each surface the tone this product chose for it', () => {
    expect(surfaceTone(RuntimeSurface.Unknown)).toBe('neutral');
    expect(surfaceTone(RuntimeSurface.Browser)).toBe('info');
    expect(surfaceTone(RuntimeSurface.DesktopShell)).toBe('success');
  });

  it('should present an undeclared runtime as a fact, not as a fault', () => {
    // `Unknown` is the honest starting value of a correctly working core. A
    // red or amber mark here would send a reader hunting for a broken build.
    const tone = surfaceTone(RuntimeSurface.Unknown);

    expect(tone).not.toBe('error');
    expect(tone).not.toBe('warning');
    expect(tone).not.toBe('danger');
  });

  it('should carry a tone for every surface core defines', () => {
    for (const surface of Object.values(RuntimeSurface)) {
      expect(surfaceTone(surface)).toMatch(/\S/);
    }
  });

  it('should distinguish a declared delivery from an undeclared one', () => {
    expect(surfaceTone(RuntimeSurface.Browser)).not.toBe(surfaceTone(RuntimeSurface.Unknown));
    expect(surfaceTone(RuntimeSurface.DesktopShell)).not.toBe(surfaceTone(RuntimeSurface.Unknown));
  });
});
