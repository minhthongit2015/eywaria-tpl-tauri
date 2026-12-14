// Detaches the release build from the console it was launched from. Without
// it, every Windows release build opens an empty terminal window behind the
// app. Debug builds keep the console on purpose - it is where `println!`,
// `cargo:warning` output and Rust panics go.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// Everything is in the library half. See src/lib.rs for why the split exists.
fn main() {
    app_lib::run()
}
