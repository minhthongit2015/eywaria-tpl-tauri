import { MultiAccountApp } from '@eywaria-libs/ui-integrations/account-menu';
import { loadBrowserClientHost } from '@eywaria-tpl-tauri/client';
import { eywariaTplTauriEywarianDef } from '@eywaria-tpl-tauri/eywarian';
import { createResource, Show, type JSX } from 'solid-js';
import { shellSessionResumption } from './shellSessionResumption.js';
import { LOCAL_TENANT } from './LOCAL_TENANT.js';

/**
 * Several accounts at once, for the whole application: one client per signed-in account of this
 * browser or webview (switch, add another, sign out one or all, remembered across reloads), each with
 * this application's definition registered. The storage namespace is the application's own id, because
 * local storage is shared by every page of an origin.
 *
 * It replaces a single `bootstrap` call: the mount asks the client host for the clients, so nothing
 * else in the application opens one.
 *
 * `sessionRequired={false}`: this application works with no account and no server, so the mount only
 * provides the accounts and the menu's context and never holds the app behind a session. The account
 * pages are the `/account/*` route (`AccountPagesRoute`), and `AccountEntry` tells the mount where the
 * router is. The router sits inside `createAppComposite`, so no `pathname` or `onNavigate` is passed.
 *
 * The host comes from `loadBrowserClientHost`, a function awaited here before the provider renders (a SolidJS
 * provider cannot await): the children appear once the host is ready, as they did when the module awaited it.
 *
 * `sessionResumption` is the shell's secure store inside the Tauri webview and nothing in a browser tab
 * (`shellSessionResumption`): the webview is cross-site to the server and loses the session cookie, so without it a
 * relaunch signs the person out.
 */
export function AccountsRoot(props: { readonly children: JSX.Element }): JSX.Element {
  const [host] = createResource(loadBrowserClientHost);
  return (
    <Show when={host()}>
      {(resolved) => (
        <MultiAccountApp
          host={resolved()}
          sessionResumption={shellSessionResumption()}
          definition={eywariaTplTauriEywarianDef}
          clientId={eywariaTplTauriEywarianDef.id}
          tenant={LOCAL_TENANT}
          sessionRequired={false}
          checkingLabel="Checking your session..."
        >
          {props.children}
        </MultiAccountApp>
      )}
    </Show>
  );
}
