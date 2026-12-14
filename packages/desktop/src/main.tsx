import { mountApp } from '@eywaria-tpl-tauri/app';
import { eywariaTplTauriHost } from './tauriHost.js';

/**
 * The Tauri delivery, in full - the same product, told to use the desktop
 * shell instead of the browser's.
 *
 * Everything this package adds over the product surface is the host document
 * beside this file, the Vite configuration, the Rust shell in `src-tauri/`,
 * and this call. There is no product decision here to drift from the browser
 * delivery's copy, because there is no copy.
 */
void mountApp(eywariaTplTauriHost);
