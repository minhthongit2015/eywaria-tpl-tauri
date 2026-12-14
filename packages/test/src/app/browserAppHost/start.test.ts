import { describe, expect, it } from 'vitest';
import { browserAppHost } from '@eywaria-tpl-tauri/app';

/**
 * A browser has no window state, menus or tray to wire, so `start` is a no-op -
 * but it must be a no-op that satisfies the contract. `mountApp` calls it
 * unawaited and only logs a warning on failure, so a host that returned
 * `undefined` here would blow up on `.catch` and cost the reader nothing
 * visible - which is precisely how it would go unnoticed.
 */
describe('browserAppHost.start', () => {
  it('should resolve to a handle rather than to nothing', async () => {
    const handle = await browserAppHost.start();

    expect(handle).toBeDefined();
    expect(typeof handle.dispose).toBe('function');
  });

  it('should return a handle whose dispose resolves', async () => {
    const handle = await browserAppHost.start();

    await expect(handle.dispose()).resolves.toBeUndefined();
  });

  it('should tolerate a second dispose, since teardown can run twice', async () => {
    const handle = await browserAppHost.start();

    await handle.dispose();
    await expect(handle.dispose()).resolves.toBeUndefined();
  });

  it('should hand out a fresh handle per start, not one shared instance', async () => {
    const first = await browserAppHost.start();
    const second = await browserAppHost.start();

    expect(second).not.toBe(first);
  });
});
