import { describe, expect, it } from 'vitest';
import {
  EYWARIA_TPL_TAURI_DESCRIPTION,
  EYWARIA_TPL_TAURI_ID,
  EYWARIA_TPL_TAURI_NAME,
  EYWARIA_TPL_TAURI_VERSION,
  eywariaTplTauriCoreAPI,
} from '@eywaria-tpl-tauri/core';

describe('eywariaTplTauriCoreAPI.info', () => {
  it('should publish the identity constants rather than a second copy of them', () => {
    expect(eywariaTplTauriCoreAPI.info).toEqual({
      id: EYWARIA_TPL_TAURI_ID,
      name: EYWARIA_TPL_TAURI_NAME,
      description: EYWARIA_TPL_TAURI_DESCRIPTION,
      version: EYWARIA_TPL_TAURI_VERSION,
    });
  });

  it('should carry the id the scaffolder rewrites, not a template-specific literal', () => {
    // The scaffolder replaces the exact root package name across every generated
    // text file. An id that is not that string survives the rewrite untouched,
    // and every project generated from this template then collides in the
    // server's one global eywarian namespace -- silently, since the loser is
    // bound to the winner's entity rather than rejected.
    expect(EYWARIA_TPL_TAURI_ID).toBe('eywaria-tpl-tauri');
  });

  it('should state a version', () => {
    expect(EYWARIA_TPL_TAURI_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
