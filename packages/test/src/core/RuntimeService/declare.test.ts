import { describe, expect, it } from 'vitest';
import { RuntimeService, RuntimeSurface } from '@eywaria-tpl-tauri/core';

describe('RuntimeService.declare', () => {
  it('should start undeclared rather than guessing which delivery is running', () => {
    const service = new RuntimeService();

    expect(service.surface()).toBe(RuntimeSurface.Unknown);
    expect(service.isDesktopShell()).toBe(false);
  });

  it('should record the surface the delivery reports', () => {
    const service = new RuntimeService();

    expect(service.declare(RuntimeSurface.DesktopShell)).toEqual({
      surface: RuntimeSurface.DesktopShell,
      declared: true,
      desktopShell: true,
    });
  });

  it('should keep the browser delivery out of desktop-only code paths', () => {
    const service = new RuntimeService();

    service.declare(RuntimeSurface.Browser);

    expect(service.isDesktopShell()).toBe(false);
  });

  it('should accept an identical redeclaration so a hot reload is harmless', () => {
    const service = new RuntimeService();
    service.declare(RuntimeSurface.Browser);

    expect(() => service.declare(RuntimeSurface.Browser)).not.toThrow();
    expect(service.surface()).toBe(RuntimeSurface.Browser);
  });

  it('should refuse a conflicting redeclaration instead of taking the last writer', () => {
    const service = new RuntimeService();
    service.declare(RuntimeSurface.Browser);

    expect(() => service.declare(RuntimeSurface.DesktopShell)).toThrow(/already declared/);
    expect(service.surface()).toBe(RuntimeSurface.Browser);
  });

  it('should refuse "unknown" as a declaration, since it is the absence of one', () => {
    const service = new RuntimeService();

    expect(() => service.declare(RuntimeSurface.Unknown)).toThrow(/concrete surface/);
    expect(service.describe().declared).toBe(false);
  });
});
