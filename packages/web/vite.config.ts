import { defineEywarianViteConfig } from '@eywaria-libs/eywarian-vite';

/**
 * The browser delivery's build.
 *
 * Everything that is the same in every Eywarian delivery - the SolidJS plugin,
 * the reactive-runtime dedupe, the workspace library aliases, the pre-bundling
 * set and the icons optimizer - comes from the shared config. What is left is
 * two lines, and that is the point: this delivery is a browser tab, so it
 * needs none of the corrections the Tauri delivery beside it makes.
 *
 * No `base`: a browser serves the bundle from a web root and absolute
 * `/assets/...` paths are correct there. No `build.target` override either -
 * the shared `es2022` is what a current browser wants, and the desktop
 * delivery's per-platform target would only narrow it.
 *
 * 4390: the first port in this template's reserved block (`ports.json` at the
 * container root reserves 4390-4399), beside the Tauri delivery's 4391 - which
 * a developer routinely runs at the same time as this one. Picking a number
 * per package is what left the old 3200 claimed by four separate things.
 * Opened automatically, because here the browser *is* the target.
 */
export default defineEywarianViteConfig({
  port: 4390,
  open: true,
});
