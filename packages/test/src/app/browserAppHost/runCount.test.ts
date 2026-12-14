// absolute-path-ok-file: folder paths are the opaque text a browser host reports back; no file is touched
import { describe, expect, it, vi } from 'vitest';
import { browserAppHost, UnsupportedInShellError } from '@eywaria-tpl-tauri/app';

/**
 * The other half of the honesty contract. `readRuntime` says `null` for what a
 * tab cannot know; this says *loudly* what a tab cannot do. A walk over a
 * directory tree is the capability the port exists for, so a browser host that
 * quietly resolved with `files: 0` would hand the reader a total that is
 * indistinguishable from a real empty folder.
 */
describe('browserAppHost.runCount', () => {
  it('should reject rather than resolve with a fabricated zero count', async () => {
    const run = browserAppHost.runCount('/home/reader/projects', () => undefined);

    await expect(run.done).rejects.toBeInstanceOf(UnsupportedInShellError);
  });

  it('should name the root it was asked about, so the message identifies the request', async () => {
    const run = browserAppHost.runCount('/home/reader/projects', () => undefined);

    await expect(run.done).rejects.toThrow('/home/reader/projects');
  });

  it('should point the reader at the delivery that can do it', async () => {
    const run = browserAppHost.runCount('/tmp', () => undefined);

    await expect(run.done).rejects.toThrow(/desktop delivery/i);
  });

  it('should still say something sensible when handed no root at all', async () => {
    const run = browserAppHost.runCount('', () => undefined);

    await expect(run.done).rejects.toThrow(/the filesystem/);
  });

  it('should never report progress it did not observe', async () => {
    const onProgress = vi.fn();

    const run = browserAppHost.runCount('/tmp', onProgress);
    await expect(run.done).rejects.toBeInstanceOf(UnsupportedInShellError);

    expect(onProgress).not.toHaveBeenCalled();
  });

  it('should expose a cancel that is synchronous, silent and idempotent', async () => {
    const run = browserAppHost.runCount('/tmp', () => undefined);
    const settled = expect(run.done).rejects.toBeInstanceOf(UnsupportedInShellError);

    // Synchronous and returning nothing on purpose: a cancel a caller has to
    // await cannot be wired to a Solid cleanup handler, which is where it is
    // needed most.
    expect(run.cancel()).toBeUndefined();
    expect(() => {
      run.cancel();
      run.cancel();
    }).not.toThrow();

    await settled;
  });
});
