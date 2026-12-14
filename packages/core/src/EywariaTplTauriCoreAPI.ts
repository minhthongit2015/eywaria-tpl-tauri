import {
  EYWARIA_TPL_TAURI_DESCRIPTION,
  EYWARIA_TPL_TAURI_ID,
  EYWARIA_TPL_TAURI_NAME,
  EYWARIA_TPL_TAURI_VERSION,
} from './appInfo.js';
import { ActivityService } from './activity/ActivityService.js';
import type { ActivityListener } from './activity/ActivityEvents.js';
import type {
  ActivityProgressReport,
  ActivitySnapshot,
  ActivityStartRequest,
} from './activity/ActivityState.js';
import { RuntimeService } from './runtime/RuntimeService.js';
import type { RuntimeDescriptor, RuntimeSurface } from './runtime/RuntimeSurface.js';

/** What this product is, for anything that has to name or version it. */
export interface EywariaTplTauriInfoAPI {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly version: string;
}

/** Which delivery is running, as that delivery reported it. */
export interface EywariaTplTauriRuntimeAPI {
  /** Called once by whichever delivery boots. Throws on a conflicting redeclaration. */
  declare(surface: RuntimeSurface): RuntimeDescriptor;
  /** @eywariaEffect read */
  surface(): RuntimeSurface;
  /** @eywariaEffect read */
  isDesktopShell(): boolean;
  /** @eywariaEffect read */
  describe(): RuntimeDescriptor;
}

/** The long-running operation's state, owned here rather than in a renderer. */
export interface EywariaTplTauriActivityAPI {
  /** @eywariaEffect read */
  snapshot(): ActivitySnapshot;
  start(request: ActivityStartRequest): ActivitySnapshot;
  progress(report: ActivityProgressReport): ActivitySnapshot;
  cancel(reason?: string): ActivitySnapshot;
  finish(summary?: string): ActivitySnapshot;
  reset(): ActivitySnapshot;
  /** Every transition, typed. Returns the unsubscribe. */
  subscribe(listener: ActivityListener): () => void;
}

/**
 * Everything this product can do that does not need a renderer.
 *
 * One branch per capability rather than a flat list of methods: the Eywarian
 * API publishes this whole tree under its `core` branch, so a flat surface here
 * is a flat surface the Eywaria server sees too, and there is never a later
 * moment at which splitting it gets easier.
 */
export interface EywariaTplTauriCoreAPI {
  readonly info: EywariaTplTauriInfoAPI;
  readonly runtime: EywariaTplTauriRuntimeAPI;
  readonly activity: EywariaTplTauriActivityAPI;
}

const runtimeService = new RuntimeService();
const activityService = new ActivityService();

/**
 * The one instance the whole product shares.
 *
 * Both deliveries and the Eywarian API reach every capability above through
 * this object and never construct the services behind it -- two owners of the
 * activity state are two answers to "is it still running", and the operator
 * sees whichever one their current screen happens to hold.
 *
 * Every leaf is an own enumerable property of a plain object, and the services
 * are wrapped in arrow functions rather than handed over as `activityService`
 * itself. That is a transport constraint, not a style: LiteRPC serialises this
 * tree with `JSON.stringify`, which walks own enumerable properties only, so a
 * class instance published as a branch arrives at a peer as an empty object with
 * every method missing. Nothing throws at the boundary -- the call simply
 * resolves to `undefined` on the far side.
 */
export const eywariaTplTauriCoreAPI: EywariaTplTauriCoreAPI = {
  info: {
    id: EYWARIA_TPL_TAURI_ID,
    name: EYWARIA_TPL_TAURI_NAME,
    description: EYWARIA_TPL_TAURI_DESCRIPTION,
    version: EYWARIA_TPL_TAURI_VERSION,
  },
  runtime: {
    declare: (surface) => runtimeService.declare(surface),
    surface: () => runtimeService.surface(),
    isDesktopShell: () => runtimeService.isDesktopShell(),
    describe: () => runtimeService.describe(),
  },
  activity: {
    snapshot: () => activityService.snapshot(),
    start: (request) => activityService.start(request),
    progress: (report) => activityService.progress(report),
    cancel: (reason) => activityService.cancel(reason),
    finish: (summary) => activityService.finish(summary),
    reset: () => activityService.reset(),
    subscribe: (listener) => activityService.subscribe(listener),
  },
};
