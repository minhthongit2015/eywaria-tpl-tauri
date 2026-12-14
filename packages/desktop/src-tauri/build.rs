//! Generates the Tauri context, the permission schemas, and - on Windows - the
//! executable's resource block.
//!
//! The only thing here beyond `tauri_build::build()` is a pre-flight check on
//! the Windows application icon, which exists to replace one unhelpful error
//! with one actionable one.

fn main() {
    #[cfg(windows)]
    require_windows_icon();

    tauri_build::build()
}

/// Fails the build with an instruction instead of a riddle when `icons/` is
/// still empty.
///
/// On a Windows host, `tauri_build::build()` compiles a Win32 resource file
/// that embeds the application icon, and it looks for the first `.ico` in
/// `bundle.icon` - falling back to `icons/icon.ico`. When that file is absent
/// it stops with "icons/icon.ico not found; required for generating a Windows
/// Resource file during tauri-build", which is accurate and tells a newcomer
/// nothing about how to produce one.
///
/// This template ships `icons/` with a README and no images, because the icons
/// are generated from *your* artwork and a placeholder that survives to a
/// release is worse than an absent one. So the first `cargo build` on Windows
/// is expected to land here, once, and the message says exactly what to run.
///
/// Windows only, exactly as in `tauri-build`: macOS and Linux take their icons
/// at bundling time and build fine without any.
#[cfg(windows)]
fn require_windows_icon() {
    use std::path::Path;

    // Re-run when the directory's contents change, so generating the icons is
    // enough to unblock the build - no `cargo clean` needed.
    println!("cargo:rerun-if-changed=icons");

    let icon = Path::new("icons/icon.ico");
    if icon.exists() {
        return;
    }

    panic!(
        "\n\n\
         icons/icon.ico is missing, and a Windows build embeds it into the executable.\n\n\
         Generate the full icon set from one square source image:\n\n    \
         pnpm --filter @eywaria-tpl-tauri/desktop icons ./path/to/icon.png\n\n\
         The source must be square and RGBA (an RGB PNG is rejected outright).\n\
         1024x1024 or larger keeps the macOS sizes sharp.\n\
         See packages/desktop/src-tauri/icons/README.md.\n"
    );
}
