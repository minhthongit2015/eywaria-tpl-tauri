import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The two host documents, checked against the frame they actually mount.
 *
 * `ResponsiveAppLayout` - what `createAppComposite` builds by default - is not
 * self-contained: its navigation column is `position: sticky` and its content
 * column is `min-height: 100dvh`, so it grows past the viewport and expects an
 * ancestor to scroll. A mount point pinned to one viewport with the overflow
 * hidden therefore makes every screen taller than the window unreachable, and
 * does it silently: no scrollbar appears to show that anything is missing.
 *
 * That shipped. Both documents carried `#app { height: 100%; overflow: hidden }`
 * - a rule copied from the mobile template, where `MobileWebviewFrame` really is
 * a pinned shell with its own inner scroller and the rule is correct. Nothing
 * connected the two decisions, so they drifted apart and the app could not
 * scroll at all.
 *
 * These assertions are that connection. They are deliberately about the text of
 * the stylesheet rather than about rendered layout, because jsdom computes no
 * layout: `scrollHeight` is always 0 there, so a real scroll test would pass on
 * a clipped page. The rendered behaviour is verified in a browser instead.
 */
describe('app entry documents', () => {
  // Vitest runs with `packages/test` as the working directory. `import.meta.url`
  // is not a file: URL under the jsdom environment, so it cannot be used here.
  const root = resolve(process.cwd(), '../..');

  const documents = [
    ['browser', 'packages/web/index.html'],
    ['desktop', 'packages/desktop/index.html'],
  ] as const;

  /** The `#app { ... }` declaration block, comments stripped. */
  const appRule = (relative: string): string => {
    const html = readFileSync(join(root, relative), 'utf8');
    const start = html.indexOf('#app {');
    expect(start, `${relative} declares no #app rule`).toBeGreaterThan(-1);
    const end = html.indexOf('}', start);
    return html.slice(start, end).replace(/\/\*[\s\S]*?\*\//g, '');
  };

  for (const [name, relative] of documents) {
    describe(`the ${name} delivery`, () => {
      it('should not clip the mount point', () => {
        expect(appRule(relative)).not.toMatch(/overflow:\s*(hidden|clip)/);
      });

      it('should let the mount point scroll', () => {
        expect(appRule(relative)).toMatch(/overflow:\s*auto/);
      });

      it('should keep a definite height, which inner layouts size against', () => {
        // `min-height` would be the tempting relaxation and it breaks the split
        // frames: a child asking for `height: 100%` resolves to nothing under a
        // parent that only declares a minimum.
        expect(appRule(relative)).toMatch(/[^-]height:\s*100%/);
      });
    });
  }

  it('should give both deliveries the same scrolling rule, because it is one frame', () => {
    const [browser, desktop] = documents.map(
      ([, relative]) => /overflow:\s*(\w+)/.exec(appRule(relative))?.[1],
    );

    expect(browser).toBeDefined();
    expect(desktop).toBe(browser);
  });
});
