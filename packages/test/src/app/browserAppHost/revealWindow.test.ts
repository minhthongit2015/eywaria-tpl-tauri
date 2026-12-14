import { describe, expect, it } from 'vitest';
import { browserAppHost } from '@eywaria-tpl-tauri/app';

/**
 * The documented no-op. `mountApp` calls this from a `requestAnimationFrame`
 * after the first paint and warns on rejection, so a browser host that threw
 * "unsupported" here would print a warning on every single page load for a
 * capability nobody asked for. Absence of a window is not a failure.
 */
describe('browserAppHost.revealWindow', () => {
  it('should resolve, because a tab is already visible', async () => {
    await expect(browserAppHost.revealWindow()).resolves.toBeUndefined();
  });

  it('should not reject, so a browser load logs no shell warning', async () => {
    const rejection = await browserAppHost.revealWindow().then(
      () => null,
      (error: unknown) => error,
    );

    expect(rejection).toBeNull();
  });

  it('should be safe to call more than once', async () => {
    await expect(browserAppHost.revealWindow()).resolves.toBeUndefined();
    await expect(browserAppHost.revealWindow()).resolves.toBeUndefined();
  });
});
