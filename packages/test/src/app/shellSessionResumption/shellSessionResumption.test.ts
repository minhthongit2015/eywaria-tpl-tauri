import { describe, expect, it } from 'vitest';
import {
  NoSecureStoreSuppliedError,
  secureStoreOfShell,
  shellSessionResumption,
} from '@eywaria-tpl-tauri/app';

/**
 * Session resumption in the Tauri shell: the webview's own origins get the shell's secure store, a
 * browser tab gets nothing (it has the session cookie), and until the shell supplies the store the seam keeps
 * nothing and says so with a typed error - so no credential is issued that nobody could keep.
 */
describe('shellSessionResumption', () => {
  it('offers nothing to a page in a browser tab: the cookie flow applies there', () => {
    expect(shellSessionResumption('http://localhost:4390')).toBeUndefined();
    expect(shellSessionResumption('https://app.example.com')).toBeUndefined();
  });

  it("gives the shell's secure store to every origin of the Tauri webview", () => {
    for (const origin of [
      'tauri://localhost',
      'http://tauri.localhost',
      'https://tauri.localhost',
    ]) {
      expect(shellSessionResumption(origin)).toEqual({ store: secureStoreOfShell });
    }
  });
});

describe('secureStoreOfShell until the shell supplies one', () => {
  it('keeps nothing and says so with a typed error, in both directions', async () => {
    await expect(secureStoreOfShell.get('scope')).rejects.toBeInstanceOf(
      NoSecureStoreSuppliedError,
    );
    await expect(
      secureStoreOfShell.set('scope', { credential: 'rsm1.family.secret', deviceId: 'device' }),
    ).rejects.toMatchObject({ code: 'NO_SECURE_STORE_SUPPLIED' });
  });

  it('declares the install id methods too, so a store filled in has the place for them: nothing to read, nothing kept', async () => {
    await expect(secureStoreOfShell.readDeviceId?.('scope')).resolves.toBeUndefined();
    await expect(secureStoreOfShell.writeDeviceId?.('scope', 'install-id')).rejects.toMatchObject({
      code: 'NO_SECURE_STORE_SUPPLIED',
    });
  });

  it('has nothing to remove, and says nothing about it', async () => {
    await expect(secureStoreOfShell.remove('scope')).resolves.toBeUndefined();
  });
});
