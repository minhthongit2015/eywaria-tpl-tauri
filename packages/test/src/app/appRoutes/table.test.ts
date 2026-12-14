import { describe, expect, it } from 'vitest';
import { APP_ROUTES } from '@eywaria-tpl-tauri/app';

/**
 * `APP_ROUTES` is the one place a path is written down, so everything that
 * reads a path - the route table, every `href`, the bottom bar - reads the same
 * string. These are the properties that make that claim worth anything: the
 * table has to be immutable, unambiguous, and shaped like the paths the router
 * will actually be asked to match.
 */
describe('APP_ROUTES', () => {
  const paths = Object.values(APP_ROUTES);

  it('should be frozen, so a page cannot rewrite an address at runtime', () => {
    expect(Object.isFrozen(APP_ROUTES)).toBe(true);
  });

  it('should name every address absolutely', () => {
    for (const path of paths) {
      expect(path.startsWith('/')).toBe(true);
    }
  });

  it('should have exactly one root, and it should be the overview', () => {
    expect(paths.filter((path) => path === '/')).toHaveLength(1);
    expect(APP_ROUTES.overview).toBe('/');
  });

  it('should not point two names at one address', () => {
    // Two keys sharing a path is how a "renamed" route quietly keeps working
    // from one page and silently 404s from another after the duplicate is
    // cleaned up.
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('should not carry a trailing slash on anything but the root', () => {
    for (const path of paths.filter((candidate) => candidate !== '/')) {
      expect(path.endsWith('/')).toBe(false);
    }
  });

  it('should carry no whitespace or query fragment in an address', () => {
    for (const path of paths) {
      expect(path).not.toMatch(/[\s?#]/);
    }
  });
});
