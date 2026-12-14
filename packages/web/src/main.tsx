import { browserAppHost, mountApp } from '@eywaria-tpl-tauri/app';

/**
 * The browser delivery, in full.
 *
 * Everything this package adds over the product surface is the host document
 * beside this file, the Vite configuration, and this call.
 *
 * The host it passes is the app package's own `browserAppHost` rather than one
 * written here: the honest browser answers - `null` for what a tab cannot
 * know, a rejection for what a tab cannot do - are part of the port's
 * definition, and a second copy of them in this package would be a second
 * chance to disagree with it. A delivery is not the place to decide what a
 * browser is.
 */
void mountApp(browserAppHost);
