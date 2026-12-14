import { describe, expect, it } from 'vitest';
import { RuntimeService, RuntimeSurface } from '@eywaria-tpl-tauri/core';

describe('RuntimeService.describe', () => {
  it('should report an undeclared runtime without claiming a surface', () => {
    expect(new RuntimeService().describe()).toEqual({
      surface: RuntimeSurface.Unknown,
      declared: false,
      desktopShell: false,
    });
  });

  it('should survive JSON serialisation with every field intact', () => {
    const service = new RuntimeService();
    service.declare(RuntimeSurface.DesktopShell);

    // The descriptor crosses LiteRPC, which serialises with `JSON.stringify`.
    // A getter-backed or prototype-backed field would vanish here and the peer
    // would read `undefined` rather than fail.
    expect(JSON.parse(JSON.stringify(service.describe()))).toEqual(service.describe());
  });
});
