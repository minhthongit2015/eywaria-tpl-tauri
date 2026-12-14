import { defineConfig } from 'vitest/config';
import solidPlugin from 'vite-plugin-solid';
import { getUiLibraryAliases } from '@eywaria-libs/ui-library/aliases';
import { getUiPrebuiltAliases } from '@eywaria-libs/ui-prebuilt/aliases';

export default defineConfig({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- vite-plugin-solid and Vitest resolve different Vite declaration instances
  plugins: [solidPlugin({ hot: false }) as any],
  /*
    The one setting without which every suite that touches the UI system dies.

    `solid-js/store` and `solid-js` must come from the same build. Vitest
    externalises `solid-js` and lets Node resolve it, and Node applies its own
    export conditions - landing on the production build - while the store, which
    arrives through Vite, gets the `development` one. The dev store then calls
    `DEV.registerGraph`, `DEV` is undefined in the production build, and the
    failure surfaces as `Cannot read properties of undefined (reading
    'registerGraph')` inside `ui-library`'s Sonner module. It names a library
    this project does not import directly and a symbol nobody wrote, so it reads
    as a broken dependency rather than as a resolution mismatch.

    It has to be `ssr.resolve.conditions`, not `resolve.conditions`: the latter
    governs what Vite transforms, and the packages involved here are the ones it
    hands to Node instead. Setting only the plain one changes nothing.
  */
  ssr: { resolve: { conditions: ['development', 'browser'] } },
  resolve: {
    dedupe: ['solid-js'],
    // The same aliases every Eywarian delivery's Vite config installs. Without
    // them the UI system's internal `@engine/*`, `@system/*` and `@utils/*`
    // specifiers do not resolve, and the only way to import anything at all from
    // `@eywaria-tpl-tauri/app` would be to stub the UI libraries -- and a
    // stubbed UI system cannot verify anything about what the product renders.
    alias: {
      ...getUiLibraryAliases(),
      ...getUiPrebuiltAliases(),
    },
  },
  test: {
    // jsdom, not node, since `packages/app` came into scope. That package
    // exports one entry point, its index re-exports `.tsx` modules, and the UI
    // system it pulls in touches `document` while it loads -- so importing even
    // a pure helper from it needs a DOM and the SolidJS transform above.
    //
    // The core, eywarian and client suites remain renderer-independent by
    // construction, and that is still the rule for them: one of those reaching
    // for a DOM is a sign product behaviour has leaked into the presentation
    // layer, whether or not the environment happens to provide one.
    /*
      `@testing-library/jest-dom` is a dependency of this package because
      `vite-plugin-solid` injects it, not because anything here imports it.

      The plugin's `config` hook appends `@testing-library/jest-dom/vitest` to
      `test.setupFiles` whenever it detects a test run, and does not declare the
      package itself. Without it every suite in this package fails identically,
      before any transform, with `Cannot find module` naming a path inside this
      directory - which reads as a broken import in a test rather than as a
      missing dependency of a plugin. Setting `setupFiles: []` here does not
      help: the plugin's config is merged after this one.

      It is also what a component test would reach for first, so it is not dead
      weight - it is just arriving before its first caller.
    */
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    server: {
      deps: {
        // These workspace packages are consumed as TypeScript source through
        // their `development` export condition, so Vitest has to transform them
        // rather than hand them to Node's ESM loader.
        inline: [/@solidjs\/router/, /solid-icons/, /@eywaria-libs\//],
      },
    },
  },
});
