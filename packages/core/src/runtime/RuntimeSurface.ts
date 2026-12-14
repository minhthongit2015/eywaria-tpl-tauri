/**
 * Which delivery is executing this product's code.
 *
 * `Unknown` is the honest starting value, not a failure: core is loaded before
 * any delivery has had a chance to speak, and a branch that guessed during that
 * window would be wrong for the first frame of every desktop launch.
 */
export const RuntimeSurface = Object.freeze({
  Unknown: 'unknown',
  Browser: 'browser',
  DesktopShell: 'desktop-shell',
} as const);

export type RuntimeSurface = (typeof RuntimeSurface)[keyof typeof RuntimeSurface];

export interface RuntimeDescriptor {
  readonly surface: RuntimeSurface;
  /** False until a delivery has declared itself. */
  readonly declared: boolean;
  /** True only for the Tauri shell, where the invoke bridge and Rust commands exist. */
  readonly desktopShell: boolean;
}
