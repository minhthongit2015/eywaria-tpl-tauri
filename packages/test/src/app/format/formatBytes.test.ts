import { describe, expect, it } from 'vitest';
/*
  Reached by path rather than through `@eywaria-tpl-tauri/app`, which does not
  export `format.ts`. See the fuller note in
  `../activityPresentation/activityLabel.test.ts`.
*/
import { formatBytes } from '@eywaria-tpl-tauri/app';

/**
 * A formatter, not a decision. What is worth pinning is therefore the
 * boundaries - the point where the unit changes, the point where the decimal
 * disappears, the point where the input is not a measurement at all - because
 * those are the places a rewrite silently changes what a reader is told.
 */
describe('formatBytes', () => {
  it('should show small sizes in whole bytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1)).toBe('1 B');
    expect(formatBytes(1023)).toBe('1023 B');
  });

  it('should change unit at 1024, matching the file managers beside it', () => {
    // Base 1024 rather than the SI definition, deliberately: a reader comparing
    // this figure against Explorer or Finder has to get the same answer.
    expect(formatBytes(1000)).toBe('1000 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    /*
      A fractional count just under the threshold carries into the next unit
      rather than printing as the threshold itself.

      This was briefly wrong: rounding to a whole byte AFTER testing `< 1024`
      let 1023.5 pass the test as itself and then render as `1024 B` - a
      quantity that is a kilobyte, written in the unit below it.
    */
    expect(formatBytes(1023.5)).toBe('1.0 KB');
  });

  it('should drop the decimal once three digits are already on screen', () => {
    expect(formatBytes(1024 * 99.5)).toBe('99.5 KB');
    expect(formatBytes(1024 * 100)).toBe('100 KB');
  });

  it('should climb through every unit it knows', () => {
    expect(formatBytes(1024 ** 2)).toBe('1.0 MB');
    expect(formatBytes(1024 ** 3)).toBe('1.0 GB');
    expect(formatBytes(1024 ** 4)).toBe('1.0 TB');
  });

  it('should stay in terabytes rather than run off the end of the unit table', () => {
    // The loop stops at the last known unit; without that guard this reads
    // `1.0 undefined`.
    expect(formatBytes(1024 ** 5)).toBe('1024 TB');
  });

  it('should say "unknown" for anything that is not a measurable size', () => {
    // Not "0 B": a zero-byte folder and an unreadable one need opposite
    // reactions from the reader.
    expect(formatBytes(-1)).toBe('unknown');
    expect(formatBytes(Number.NaN)).toBe('unknown');
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe('unknown');
    expect(formatBytes(Number.NEGATIVE_INFINITY)).toBe('unknown');
  });
});
