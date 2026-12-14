//! What a command is allowed to fail with.

use serde::ser::{Serialize, SerializeStruct, Serializer};

/// Everything `start_directory_scan` and `cancel_directory_scan` can fail
/// with.
///
/// A Tauri command's error type has to be `Serialize`, and the obvious way to
/// get there - `Result<T, String>` - throws away the one thing the frontend
/// needs: *which* failure this is. A reused scan id is a programming error the
/// UI should surface loudly; an unreadable root is a normal thing a reader can
/// do by picking a folder they lack rights to, and the UI should simply say
/// so. As strings, the only way to tell those apart is by matching on English
/// prose.
#[derive(Debug, thiserror::Error)]
pub enum ScanError {
    /// The caller reused a scan id that is still running.
    ///
    /// Ids come from the frontend (see `startDirectoryScan` in
    /// packages/desktop/src/scanBridge.ts) precisely so a caller can cancel a
    /// scan without waiting for it to announce itself. That trade makes
    /// collisions the caller's problem, so the registry refuses them rather
    /// than letting one scan's cancel button stop another's walk.
    #[error("a scan with id `{0}` is already running")]
    ScanAlreadyRunning(String),

    /// The path is gone, is not a directory, or cannot be read.
    #[error("`{0}` is not a directory this app can read")]
    UnreadableRoot(String),

    /// The blocking worker ended without producing a result - it panicked, or
    /// the runtime was shutting down.
    ///
    /// Reachable because the release profile unwinds rather than aborts; see
    /// the `[profile.release]` comment in Cargo.toml.
    #[error("the scan worker stopped before it finished: {0}")]
    WorkerLost(String),
}

impl ScanError {
    /// The stable discriminant the TypeScript side switches on.
    ///
    /// Deliberately not derived from the variant name by serde: these strings
    /// are a wire contract with `packages/desktop/src/scanBridge.ts`, and a
    /// rename that silently changed them would turn a handled error into an
    /// unhandled one with no compiler anywhere noticing.
    pub fn kind(&self) -> &'static str {
        match self {
            Self::ScanAlreadyRunning(_) => "scanAlreadyRunning",
            Self::UnreadableRoot(_) => "unreadableRoot",
            Self::WorkerLost(_) => "workerLost",
        }
    }
}

/// Written out rather than derived, because a derive would serialise the
/// variant's *field* - the offending path, the join error - under whichever
/// key the container attribute named, and the frontend would render a bare
/// path where it expected a sentence. What it wants is both: a discriminant it
/// can branch on and the `Display` text it can show, which is the text
/// `thiserror` generates from the same attribute that documents the variant.
impl Serialize for ScanError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut state = serializer.serialize_struct("ScanError", 2)?;
        state.serialize_field("kind", self.kind())?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}
