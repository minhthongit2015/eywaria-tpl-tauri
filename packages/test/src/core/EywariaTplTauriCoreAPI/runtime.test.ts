import { describe, expect, it } from 'vitest';
import { RuntimeSurface, eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';

/**
 * Vitest isolates each test file in its own module graph, so declaring on the
 * shared instance here does not leak into the other core suites.
 */
describe('eywariaTplTauriCoreAPI.runtime', () => {
  it('should be undeclared before any delivery boots', () => {
    expect(eywariaTplTauriCoreAPI.runtime.surface()).toBe(RuntimeSurface.Unknown);
    expect(eywariaTplTauriCoreAPI.runtime.describe().declared).toBe(false);
  });

  it('should remember the delivery that declared itself', () => {
    eywariaTplTauriCoreAPI.runtime.declare(RuntimeSurface.DesktopShell);

    expect(eywariaTplTauriCoreAPI.runtime.surface()).toBe(RuntimeSurface.DesktopShell);
    expect(eywariaTplTauriCoreAPI.runtime.isDesktopShell()).toBe(true);
  });

  it('should refuse a second, contradicting delivery in the same process', () => {
    eywariaTplTauriCoreAPI.runtime.declare(RuntimeSurface.DesktopShell);

    expect(() => eywariaTplTauriCoreAPI.runtime.declare(RuntimeSurface.Browser)).toThrow(
      /already declared/,
    );
  });
});
