import { describe, expect, it } from 'vitest';
import { EYWARIA_EYWARIAN_TYPE, eywarianId } from '@eywaria/eywarian-core';
import {
  EYWARIA_TPL_TAURI_DESCRIPTION,
  EYWARIA_TPL_TAURI_ID,
  EYWARIA_TPL_TAURI_NAME,
} from '@eywaria-tpl-tauri/core';
import * as eywarianPackage from '@eywaria-tpl-tauri/eywarian';

const { eywariaTplTauriEywarianAPI, eywariaTplTauriEywarianDef } = eywarianPackage;

describe('eywariaTplTauriEywarianDef', () => {
  it('should take its id from core rather than re-typing the app name', () => {
    // `defineEywarian` registers the name it is given as `eywarian:<name>`.
    expect(eywariaTplTauriEywarianDef.id).toBe(eywarianId(EYWARIA_TPL_TAURI_ID));
  });

  it('should describe itself with the identity core publishes', () => {
    expect(eywariaTplTauriEywarianDef.info.name).toBe(EYWARIA_TPL_TAURI_NAME);
    expect(eywariaTplTauriEywarianDef.info.description).toBe(EYWARIA_TPL_TAURI_DESCRIPTION);
  });

  it('should hand the server the wrapped API object, not a fresh one', () => {
    expect(eywariaTplTauriEywarianDef.api).toBe(eywariaTplTauriEywarianAPI);
  });

  it('should record which scaffold produced it, distinctly from its own id', () => {
    // Two different facts. `templateId` traces a bug back to the scaffold; `id`
    // is this project's identity in the server's global eywarian namespace.
    // Equal values mean the id was never made project-specific, and every app
    // generated from this template collides on connect.
    expect(eywariaTplTauriEywarianDef.privateFields?.templateId).toBe('desktop/tauri-app/default');
    expect(eywariaTplTauriEywarianDef.id).not.toBe(
      eywariaTplTauriEywarianDef.privateFields?.templateId,
    );
  });

  it('should be one definition for the product, not one per delivery', () => {
    // The web build and the desktop shell register this same object. A
    // per-delivery id would put two entities in the namespace for one product,
    // and a task addressed to it would reach whichever connected first. So the
    // package both deliveries mount exports exactly one definition, and it is
    // addressed by the product's own name with no delivery qualifier added.
    // Not a word list over the id: the id is the project's name, which the
    // scaffold rewrites and the owner may well spell with "desktop" in it.
    const definitions = Object.values(eywarianPackage).filter(
      (value) =>
        typeof value === 'object' &&
        value !== null &&
        (value as { type?: unknown }).type === EYWARIA_EYWARIAN_TYPE,
    );
    expect(definitions).toHaveLength(1);
    expect(definitions[0]).toBe(eywariaTplTauriEywarianDef);
    expect(eywariaTplTauriEywarianDef.id).toBe(eywarianId(EYWARIA_TPL_TAURI_ID));
  });

  it('should carry a task handler the server can drive it through', () => {
    expect(typeof eywariaTplTauriEywarianDef.taskHandler?.handle).toBe('function');
  });
});
