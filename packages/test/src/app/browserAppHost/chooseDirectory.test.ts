import { describe, expect, it } from 'vitest';
import { browserAppHost, UnsupportedInShellError } from '@eywaria-tpl-tauri/app';

/**
 * A browser has no native folder picker, and the port deliberately routes that
 * through the same channel as "the reader dismissed the picker": `null`. The
 * caller already knows which delivery is running, so a second "unsupported"
 * signal would only be a second way to say what `ShellRuntime.delivery` says.
 */
describe('browserAppHost.chooseDirectory', () => {
  it('should resolve to null rather than reject when there is no picker', async () => {
    await expect(browserAppHost.chooseDirectory()).resolves.toBeNull();
  });

  it('should not raise UnsupportedInShellError for a value it can express as null', async () => {
    // A rejection here would force every page that offers a folder to branch on
    // the delivery before it dares call the port -- which is the branching the
    // port exists to remove.
    const outcome = await browserAppHost.chooseDirectory().catch((error: unknown) => error);

    expect(outcome).not.toBeInstanceOf(UnsupportedInShellError);
    expect(outcome).toBeNull();
  });

  it('should never invent a path', async () => {
    const chosen = await browserAppHost.chooseDirectory();

    expect(chosen).not.toBe('');
    expect(typeof chosen).not.toBe('string');
  });

  it('should stay callable, so a retry button is harmless', async () => {
    await expect(browserAppHost.chooseDirectory()).resolves.toBeNull();
    await expect(browserAppHost.chooseDirectory()).resolves.toBeNull();
  });
});
