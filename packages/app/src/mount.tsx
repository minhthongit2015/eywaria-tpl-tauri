import { render } from 'solid-js/web';
import { RuntimeSurface, eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';
import { eywariaTplTauriEywarianDef } from '@eywaria-tpl-tauri/eywarian';
import { AccountsRoot } from './account/index.js';
import { App } from './app.jsx';
import { AppHostProvider } from './host/appHostContext.jsx';
import type { AppHost } from './host/AppHost.js';
import { scheduleWindowReveal } from './reveal/index.js';

/**
 * The element every delivery mounts into.
 *
 * Exported rather than hard-coded twice: the deliveries own their `index.html`,
 * and a template whose markup says `root` while its mount looks for `app` fails
 * at the first paint with a message about a missing element rather than about
 * the disagreement that caused it.
 */
export const APP_ROOT_ID = 'app';

/**
 * Starts the product, on whichever shell is delivering it.
 *
 * Every delivery package runs exactly this: the browser build and the Tauri
 * shell differ only in the `AppHost` they pass. Bootstrap would otherwise live
 * in each delivery's own `main.tsx` - and with two of them, the copies would
 * have drifted the first time one of them was fixed.
 *
 * Async, and awaited before the first paint, for one reason: core's runtime
 * branch must be declared before any page reads it. `RuntimeService` starts at
 * `Unknown` by design, and a page that rendered during that window would show
 * "no delivery has declared itself" and keep showing it, because
 * `runtime.describe()` is a plain read with nothing to re-run it. One host
 * round-trip - a resolved promise in the browser, a single `invoke` in the shell
 * - buys a core that no page can observe undeclared.
 *
 * The Eywarian identity registered here is the **product's**, not the
 * delivery's: one definition, one id, registered by whichever surface is
 * running. Two surfaces registering two ids would be silently bound to one
 * entity by the server, and the second would never receive its own tasks.
 */
export async function mountApp(host: AppHost): Promise<void> {
  const root = document.getElementById(APP_ROOT_ID);
  if (!root) {
    /*
      Say it on the screen, not only in a console nobody has open.

      This is the one failure that cannot be recovered from - there is nowhere
      to render - and in a desktop shell it is also the one that looks like
      nothing at all: a blank white window is Tauri's most common symptom and
      says nothing about its cause. A reader who sees the sentence below finds
      the mismatched id in seconds; a reader who sees white does not know there
      is an id.

      Thrown as well, so a browser delivery still surfaces it where a developer
      is already looking.
    */
    const message = `Root element #${APP_ROOT_ID} not found. The delivery's index.html must contain <div id="${APP_ROOT_ID}"></div>.`;
    document.body.textContent = message;
    throw new Error(message);
  }

  /**
   * The delivery states what it is; core records it.
   *
   * Read from the host rather than passed as an argument, so `main.tsx` stays
   * one line and cannot disagree with the host it hands over. Failure is
   * survivable and deliberately not fatal: core stays `Unknown`, every surface
   * says so honestly, and the reader still gets the app.
   */
  try {
    const shell = await host.readRuntime();
    eywariaTplTauriCoreAPI.runtime.declare(
      shell.delivery === 'desktop' ? RuntimeSurface.DesktopShell : RuntimeSurface.Browser,
    );
  } catch (error: unknown) {
    console.warn('[eywaria-tpl-tauri] the delivery did not declare its runtime', error);
  }

  document.title = eywariaTplTauriCoreAPI.info.name;
  root.dataset.eywarianId = eywariaTplTauriEywarianDef.id;

  render(
    () => (
      <AppHostProvider host={host}>
        <AccountsRoot>
          <App />
        </AccountsRoot>
      </AppHostProvider>
    ),
    root,
  );

  /**
   * The window appears after the first paint, with a timer behind it for a hidden macOS web
   * view that never paints. See `scheduleWindowReveal`.
   */
  scheduleWindowReveal(host);

  /**
   * Window state, menus, and whatever else the shell wants wired.
   *
   * Deliberately not awaited: every one of these is a refinement of an app that
   * already works, and a shell call that fails should not cost the reader the
   * screen.
   */
  void host.start().catch((error: unknown) => {
    console.warn('[eywaria-tpl-tauri] shell not fully initialised', error);
  });

  /*
    Registering with Eywaria - what makes this app addressable by the server - is the accounts
    provider's job, not a call here: it opens one client per signed-in account of this window and
    registers the definition into each. A reader who cannot reach the server still gets the app, and
    the definition's API wraps the same core instance the UI already rendered from.
  */
}
