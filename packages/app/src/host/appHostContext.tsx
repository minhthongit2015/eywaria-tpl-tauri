import { createContext, useContext, type JSX } from 'solid-js';
import { browserAppHost, type AppHost } from './AppHost.js';

const AppHostContext = createContext<AppHost>(browserAppHost);

/**
 * Supplies the running delivery's host to every page beneath it.
 *
 * A context rather than a module-level singleton: a singleton would make the
 * host a hidden global that tests have to reach in and overwrite, and the order
 * of two imports would decide whether a page saw it. The default is the browser
 * host, so a page rendered in isolation still works.
 */
export function AppHostProvider(props: { host: AppHost; children: JSX.Element }): JSX.Element {
  return <AppHostContext.Provider value={props.host}>{props.children}</AppHostContext.Provider>;
}

/** The running delivery's host. */
export function useAppHost(): AppHost {
  return useContext(AppHostContext);
}
