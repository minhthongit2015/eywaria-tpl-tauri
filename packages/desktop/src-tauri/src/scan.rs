//! Counting what is under a directory, without freezing the window.
//!
//! This is the template's one worked example, and it is deliberately the
//! hardest shape a desktop command takes: work that runs for an unbounded
//! time, reports as it goes, and can be stopped. Everything an app built from
//! this template adds - indexing, hashing, importing, exporting - is the same
//! four pieces in a different order:
//!
//! 1. **A blocking worker.** [`tauri::async_runtime::spawn_blocking`], not the
//!    async pool and never the command thread. A synchronous walk inside a
//!    plain `#[tauri::command]` runs on the main thread, and the window stops
//!    painting until it finishes.
//! 2. **A channel, not events.** [`tauri::ipc::Channel`] is an ordered stream
//!    to one caller. `emit` is a broadcast that evaluates JavaScript on the
//!    other side, and Tauri's own documentation says it is "not designed for
//!    low latency or high throughput".
//! 3. **Batched sends.** One message per file makes the IPC, not the disk, the
//!    thing you are measuring.
//! 4. **A cancellation flag.** Tauri has no cancellation primitive, so this is
//!    a shared `AtomicBool` the worker polls, and a second command that sets
//!    it.

use std::collections::HashMap;
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::ipc::Channel;
use walkdir::{DirEntry, WalkDir};

use crate::error::ScanError;

/// How many entries the walker processes between two checks of the clock and
/// the cancel flag.
///
/// This is the resolution of *both*, which is why it is one constant and not
/// two: a cancel that is noticed later than progress is reported looks to the
/// reader like the Stop button did nothing. 256 entries is a few hundred
/// microseconds on a warm local disk and a couple of seconds on a cold network
/// share - the second case is the reason it is not 8192.
const CHECK_INTERVAL_ENTRIES: u64 = 256;

/// The floor on the gap between two progress messages.
///
/// Without it, a fast local directory sends one message per 256 entries, which
/// on an SSD is thousands per second - far more than a UI can paint and enough
/// that the IPC becomes the bottleneck the walk is waiting on. With it, the
/// send rate is capped at ten per second no matter how fast the disk is, and
/// the walk stays disk-bound.
const PROGRESS_MIN_GAP: Duration = Duration::from_millis(100);

/// What a scan has counted so far.
///
/// Every field is a `u64` incremented with `saturating_add`. A `+= 1` here
/// would panic in a debug build on overflow, in a worker whose panic is the
/// one thing this command is designed to survive rather than to hit.
#[derive(Clone, Copy, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanCounts {
    /// Regular files, and reparse-point files (see `placeholderFiles`).
    pub files: u64,

    /// Directories below the root. The root itself is not counted.
    pub directories: u64,

    /// Sum of `len()` over counted files.
    ///
    /// For a cloud placeholder this is the *logical* size the provider
    /// reports, not the bytes on this disk. Reading it does not hydrate the
    /// file, which is the whole reason the walk never opens anything.
    pub bytes: u64,

    /// Entries the walk could not read at all.
    ///
    /// A permission denial, a path over the OS limit, a file deleted between
    /// the directory listing and the `stat`. These are not failures of the
    /// scan; they are the scan's blind spot, and they are counted and reported
    /// rather than swallowed, because "12,043 files" and "12,043 files, 87
    /// unreadable" mean different things to whoever reads the number.
    pub unreadable: u64,

    /// Directory reparse points the walk refused to descend into.
    ///
    /// Junctions, mount points and directory symlinks. Following them is how a
    /// scan of one folder silently becomes a scan of the whole volume, or
    /// loops forever.
    pub skipped_links: u64,

    /// Counted files that are reparse points - typically OneDrive placeholders
    /// or deduplication stubs.
    ///
    /// Reported separately because they are the difference between "this
    /// folder holds 40 GB" and "this folder holds 40 GB, almost none of it
    /// here".
    pub placeholder_files: u64,
}

