import { describe, expect, it } from 'vitest';
// Reached by path: see the note in `formatBytes.test.ts`.
import { formatCount } from '@eywaria-tpl-tauri/app';

/**
 * Asserted on structure rather than on literal separators. `Intl.NumberFormat`
 * with no locale follows whichever locale the machine running the suite is set
 * to, so a test expecting `1,234,567` would pass in CI and fail on a German
 * laptop for a reason that has nothing to do with this product.
 */
describe('formatCount', () => {
  it('should leave a small count alone', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(7)).toBe('7');
  });

  it('should group a long count so it is readable at a glance', () => {
    const formatted = formatCount(1_234_567);

    expect(formatted.length).toBeGreaterThan('1234567'.length);
  });

  it('should not lose or reorder a single digit while grouping', () => {
    // The failure worth catching: a formatter that truncates, rounds or
    // abbreviates turns a file count into a different file count.
    expect(formatCount(1_234_567).replace(/\D/g, '')).toBe('1234567');
    expect(formatCount(999_999).replace(/\D/g, '')).toBe('999999');
  });

  it('should not fall back to exponent notation on a large count', () => {
    expect(formatCount(1_000_000_000)).not.toMatch(/e/i);
  });

  it('should distinguish a negative count from a positive one', () => {
    // Locales disagree on the minus sign, so this asserts the distinction
    // rather than the glyph.
    expect(formatCount(-5)).not.toBe(formatCount(5));
    expect(formatCount(-5).replace(/\D/g, '')).toBe('5');
  });
});
