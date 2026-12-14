/**
 * What a delivery package consumes.
 *
 * The product surface is a library here, not a program: it has no entrypoint of
 * its own and no `index.html`, because "how this reaches a reader" is exactly
 * the decision it does not make. A delivery imports `mountApp`, hands it a host
 * that implements `AppHost`, and owns nothing else.
 */
export { mountApp, APP_ROOT_ID } from './mount.jsx';
export {
  ACCOUNT_ROUTE_PATH,
  NoSecureStoreSuppliedError,
  secureStoreOfShell,
  shellSessionResumption,
  signInHrefFrom,
} from './account/index.js';
export { App } from './app.jsx';

/* Putting the desktop window on screen, named so a suite drives it without mounting the app. */
export { REVEAL_FALLBACK_MS, scheduleWindowReveal } from './reveal/index.js';

export {
  browserAppHost,
  UnsupportedInShellError,
  type AppHost,
  type AppHostHandle,
  type CountProgress,
  type CountResult,
  type CountRun,
  type DeliveryKind,
  type ShellRuntime,
} from './host/AppHost.js';
export { AppHostProvider, useAppHost } from './host/appHostContext.jsx';

export { APP_ROUTES, type AppRoutePath } from './routing/index.js';

/*
  The presentation helpers, named on the public surface.

  Not because a delivery needs them - none does - but because they are the parts
  of this package with logic in them, and a test that reaches them by climbing
  out of its own package with `../../../../app/src/...` has stopped testing the
  package and started testing a file path. A module worth testing is worth
  naming here.
*/
export { formatBytes, formatCount, formatPathTail } from './format.js';
export { activityLabel, activityTone, useActivitySnapshot } from './activityPresentation.js';
export { surfaceLabel, surfaceTone, ONLY_IN_DESKTOP_SHELL } from './runtimePresentation.js';