/// What the frontend receives while a scan runs.
///
/// Adjacently tagged, matching the shape Tauri's own channel example uses, so
/// the wire form is `{ "event": "progress", "data": { ... } }` and the
/// TypeScript side gets a discriminated union out of it for free.
///
/// There is no `finished` variant. Completion is the command's resolved value
/// (see [`ScanOutcome`]), so there is exactly one authoritative end: a caller
/// cannot attach its channel handler a tick late and miss the finish, and two
/// code paths cannot disagree about the final count.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase", rename_all_fields = "camelCase", tag = "event", content = "data")]
pub enum ScanEvent {
    /// Sent once, before the first directory is read.
    Started {
        scan_id: String,
        /// The canonicalised root. Worth sending: it is frequently not the
        /// string the reader picked - the dialog can hand back a path through
        /// a symlink, a mapped drive, or a differently-cased parent.
        root: String,
    },

    /// Sent at most ten times a second while the walk runs.
    Progress {
        scan_id: String,
        counts: ScanCounts,
        /// The last path seen, for a "currently scanning..." line. `None`
        /// where the path is not valid UTF-8, which the count still includes.
        current: Option<String>,
    },
}

/// What `start_directory_scan` resolves to.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanOutcome {
    pub scan_id: String,
    pub root: String,
    pub counts: ScanCounts,
    pub elapsed_ms: u64,
    /// True when the walk stopped early - cancelled by the reader, or
    /// abandoned because the window receiving the progress went away. The
    /// counts are still real; they are just partial.
    pub cancelled: bool,
}

