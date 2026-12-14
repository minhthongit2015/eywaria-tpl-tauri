import { afterEach, describe, expect, it } from 'vitest';
import { ActivityState, RuntimeSurface, eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';
import { eywariaTplTauriEywarianAPI } from '@eywaria-tpl-tauri/eywarian';

describe('eywariaTplTauriEywarianAPI', () => {
  afterEach(() => {
    if (eywariaTplTauriCoreAPI.activity.snapshot().state === ActivityState.Running) {
      eywariaTplTauriCoreAPI.activity.cancel('Test teardown.');
    }
    eywariaTplTauriCoreAPI.activity.reset();
  });

  it('should publish core under one short branch', () => {
    // Beside it sits `$eywariaDispatch`, the single dispatch `materializeAPI` adds: what the server
    // calls with `{ path, args, caller }`, never an operation of the api.
    expect(
      Object.keys(eywariaTplTauriEywarianAPI).filter((key) => key !== '$eywariaDispatch'),
    ).toEqual(['core']);
  });

  it('should serve the server the one core instance the UI renders from', () => {
    /*
      Shared state, not object identity.

      `materializeAPI` copies each callable into an own enumerable property -- which is what lets
      the api cross LiteRPC at all, since `JSON.stringify` never looks at a prototype -- so `toBe`
      no longer holds and should not. What it copies are functions **bound to the original owner**,
      so the guarantee the old assertion was reaching for survives intact: there is one
      implementation, and a change caused through either handle is visible through the other.

      Asserted by causing one rather than by comparing shape, for the reason the old comment gave:
      every field of `info` is a constant, so a structural check would pass for a second,
      separately constructed core -- and that core would not be running this activity.
    */
    eywariaTplTauriCoreAPI.activity.start({ label: 'Caused through core', total: 4 });

    expect(eywariaTplTauriEywarianAPI.core.activity.snapshot().label).toBe('Caused through core');
    expect(eywariaTplTauriEywarianAPI.core.activity.snapshot()).toEqual(
      eywariaTplTauriCoreAPI.activity.snapshot(),
    );
  });

  it('should let the server observe state the UI caused, not a copy of it', () => {
    eywariaTplTauriCoreAPI.activity.start({ label: 'Indexing', total: 5 });
    eywariaTplTauriCoreAPI.activity.progress({ completed: 2 });

    expect(eywariaTplTauriEywarianAPI.core.activity.snapshot()).toEqual(
      eywariaTplTauriCoreAPI.activity.snapshot(),
    );
    expect(eywariaTplTauriEywarianAPI.core.activity.snapshot().completed).toBe(2);
  });

  it('should let state the server caused reach the UI', () => {
    eywariaTplTauriEywarianAPI.core.activity.start({ label: 'Server-driven run', total: 3 });

    expect(eywariaTplTauriCoreAPI.activity.snapshot().state).toBe(ActivityState.Running);
    expect(eywariaTplTauriCoreAPI.activity.snapshot().label).toBe('Server-driven run');
  });

  it('should expose the runtime branch the delivery declares into', () => {
    expect(eywariaTplTauriEywarianAPI.core.runtime.surface()).toBe(RuntimeSurface.Unknown);
  });

  it('should keep the wrapped tree JSON-serialisable down to its leaves', () => {
    // What the transport actually does to this object. A branch that is a class
    // instance serialises to `{}` here, with no error anywhere.
    const wire = JSON.parse(JSON.stringify(eywariaTplTauriEywarianAPI.core.info)) as Record<
      string,
      unknown
    >;

    expect(wire).toEqual({ ...eywariaTplTauriCoreAPI.info });
  });
});
