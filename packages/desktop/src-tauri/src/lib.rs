//! The desktop shell.
//!
//! This is a library, not a program, and `src/main.rs` is four lines that call
//! [`run`]. The split is what lets the same code build as a desktop binary and
//! as the `cdylib` a mobile target loads, and it is why `[lib] name` in
//! Cargo.toml carries the `_lib` suffix.
//!
//! What belongs here: window setup, plugin registration, and commands. What
//! does not: anything the product decides. The UI lives in
//! `@eywaria-tpl-tauri/app` and reaches this side through the host port that
//! `packages/desktop/src/tauriHost.ts` implements.
//!
//! # The configuration next door
//!
//! `tauri.conf.json` and `capabilities/default.json` are JSON and cannot carry
//! a comment, so the decisions in them are recorded here.
//!
//! **`identifier`** is reverse-DNS and accepts only letters, digits, hyphens
//! and periods — an underscore is rejected, and so, specifically, is
//! `com.tauri.dev`. It is baked into the macOS bundle, the Windows registry
//! entry and Tauri's data directory (WebView2's browser data), so changing it
//! after a release orphans every installed copy's settings. The app's own
//! files never go under it: they go in `~/.eywaria/<app-id>/`, the Eywaria
//! app-platform layout described in the README.
//!
//! **`productName` and `mainBinaryName`** are both the template's package name
//! rather than a prettier display name, because the scaffolder renames this
//! template by rewriting that literal string everywhere — including in this
//! file. Give the app a real display name once, in both fields together: v2
//! stopped renaming the binary to match `productName`, so they are two
//! independent strings and a mismatch is a bundle that cannot find its own
//! executable.
//!
//! **`bundle.active`** defaults to `false`, which produces a bare executable
//! and no installer, and looks exactly like a successful build. It is `true`
//! here.
//!
//! **`bundle.icon`** names files that this template does not ship; see
//! `icons/README.md`.
//!
//! **`capabilities/`**: every file in that directory is enabled automatically.
//! That stops the moment anything is listed in `app.security.capabilities` in
//! `tauri.conf.json`, which turns the list into an allowlist — so adding a
//! second capability file there quietly disables the first. `capabilities` is
//! therefore absent from the config rather than present and empty.
//!
//! Permission ids are namespaced: `core:default`, `dialog:allow-open`. A bare
//! `allow-open` does not resolve, and the build says the permission was not
//! found rather than that it was not namespaced.
//!
//! **`windows[0].visible`** is `false`. The window is created hidden and
//! revealed by `AppHost.revealWindow()` after the first route has painted, so
//! nobody watches an empty rectangle while the bundle evaluates. The cost is
//! real and worth knowing: a bundle that throws before `mountApp` runs leaves
//! no window at all, and the app looks like it failed to launch rather than
//! like it failed to render. In dev the error is in the terminal Vite is
//! running in.
//!
//! **`dragDropEnabled`** is `false`. Tauri's own drag-and-drop handler
//! swallows the webview's HTML5 drop events; turning it off is what lets the
//! frontend implement a drop target in the ordinary way. Turn it back on if
//! you want the Rust side to receive file drops instead.
//!
//! **`security.csp`** is set rather than left `null`, and the built frontend
//! has to stay compatible with it: `packages/desktop/vite.config.ts` turns off
//! Vite's module-preload polyfill for exactly that reason, because the polyfill
//! is emitted as an inline `<script>` and `script-src 'self'` blocks it.

mod error;
mod scan;

pub use error::ScanError;
pub use scan::{ScanCounts, ScanEvent, ScanOutcome};

/// Builds and runs the application.
///
/// # Panics
///
/// If the webview cannot be created at all - a missing WebView2 runtime on
/// Windows, no display server on Linux. There is no window to report that in,
/// so it goes to stderr and the process exits.
pub fn run() {
    tauri::Builder::default()
        // Both plugins are used from TypeScript, not from Rust: the dialog
        // plugin opens the native folder picker and the os plugin answers what
        // the host operating system is. They are registered here anyway
        // because a plugin's JavaScript half is only a proxy - without the
        // Rust half the call fails at runtime with "plugin dialog not found",
        // which reads like a missing npm dependency and is not one.
        //
        // There is deliberately no third plugin. `tauri-plugin-opener` is the
        // obvious next one to reach for - "reveal the folder I just scanned" -
        // and it is absent because the host port in
        // `@eywaria-tpl-tauri/app` has no method that would call it. A
        // registered plugin with no call site is a permission the app holds
        // and does not use.
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_os::init())
        // One registry for the whole app rather than one per window: a scan is
        // identified by its id, and nothing about it belongs to a particular
        // window.
        .manage(scan::ScanRegistry::default())
        .invoke_handler(tauri::generate_handler![
            scan::start_directory_scan,
            scan::cancel_directory_scan
        ])
        .run(tauri::generate_context!())
        .expect("failed to start the application window");
}
