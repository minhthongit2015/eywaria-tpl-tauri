import { defineEywarianViteConfig } from '@eywaria-libs/eywarian-vite';
import { mergeConfig, type UserConfig } from 'vite';

/**
 * The Tauri delivery's build.
 *
 * Everything that is the same in every Eywarian delivery - the SolidJS plugin,
 * the reactive-runtime dedupe, the workspace library aliases, the pre-bundling
 * set and the icons optimizer - comes from the shared config. Only what is
 * genuinely this delivery's is written here.
 *
 * `base: './'` because a Tauri window does not serve the bundle from a web
 * root: it loads it from the app's own origin (`tauri://localhost`, or
 * `http://tauri.localhost` on Windows). Absolute `/assets/...` paths resolve to
 * nothing there, and the failure is a white window with no console error to
 * explain it.
 *
 * 4391: the second port in this template's reserved block (`ports.json` at the
 * container root reserves 4390-4399), beside the browser delivery's 4390 -
 * which a developer routinely runs at the same time as this one. The number
 * also appears as `devUrl` in src-tauri/tauri.conf.json and inside both CSP
 * strings there; change it in all three or the shell loads nothing. 4392 in
 * the same block is reserved for a Node inspector attached to this Vite
 * process (`pnpm dev -- --inspect=4392` reaches it through the launcher).
 *
 * No browser tab is opened: the window Tauri creates is the target, and a
 * second copy of the app in Chrome answering on the same dev server is how a
 * change gets verified in the wrong place.
 */
const shared = defineEywarianViteConfig({
  base: './',
  port: 4391,
  open: false,
});

/**
 * The four settings a Tauri delivery needs that the shared helper does not
 * set, plus one the CSP forces.
 *
 * They are here rather than in `@eywaria-libs/eywarian-vite` because every one
 * of them is about *Tauri*, and the helper is shared with browser and
 * Capacitor deliveries that would be worse for having them. Merged rather than
 * spread: `mergeConfig` combines the nested `server` and `build` objects
 * instead of replacing them, and a spread would silently drop the shared
 * `strictPort`, `sourcemap` and `outDir`.
 */
const tauriSpecific: UserConfig = {
  /*
   * Vite clears the terminal when it starts, which erases the Rust compiler
   * output that `tauri dev` printed immediately before it - including the
   * errors from a build that failed.
   */
  clearScreen: false,

  /*
   * `TAURI_ENV_*` is how the shell tells the frontend build what it is
   * building for. Without the prefix these are invisible to `import.meta.env`,
   * and the platform-conditional `build.target` below reads them from
   * `process.env` at config time - which works whether or not this line is
   * here, and is exactly why the omission is easy to miss until an app tries
   * to read one at runtime.
   *
   * `VITE_` is listed explicitly because naming any prefix replaces the
   * default rather than adding to it.
   */
  envPrefix: ['VITE_', 'TAURI_ENV_'],

  server: {
    watch: {
      /*
       * `src-tauri/` is Cargo's territory. Vite watching it means every
       * `cargo build` writes tens of thousands of files under `target/` and
       * each one is a change event; the dev server spends its time reloading,
       * and on Windows it eventually exhausts the watcher handles and stops
       * noticing real edits. `tauri dev` already watches the Rust sources and
       * rebuilds them itself.
       */
      ignored: ['**/src-tauri/**'],
    },
  },

  build: {
    /*
     * One known webview per platform, instead of a lowest common denominator.
     *
     * Windows is WebView2, which is evergreen Chromium; macOS and Linux are
     * WKWebView and WebKitGTK. Their floor is Safari 15, not the oldest OS
     * Tauri v2 runs on: this bundle carries Eywaria's transport, whose message
     * protection counts a 96-bit nonce in BigInt and writes it with
     * `DataView.setBigUint64` (Safari 15). Below that it cannot run at all, and
     * a lower target only made the build report BigInt literals it cannot
     * lower (TOLERATED_TRANSFORM). `TAURI_ENV_PLATFORM` is set by the CLI when
     * it runs `beforeBuildCommand`; a plain `pnpm build` outside the CLI has no
     * value for it and takes the conservative branch, which is the right way
     * round.
     */
    target: process.env['TAURI_ENV_PLATFORM'] === 'windows' ? 'chrome105' : 'safari15',

    /*
     * Not one of the four, and not optional either: Vite emits its
     * module-preload polyfill as an **inline** `<script>` in the built
     * index.html, and the shell serves that document under `script-src
     * 'self'`. The polyfill is blocked, the browser logs a CSP violation, and
     * every webview Tauri v2 supports has had native `modulepreload` for
     * years - so the polyfill was doing nothing except breaking the page.
     */
    modulePreload: { polyfill: false },
  },
};

export default mergeConfig(shared, tauriSpecific);
