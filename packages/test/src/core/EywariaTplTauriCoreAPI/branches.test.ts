import { describe, expect, it } from 'vitest';
import { eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';

/**
 * The shape rules the transport imposes, asserted rather than trusted.
 *
 * LiteRPC serialises the published API tree with `JSON.stringify`, which walks
 * own enumerable properties only. A branch that is a class instance therefore
 * arrives at a peer as `{}` with every method gone, and the peer's call resolves
 * to `undefined` instead of throwing -- a failure that looks like a wrong answer
 * rather than a broken connection. These tests fail the moment a branch is
 * replaced by a service instance.
 */
describe('eywariaTplTauriCoreAPI branches', () => {
  const branchNames = ['info', 'runtime', 'activity'] as const;

  it('should expose exactly the declared branches as own enumerable properties', () => {
    expect(Object.keys(eywariaTplTauriCoreAPI).sort()).toEqual([...branchNames].sort());
  });

  it.each(branchNames)('should keep the %s branch a plain object', (name) => {
    expect(Object.getPrototypeOf(eywariaTplTauriCoreAPI[name])).toBe(Object.prototype);
  });

  it('should carry every runtime leaf as an own enumerable function', () => {
    expect(Object.keys(eywariaTplTauriCoreAPI.runtime).sort()).toEqual([
      'declare',
      'describe',
      'isDesktopShell',
      'surface',
    ]);
  });

  it('should carry every activity leaf as an own enumerable function', () => {
    expect(Object.keys(eywariaTplTauriCoreAPI.activity).sort()).toEqual([
      'cancel',
      'finish',
      'progress',
      'reset',
      'snapshot',
      'start',
      'subscribe',
    ]);
  });

  it.each(['runtime', 'activity'] as const)(
    'should hold only callable leaves on the %s branch',
    (name) => {
      for (const leaf of Object.values(eywariaTplTauriCoreAPI[name])) {
        expect(typeof leaf).toBe('function');
      }
    },
  );
});
