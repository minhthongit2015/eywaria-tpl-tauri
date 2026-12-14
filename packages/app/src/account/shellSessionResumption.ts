import type { BrowserAccountsSessionResumption } from '@eywaria/eywaria-client-solidjs';
import { secureStoreOfShell } from './secureStoreOfShell.js';

/** The origins this app's Tauri webview is served from (the ones `eywaria.registration.json` lists for it). */
const SHELL_ORIGINS: ReadonlySet<string> = new Set([
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
]);

/**
 * What the account mount is given so that a person stays signed in across a relaunch: the shell's secure
 * store, in the Tauri webview only. A browser tab has the session cookie (a page of this app served by
 * a host of its own, with a registered origin, is no different from any web app), so it gets nothing and
 * behaves as it always has. `origin` is the page's, and only a test passes another.
 */
export function shellSessionResumption(
  origin: string | undefined = globalThis.location?.origin,
): BrowserAccountsSessionResumption | undefined {
  return origin !== undefined && SHELL_ORIGINS.has(origin)
    ? { store: secureStoreOfShell }
    : undefined;
}
