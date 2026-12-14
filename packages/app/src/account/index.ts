/**
 * The account surface of this application: several accounts at once (`AccountsRoot`, the shared
 * `MultiAccountApp` with no session required) and the header's account entry (`AccountEntry`: the router
 * bridge, the Sign in link and the account menu). The account pages are the shared `AccountPagesRoute`,
 * mounted as the `/account/*` route in `app.tsx` (`ACCOUNT_ROUTE_PATH`). All of it is the shared kit -
 * `@eywaria/eywaria-client-solidjs` and `@eywaria-libs/ui-integrations` - wired to this application's id
 * and tenant; none of it is a flow of its own.
 */
export { ACCOUNT_ROUTE_PATH } from './ACCOUNT_ROUTE_PATH.js';
export { AccountEntry } from './AccountEntry.js';
export { AccountsRoot } from './AccountsRoot.js';
export { signInHrefFrom } from './signInHrefFrom.js';
export { NoSecureStoreSuppliedError } from './NoSecureStoreSuppliedError.js';
export { secureStoreOfShell } from './secureStoreOfShell.js';
export { shellSessionResumption } from './shellSessionResumption.js';
