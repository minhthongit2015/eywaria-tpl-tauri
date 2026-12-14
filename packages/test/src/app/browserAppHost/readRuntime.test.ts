import { describe, expect, it } from 'vitest';
import { browserAppHost } from '@eywaria-tpl-tauri/app';

/**
 * The browser host exists to be honest about a tab's limits, and this is where
 * that is worth the most: a page renders these six fields, and every one of
 * them a tab cannot answer must arrive as `null` rather than as `''`, `'0'` or
 * a plausible-looking guess. "Unknown" and "none" need opposite fixes, and a
 * reader shown an invented value cannot tell it apart from a measured one.
 */
describe('browserAppHost.readRuntime', () => {
  it('should report the one fact a tab genuinely knows about itself', async () => {
    const runtime = await browserAppHost.readRuntime();

    expect(runtime.delivery).toBe('browser');
    expect(runtime.shellName).toBe('Browser');
  });

  it('should answer null for every field a tab cannot see', async () => {
    const runtime = await browserAppHost.readRuntime();

    expect(runtime.shellVersion).toBeNull();
    expect(runtime.osName).toBeNull();
    expect(runtime.osVersion).toBeNull();
    expect(runtime.appVersion).toBeNull();
  });

  it('should never substitute an empty string for an unanswerable field', async () => {
    // The failure this guards is a silent one: `''` renders as a blank cell,
    // which is exactly what "the value is genuinely empty" also renders as.
    const runtime = await browserAppHost.readRuntime();

    expect([
      runtime.shellVersion,
      runtime.osName,
      runtime.osVersion,
      runtime.appVersion,
    ]).not.toContain('');
  });

  it('should not read the user agent to guess an operating system', async () => {
    // jsdom supplies a user agent, so a host that sniffed one would answer here
    // with something that looks like a real reading.
    const runtime = await browserAppHost.readRuntime();

    expect(runtime.osName).toBeNull();
    expect(runtime.osVersion).toBeNull();
  });

  it('should give the same answer every time, having no state to drift', async () => {
    const first = await browserAppHost.readRuntime();
    const second = await browserAppHost.readRuntime();

    expect(second).toEqual(first);
  });
});
