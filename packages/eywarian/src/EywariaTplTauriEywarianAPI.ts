import { materializeAPI } from '@eywaria/eywaria-core/communication/api';
import { eywariaTplTauriCoreAPI, type EywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';

/**
 * The contract this product exposes to the Eywaria ecosystem through
 * `eywarian.api`.
 *
 * Core capabilities hang off the short `core` branch and are the *same*
 * instance the UI calls: the proxy wraps `eywariaTplTauriCoreAPI` rather than
 * reimplementing any part of it, so the server can never observe an activity
 * state the product does not actually have.
 *
 * The interface and this single `materializeAPI` call live here rather than
 * beside `defineEywarian`. The definition module answers "who is this entity";
 * this one answers "what can it do". Folding them together is how a definition
 * file grows into the place every new capability gets appended, and the wrap
 * ends up called twice by two contributors who each only read half the file.
 */
export interface EywariaTplTauriEywarianAPI {
  core: EywariaTplTauriCoreAPI;
}

/*
  materializeAPI, not APIProxy.wrap: this definition is registered across LiteRPC, whose walk reads
  a value's own enumerable properties only. A class instance keeps
  its methods on a prototype, so `APIProxy.wrap` publishes an api that arrives empty — it registers,
  resolves, and offers nothing, with nothing reporting it. See `eywaria/technical-docs/architecture/
  live-objects-over-literpc.md`.
*/
export const eywariaTplTauriEywarianAPI = materializeAPI<EywariaTplTauriEywarianAPI>({
  core: eywariaTplTauriCoreAPI,
});
