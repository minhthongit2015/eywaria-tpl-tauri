import { RuntimeSurface, type RuntimeDescriptor } from './RuntimeSurface.js';

/**
 * Records which delivery is running, from the delivery's own statement.
 *
 * Declared, never sniffed. A `'__TAURI__' in window` probe answers a different
 * question than the one callers ask -- it is true inside the shell's dev tools
 * and false in the same shell before the bridge has been injected -- and it
 * makes the product surface depend on a global that only one of its two
 * deliveries has. Each delivery knows what it is at build time; asking it once
 * is cheaper and cannot be wrong.
 */
export class RuntimeService {
  #surface: RuntimeSurface = RuntimeSurface.Unknown;

  /**
   * Declares the running delivery. Idempotent for the same surface, so a
   * hot-reloaded entry module re-running this is harmless.
   *
   * A conflicting declaration throws rather than taking the last writer: two
   * deliveries in one process is not a state this product has, and quietly
   * accepting it would let the browser build ask the desktop shell for a Rust
   * command that is not there.
   */
  declare(surface: RuntimeSurface): RuntimeDescriptor {
    if (surface === RuntimeSurface.Unknown) {
      throw new Error(
        'RuntimeService.declare(): a delivery must declare a concrete surface. ' +
          '"unknown" is the value that means nobody has declared yet.',
      );
    }

    if (this.#surface !== RuntimeSurface.Unknown && this.#surface !== surface) {
      throw new Error(
        `RuntimeService.declare(): already declared as "${this.#surface}", ` +
          `cannot redeclare as "${surface}".`,
      );
    }

    this.#surface = surface;
    return this.describe();
  }

  surface(): RuntimeSurface {
    return this.#surface;
  }

  isDesktopShell(): boolean {
    return this.#surface === RuntimeSurface.DesktopShell;
  }

  describe(): RuntimeDescriptor {
    return {
      surface: this.#surface,
      declared: this.#surface !== RuntimeSurface.Unknown,
      desktopShell: this.isDesktopShell(),
    };
  }
}
