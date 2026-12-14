// The narrow subpath, not the package root. `@eywaria/eywarian-core`'s index
// reaches the agent and tool runtimes, which drag the MCP SDK and its Node-only
// dependencies into a browser bundle that never runs a line of them -- and the
// build then fails on `child_process`, pointing at somebody else's package
// rather than at this import.
import { defineEywarian } from '@eywaria/eywarian-core/define';
import type { Task } from '@eywaria/eywarian-core';
import {
  EYWARIA_TPL_TAURI_DESCRIPTION,
  EYWARIA_TPL_TAURI_ID,
  EYWARIA_TPL_TAURI_NAME,
} from '@eywaria-tpl-tauri/core';
import {
  eywariaTplTauriEywarianAPI,
  type EywariaTplTauriEywarianAPI,
} from './EywariaTplTauriEywarianAPI.js';
import { describeEcosystem } from './ecosystemDemo.js';
import { setEcosystem } from './eywariaTplTauriEywarianEcosystem.js';

export interface EywariaTplTauriEywarianPrivateFields {
  /** Which scaffold produced this project, for tracing a template bug back. */
  templateId: string;
}

/**
 * The one definition for this product.
 *
 * There is exactly one because there is exactly one product: `packages/web` and
 * `packages/desktop` are two deliveries of the same surface, and whichever of
 * them boots registers this definition. A per-delivery id would put two entities
 * in the server's namespace for one app, and a task addressed to the product
 * would reach whichever delivery happened to connect first.
 *
 * The id itself is core's `EYWARIA_TPL_TAURI_ID`, read rather than re-typed: the
 * scaffolder rewrites that literal into the new project's name, and a second
 * copy of it here is a second thing that has to be rewritten correctly.
 */
export const eywariaTplTauriEywarianDef = defineEywarian<
  EywariaTplTauriEywarianPrivateFields,
  EywariaTplTauriEywarianAPI
>({
  id: EYWARIA_TPL_TAURI_ID,
  info: {
    name: EYWARIA_TPL_TAURI_NAME,
    description: EYWARIA_TPL_TAURI_DESCRIPTION,
  },
  privateFields: {
    templateId: 'desktop/tauri-app/default',
  },
  api: eywariaTplTauriEywarianAPI,
  /*
    Which hook an Eywarian implements is decided by **who registers it**, not by whether it runs in a
    browser. This app registers itself through its client, so the runtime that resolves the entity is
    the server, across LiteRPC — and a context cannot make that trip: `entityMap` is a `Map`,
    which LiteRPC refuses with its path (`LITE_RPC_UNSUPPORTED_VALUE`), so the activation fails
    rather than handing over a context that only looks right.

    `handleActivate(context)` is for a definition the server's own assembly imports and resolves
    in-process. Then, and only then, wrap the context: `new EywarianContextController(context)`.
  */
  async handleClientActivate(eywaria) {
    setEcosystem(eywaria);
    // Delete this line; it is here so the first run prints proof the ecosystem is reachable.
    console.log('eywariaTplTauriEywarian activated —', await describeEcosystem(eywaria));
  },
  taskHandler: {
    async handle(task: Task) {
      return { type: 'text', data: `${EYWARIA_TPL_TAURI_ID} received task: ${task.id}` };
    },
  },
});
