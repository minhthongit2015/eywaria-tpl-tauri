import { describe, expect, it, vi } from 'vitest';

/**
 * The drift this file exists to catch: an address that is reachable by URL but
 * absent from the navigation, or pinned to the bottom bar under a path the
 * route table no longer spells that way.
 *
 * `createAppComposite` derives the nav list from the route table's `label`s, so
 * the two cannot disagree *structurally* - but a route with no `label` is
 * mounted and omitted from the nav on purpose, which is the right shape for a
 * detail route and the wrong shape for a destination. Nothing but a test can
 * tell those two apart, so the composite factory is stubbed here and the
 * options `app.tsx` passes it are inspected directly.
 */
interface CapturedRoute {
  readonly path: string;
  readonly label?: string;
  readonly section?: string;
  readonly icon?: unknown;
  readonly component?: unknown;
}

interface CapturedOptions {
  readonly routes: readonly CapturedRoute[];
  readonly bottomNavigationIds?: readonly string[];
  readonly notFound?: unknown;
  readonly layout?: string;
}

const compositeMocks = vi.hoisted(() => ({
  /*
    The signature is declared on `vi.fn`'s type parameter, not on the
    implementation.

    Both halves are load-bearing. `mock.calls` is typed from the signature, so
    dropping the parameter entirely leaves an empty tuple and indexing `[0]`
    stops type-checking. Naming it in the implementation instead gives the
    linter an unused binding to report, and this project configures no
    underscore ignore pattern. Declaring the type and taking no argument
    satisfies both: the recorded call is typed, and nothing is bound.
  */
  createAppComposite: vi.fn<(options: CapturedOptions) => () => null>(() => () => null),
}));

vi.mock('@eywaria-libs/ui-prebuilt/infrastructure', () => ({
  createAppComposite: compositeMocks.createAppComposite,
}));

// Imported after the mock is registered, because `app.tsx` calls the factory
// while its module body evaluates.
const { ACCOUNT_ROUTE_PATH, APP_ROUTES } = await import('@eywaria-tpl-tauri/app');

const options = compositeMocks.createAppComposite.mock.calls[0]?.[0] as CapturedOptions;

describe('APP_ROUTES against the navigation the app declares', () => {
  const declared = Object.values(APP_ROUTES);
  // The shared account pages are the one route that is not a destination: no label, no icon, no tab.
  const destinations = options.routes.filter((route) => route.path !== ACCOUNT_ROUTE_PATH);

  it('should build the frame from the shared composite exactly once', () => {
    expect(compositeMocks.createAppComposite).toHaveBeenCalledTimes(1);
    expect(options).toBeDefined();
  });

  it('should mount every address the route table names', () => {
    const mounted = destinations.map((route) => route.path);

    expect([...mounted].sort()).toEqual([...declared].sort());
  });

  it('should mount the shared account pages once, as a route and not as a destination', () => {
    const account = options.routes.filter((route) => route.path === ACCOUNT_ROUTE_PATH);

    expect(account).toHaveLength(1);
    expect(account[0]?.label).toBeUndefined();
  });

  it('should not mount a path that was written out by hand instead of named', () => {
    for (const route of destinations) {
      expect(declared).toContain(route.path);
    }
  });

  it('should give every mounted address a place in the navigation', () => {
    // A destination with no label is reachable only by typing its URL. Every
    // route in this product is a destination, so a missing label here is the
    // drift, not a deliberate detail route.
    const unlabelled = destinations.filter((route) => !route.label?.trim());

    expect(unlabelled.map((route) => route.path)).toEqual([]);
  });

  it('should give every navigation entry an icon, since two shells render icon-only', () => {
    const withoutIcon = destinations.filter((route) => !route.icon);

    expect(withoutIcon.map((route) => route.path)).toEqual([]);
  });

  it('should point every route at a lazily loaded page', () => {
    for (const route of options.routes) {
      expect(typeof route.component).toBe('function');
    }
  });

  it('should pin only real addresses to the bottom bar', () => {
    const pinned = options.bottomNavigationIds ?? [];

    for (const id of pinned) {
      expect(declared).toContain(id);
    }
  });

  it('should keep the bottom bar within the five slots it has', () => {
    expect((options.bottomNavigationIds ?? []).length).toBeLessThanOrEqual(5);
  });

  it('should not pin the same destination to the bottom bar twice', () => {
    const pinned = options.bottomNavigationIds ?? [];

    expect(new Set(pinned).size).toBe(pinned.length);
  });

  it('should answer a stale or mistyped URL rather than rendering an empty frame', () => {
    expect(typeof options.notFound).toBe('function');
  });

  it('should use the responsive shell, since the same pages ship to a browser tab', () => {
    // A desktop window resizes down to a phone's width and `packages/web`
    // renders these very pages, so a desktop-only frame would ship two broken
    // surfaces from one decision.
    expect(options.layout).toBe('responsive');
  });
});