/// The cancel flags of every scan currently running, keyed by scan id.
///
/// Tauri has no cancellation primitive: a command that has been awaited cannot
/// be interrupted from outside, and dropping the JavaScript promise does
/// nothing to the Rust side. So cancellation is cooperative, and this is where
/// the two commands meet - `cancel_directory_scan` sets a flag, and the worker
/// notices it the next time it looks.
///
/// `AtomicBool` rather than a channel or a `CancellationToken`: the worker is a
/// synchronous loop that cannot await, and a relaxed load is a plain register
/// read, so polling it every 256 entries costs nothing measurable.
#[derive(Default)]
pub struct ScanRegistry {
    running: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl ScanRegistry {
    /// Takes the lock, recovering it if a previous holder panicked.
    ///
    /// The data behind this mutex is a map of flags; a panic mid-update cannot
    /// leave it torn in any way that matters, and `unwrap()` here would turn
    /// one unrelated panic into every later scan failing for the life of the
    /// process.
    fn lock(&self) -> MutexGuard<'_, HashMap<String, Arc<AtomicBool>>> {
        self.running
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// Claims a scan id and hands back the flag its worker will poll.
    fn register(&self, scan_id: &str) -> Result<Arc<AtomicBool>, ScanError> {
        let mut running = self.lock();
        if running.contains_key(scan_id) {
            return Err(ScanError::ScanAlreadyRunning(scan_id.to_owned()));
        }
        let flag = Arc::new(AtomicBool::new(false));
        running.insert(scan_id.to_owned(), Arc::clone(&flag));
        Ok(flag)
    }

    /// Releases a scan id. Must run on every exit path, including the failing
    /// ones, or the id can never be used again.
    fn release(&self, scan_id: &str) {
        self.lock().remove(scan_id);
    }

    /// Asks a running scan to stop. Returns whether there was one to ask.
    fn cancel(&self, scan_id: &str) -> bool {
        match self.lock().get(scan_id) {
            Some(flag) => {
                flag.store(true, Ordering::Relaxed);
                true
            }
            None => false,
        }
    }
}

/// Counts everything under `root`, streaming progress and stopping on request.
///
/// The scan id comes from the caller rather than being minted here, so the
/// caller can wire up its Stop button before the walk has produced anything.
/// Minting it here would mean the id first appears in the `Started` event, and
/// a reader who hits Stop during the first slow directory listing would find
/// the button does nothing - which is precisely when they are most likely to
/// hit it.
#[tauri::command]
pub async fn start_directory_scan(
    registry: tauri::State<'_, ScanRegistry>,
    scan_id: String,
    root: String,
    on_event: Channel<ScanEvent>,
) -> Result<ScanOutcome, ScanError> {
    // Resolved before the id is claimed, so a bad path leaves nothing behind.
    let root_path =
        dunce::canonicalize(&root).map_err(|_| ScanError::UnreadableRoot(root.clone()))?;
    if !root_path.is_dir() {
        return Err(ScanError::UnreadableRoot(root));
    }
    let root_display = root_path.to_string_lossy().into_owned();

    let cancelled = registry.register(&scan_id)?;

    // A failed first send means the caller is already gone; there is no point
    // walking a disk for it.
    if on_event
        .send(ScanEvent::Started {
            scan_id: scan_id.clone(),
            root: root_display.clone(),
        })
        .is_err()
    {
        registry.release(&scan_id);
        return Ok(ScanOutcome {
            scan_id,
            root: root_display,
            counts: ScanCounts::default(),
            elapsed_ms: 0,
            cancelled: true,
        });
    }

    // The whole point of the exercise. `spawn_blocking` puts the walk on the
    // pool reserved for work that blocks a thread, which leaves the async
    // worker threads - and the main thread that paints the window - free. The
    // command is `async`, so awaiting the handle yields rather than parks a
    // thread of its own.
    let worker = {
        let scan_id = scan_id.clone();
        let root_display = root_display.clone();
        let on_event = on_event.clone();
        tauri::async_runtime::spawn_blocking(move || {
            walk_directory(&root_path, &scan_id, &root_display, &cancelled, &on_event)
        })
    };

    // Released before the result is unwrapped, so a worker that panicked does
    // not leave its id claimed forever.
    let finished = worker.await;
    registry.release(&scan_id);

    finished.map_err(|error| ScanError::WorkerLost(error.to_string()))
}

/// Asks a running scan to stop, and reports whether it found one.
///
/// Synchronous and immediate: it sets a flag and returns. The scan itself
/// finishes on its own terms - the worker notices within
/// [`CHECK_INTERVAL_ENTRIES`] entries and resolves its own promise with
/// `cancelled: true` and the counts it had reached. The UI should treat *that*
/// as the end of the scan, not this call.
///
/// `false` means the id was unknown, which is normal rather than exceptional:
/// a scan that finished microseconds before the reader clicked Stop is already
/// out of the registry.
#[tauri::command]
pub fn cancel_directory_scan(registry: tauri::State<'_, ScanRegistry>, scan_id: String) -> bool {
    registry.cancel(&scan_id)
}

/// The walk itself. Runs on a blocking thread; must not panic.
fn walk_directory(
    root: &Path,
    scan_id: &str,
    root_display: &str,
    cancelled: &AtomicBool,
    on_event: &Channel<ScanEvent>,
) -> ScanOutcome {
    let started = Instant::now();
    let mut counts = ScanCounts::default();
    let mut stopped_early = false;

    // Counted inside the `filter_entry` predicate below, which the borrow
    // checker will not let write to `counts` while the iterator holds it.
    let skipped_links = AtomicU64::new(0);

    let walker = WalkDir::new(root)
        // The three settings that keep a scan inside the folder the reader
        // picked. All three are explicit even where the value matches the
        // default, because the cost of each being wrong is the same: the scan
        // silently leaves the directory and the number it reports is about
        // some other part of the disk.
        //
        // `follow_links(false)` - do not resolve symlinks encountered during
        // the walk. This is walkdir's default; it is written down because the
        // next line exists to correct a related default that is not.
        .follow_links(false)
        // `follow_root_links` defaults to **true**, and it is not covered by
        // `follow_links(false)`: with the default, a root that is itself a
        // symlink or a junction is resolved and walked. That is the single
        // easiest way to scan somewhere you did not mean to. The cost of
        // turning it off is that picking a symlinked folder reports one entry
        // instead of its contents - the honest answer for "what is at this
        // path", and a visible result rather than a silent one.
        .follow_root_links(false)
        // Do not cross onto another filesystem. Without it, a scan of a folder
        // that happens to contain a mounted volume - a USB drive under
        // /Volumes, a mount point on Windows - reports that volume's contents
        // as this folder's.
        .same_file_system(true)
        .into_iter()
        .filter_entry(|entry| {
            // `filter_entry` is what actually prevents descent: rejecting a
            // directory here means walkdir never reads it. Doing the same
            // check in the loop below would come too late - the entry has
            // already been yielded and its children are already queued.
            //
            // Depth 0 is the root, which is always descended. The reader named
            // it; if it is a junction, scanning through it is what they asked
            // for. Everything below it is the app's choice, and the choice is
            // no.
            if entry.depth() > 0 && entry.file_type().is_dir() && is_reparse_point(entry) {
                skipped_links.fetch_add(1, Ordering::Relaxed);
                return false;
            }
            true
        });

    let mut since_check: u64 = 0;
    let mut last_sent = Instant::now();
    let mut current: Option<String> = None;

    for entry in walker {
        match entry {
            Ok(entry) => {
                // Depth 0 is the root itself, which is the thing being
                // measured rather than a thing inside it.
                if entry.depth() > 0 {
                    count_entry(&mut counts, &entry);
                    current = entry.path().to_str().map(str::to_owned);
                }
            }
            // A walkdir error does not end the iteration, and it must not end
            // this loop either: one unreadable directory in a tree of ten
            // thousand is a blind spot, not a failed scan. Counted, and
            // reported in the outcome.
            Err(_) => counts.unreadable = counts.unreadable.saturating_add(1),
        }

        since_check = since_check.saturating_add(1);
        if since_check < CHECK_INTERVAL_ENTRIES {
            continue;
        }
        since_check = 0;

        if cancelled.load(Ordering::Relaxed) {
            stopped_early = true;
            break;
        }

        if last_sent.elapsed() < PROGRESS_MIN_GAP {
            continue;
        }
        counts.skipped_links = skipped_links.load(Ordering::Relaxed);
        let sent = on_event.send(ScanEvent::Progress {
            scan_id: scan_id.to_owned(),
            counts,
            current: current.clone(),
        });
        // The receiving window is gone - closed, reloaded, navigated away.
        // Nothing will read the result, so stop touching the disk for it.
        if sent.is_err() {
            stopped_early = true;
            break;
        }
        last_sent = Instant::now();
    }

    counts.skipped_links = skipped_links.load(Ordering::Relaxed);

    ScanOutcome {
        scan_id: scan_id.to_owned(),
        root: root_display.to_owned(),
        counts,
        // `as` would wrap silently on a scan lasting 584 million years, and
        // `unwrap` would be a panic in the one function that must not have
        // one. Neither is a real case; the point is that neither is written.
        elapsed_ms: u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX),
        cancelled: stopped_early,
    }
}

