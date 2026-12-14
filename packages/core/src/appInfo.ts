/**
 * How this product identifies itself, in one place.
 *
 * `EYWARIA_TPL_TAURI_ID` is written as a plain literal equal to this workspace's root
 * package name on purpose. The scaffolder has no placeholder tokens: it rewrites
 * the exact string `eywaria-tpl-tauri` across every generated text file, so a
 * project created from this template gets its own id here for free. A
 * template-specific literal such as `tauri-desktop-app` would survive that
 * rewrite untouched, and the Eywaria server keys eywarians in one global
 * namespace by this id -- the second app to connect under a duplicate id is
 * silently bound to the first app's entity, its API and task handler are never
 * installed, and every task addressed to that id reaches the wrong app. Nothing
 * throws, so both sides look connected.
 *
 * This template makes that collision routine rather than rare: the web delivery
 * and the desktop shell are two clients of one product, and during development
 * both are commonly running at once.
 */
export const EYWARIA_TPL_TAURI_ID = 'eywaria-tpl-tauri';

/**
 * The human-readable name, derived from the id rather than written beside it.
 *
 * The scaffolder rewrites only exact package-name strings, so a literal here
 * would survive generation untouched and every project created from this
 * template would title its window "Tauri App Template". The instruction to
 * "rename it by hand" is the kind nobody performs, and the result is visible on
 * the first screen.
 *
 * Deriving it means a generated project reads correctly with no edit at all.
 * Replace this with a literal once the product has a real name that is not just
 * its package name -- that is an edit worth making, unlike a correction.
 */
function titleCase(id: string): string {
  return id
    .split('-')
    .filter((part) => part.length > 0)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join(' ');
}

export const EYWARIA_TPL_TAURI_NAME = titleCase(EYWARIA_TPL_TAURI_ID);

export const EYWARIA_TPL_TAURI_DESCRIPTION =
  'One product surface delivered twice: as a browser build and as a Tauri desktop shell, ' +
  'registered with the Eywaria server as a single eywarian.';

/**
 * Kept in step with the root `package.json` version by hand.
 *
 * Importing that file instead is not an option worth taking: it sits outside
 * this package's `rootDir`, and reading it at runtime would put a Node file read
 * in the middle of a browser bundle.
 */
export const EYWARIA_TPL_TAURI_VERSION = '1.0.0';
