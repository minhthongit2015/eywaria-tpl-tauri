import type { SessionResumptionStore } from '@eywaria/eywaria-client-solidjs';
import { NoSecureStoreSuppliedError } from './NoSecureStoreSuppliedError.js';

/**
 * Where this Tauri app keeps the credential that reopens a person's sign-in after a relaunch (the
 * `SessionResumptionStore` port of the account kit).
 *
 * The Tauri webview is cross-site to the Eywaria server, so the session cookie is neither stored nor
 * sent, and a relaunch signs the person out unless something keeps a rotating credential. That something is
 * the OS keychain (a keyring or Stronghold plugin: macOS Keychain, Windows Credential Manager, Secret Service), never `localStorage`: the credential is a bearer secret good for days, and every script of the
 * page can read web storage.
 *
 * This template declares no such plugin - it needs a keyring or Stronghold plugin on the native side, registered and granted,
 * which the template check builds neither of - so this is the one place to supply it, and until it is supplied
 * the store keeps nothing: `get` and `set` throw `NoSecureStoreSuppliedError`, which stops the sign-in flow before
 * the server issues a credential nobody could keep (a family it could never use would sit on the server until it
 * expires), and the person signs in again at each start, exactly as without resumption. `remove` has nothing to
 * remove. Replace the methods with calls to the plugin; nothing else in the app changes.
 *
 * The install's device id lives in the same secure store, as `readDeviceId` / `writeDeviceId` (the port's two optional
 * methods, which a real store implements both of): the server issues a credential only to a session whose sign-in
 * named the credential's device, so the id must exist before any credential, be the one every sign-in of the scope
 * carries, and outlive a sign-out. Keep it under a key of its own, apart from the credential's entry, so `remove`
 * leaves it; without it (or in web storage, where the credential is not) every Tauri start is a new device to the
 * server. It is not a secret. Here `readDeviceId` has nothing to read and `writeDeviceId` throws like `set`.
 */
export const secureStoreOfShell: SessionResumptionStore = {
  get: () =>
    Promise.reject(
      new NoSecureStoreSuppliedError(
        'the OS keychain (a keyring or Stronghold plugin: macOS Keychain, Windows Credential Manager, Secret Service)',
      ),
    ),
  set: () =>
    Promise.reject(
      new NoSecureStoreSuppliedError(
        'the OS keychain (a keyring or Stronghold plugin: macOS Keychain, Windows Credential Manager, Secret Service)',
      ),
    ),
  remove: () => Promise.resolve(),
  readDeviceId: () => Promise.resolve(undefined),
  writeDeviceId: () =>
    Promise.reject(
      new NoSecureStoreSuppliedError(
        'the OS keychain (a keyring or Stronghold plugin: macOS Keychain, Windows Credential Manager, Secret Service)',
      ),
    ),
};