/// Folds one entry into the running totals.
fn count_entry(counts: &mut ScanCounts, entry: &DirEntry) {
    if entry.file_type().is_dir() {
        counts.directories = counts.directories.saturating_add(1);
        return;
    }

    counts.files = counts.files.saturating_add(1);
    if is_reparse_point(entry) {
        counts.placeholder_files = counts.placeholder_files.saturating_add(1);
    }

    // `metadata()` is `symlink_metadata` here, because `follow_links` is off.
    // On Windows walkdir already has it from the directory listing, so this is
    // free; on Unix it is one `lstat`.
    match entry.metadata() {
        Ok(metadata) => counts.bytes = counts.bytes.saturating_add(metadata.len()),
        Err(_) => counts.unreadable = counts.unreadable.saturating_add(1),
    }
}

/// Whether this entry is a reparse point.
///
/// `FileType::is_symlink()` is the obvious check and it under-reports on
/// Windows. A reparse point is only reported as a symlink when its tag carries
/// the name-surrogate bit; OneDrive placeholders
/// (`IO_REPARSE_TAG_CLOUD_*`) and deduplication stubs (`IO_REPARSE_TAG_DEDUP`)
/// do not set it. The file attribute is set for all of them, which is why the
/// check is on the attribute.
///
/// A directory whose reparse tag says "this content lives elsewhere" is
/// exactly what must not be descended into, and it is exactly what
/// `is_symlink()` says nothing about.
#[cfg(windows)]
fn is_reparse_point(entry: &DirEntry) -> bool {
    use std::os::windows::fs::MetadataExt;
    use windows_sys::Win32::Storage::FileSystem::FILE_ATTRIBUTE_REPARSE_POINT;

    entry
        .metadata()
        .map(|metadata| metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0)
        // An entry whose metadata cannot be read is counted as unreadable by
        // `count_entry`; treating it as an ordinary entry here is the
        // conservative half of that. It cannot be descended into either way.
        .unwrap_or(false)
}

/// The same question where reparse points do not exist: a symlink is the whole
/// of it, and `is_symlink` is exact.
#[cfg(not(windows))]
fn is_reparse_point(entry: &DirEntry) -> bool {
    entry.file_type().is_symlink()
}
