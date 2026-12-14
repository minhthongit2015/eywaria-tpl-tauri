// absolute-path-ok-file: POSIX paths are the text formatPathTail shortens; no file is touched
import { describe, expect, it } from 'vitest';
// Reached by path: see the note in `formatBytes.test.ts`.
import { formatPathTail } from '@eywaria-tpl-tauri/app';

describe('formatPathTail', () => {
  const long = `/home/reader/${'segment/'.repeat(20)}file.txt`;

  it('should leave a path that already fits exactly as it is', () => {
    expect(formatPathTail('/home/reader/notes.txt')).toBe('/home/reader/notes.txt');
  });

  it('should not truncate a path of exactly the maximum length', () => {
    const exact = `/${'a'.repeat(71)}`;

    expect(exact).toHaveLength(72);
    expect(formatPathTail(exact)).toBe(exact);
  });

  it('should truncate one character past the maximum, and no earlier', () => {
    const over = `/${'a'.repeat(72)}`;

    expect(over).toHaveLength(73);
    expect(formatPathTail(over)).not.toBe(over);
  });

  it('should never exceed the budget it was given', () => {
    // The whole point: a progress line that reflows the layout as the walk
    // moves between directories is worse than no progress line.
    expect(formatPathTail(long)).toHaveLength(72);
    expect(formatPathTail(long, 20)).toHaveLength(20);
  });

  it('should keep the end of the path, which is the new information', () => {
    // The leading directories are the ones the reader chose; the trailing ones
    // are what the walk has just reached.
    const shown = formatPathTail(long);

    expect(shown.startsWith('...')).toBe(true);
    expect(shown.endsWith('file.txt')).toBe(true);
    expect(long.endsWith(shown.slice(3))).toBe(true);
  });

  it('should honour a caller-supplied budget', () => {
    expect(formatPathTail('/abcdefghij', 5)).toBe('...ij');
  });

  it('should leave the empty path alone rather than render an ellipsis', () => {
    expect(formatPathTail('')).toBe('');
  });
});
