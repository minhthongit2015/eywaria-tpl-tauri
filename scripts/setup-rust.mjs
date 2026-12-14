/**
 * Installs the Rust toolchain the desktop shell is built with.
 *
 *     pnpm setup:rust
 *
 * Idempotent: with `cargo` already present it only makes sure the toolchain pinned by
 * `packages/desktop/src-tauri/rust-toolchain.toml` is installed, and says so.
 *
 * # Why this exists
 *
 * `tauri dev` begins with `cargo metadata`. Without Rust it dies in about three seconds with
 * "No such file or directory (os error 2)" - a message about a file nobody named, printed under
 * a pnpm and a tauri trace. This script is that failure's fix, in one command.
 *
 * # What it does not decide
 *
 * The compiler version. rustup is installed with no toolchain, and the one `rust-toolchain.toml`
 * pins is installed and made the default afterwards, so raising the pin is a one-line change to
 * that file and never to this script. The pin is also the default because `tauri dev` runs
 * `rustc` from outside `src-tauri`, where the file does not apply.
 *
 * # What it does not install
 *
 * The platform's C toolchain: Visual Studio Build Tools (Windows), Xcode Command Line Tools
 * (macOS, `xcode-select --install`), a C compiler and webkit2gtk (Linux). Those are the user's
 * system packages, not ours to install; the script checks the macOS one and says what is missing.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, arch, platform, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SHELL_DIR = fileURLToPath(new URL('../packages/desktop/src-tauri/', import.meta.url));
const IS_WINDOWS = platform() === 'win32';
const CARGO_BIN = join(process.env.CARGO_HOME ?? join(homedir(), '.cargo'), 'bin');
const EXE = IS_WINDOWS ? '.exe' : '';

/** rustup's own name for this machine's platform; the directory `rustup-init` is published under. */
function rustupTriple() {
  const cpu = arch();
  if (platform() === 'darwin')
    return cpu === 'arm64' ? 'aarch64-apple-darwin' : 'x86_64-apple-darwin';
  if (platform() === 'win32')
    return cpu === 'arm64' ? 'aarch64-pc-windows-msvc' : 'x86_64-pc-windows-msvc';
  if (platform() === 'linux')
    return cpu === 'arm64' ? 'aarch64-unknown-linux-gnu' : 'x86_64-unknown-linux-gnu';
  throw new Error(`no rustup build for ${platform()}/${cpu}`);
}

/** The environment with cargo's bin directory in front, so a just-installed rustup is found. */
function envWithCargo() {
  return { ...process.env, PATH: `${CARGO_BIN}${delimiter}${process.env.PATH ?? ''}` };
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', env: envWithCargo(), ...options });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

function has(command) {
  const probe = spawnSync(command, ['--version'], { stdio: 'ignore', env: envWithCargo() });
  return !probe.error && probe.status === 0;
}

function checkSystemToolchain() {
  if (platform() !== 'darwin') return;
  const probe = spawnSync('xcode-select', ['-p'], { stdio: 'ignore' });
  if (probe.status !== 0) {
    console.error(
      'Xcode Command Line Tools are missing - run `xcode-select --install`, then this again.',
    );
    process.exit(1);
  }
}

async function installRustup() {
  const triple = rustupTriple();
  const base = `https://static.rust-lang.org/rustup/dist/${triple}/rustup-init${EXE}`;
  console.log(`rustup not found - downloading ${base}`);

  const [binary, checksum] = await Promise.all([fetch(base), fetch(`${base}.sha256`)]);
  if (!binary.ok || !checksum.ok)
    throw new Error(`download failed: ${binary.status} / ${checksum.status}`);
  const bytes = Buffer.from(await binary.arrayBuffer());
  const expected = (await checksum.text()).trim().split(/\s+/)[0];
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== expected)
    throw new Error(`rustup-init checksum mismatch: expected ${expected}, got ${actual}`);

  // A fresh directory of its own: downloaded files are untrusted, and nothing else lives beside it.
  const dir = mkdtempSync(join(tmpdir(), 'rustup-init-'));
  const installer = join(dir, `rustup-init${EXE}`);
  try {
    writeFileSync(installer, bytes);
    chmodSync(installer, 0o755);
    // No default toolchain: the pinned one comes from rust-toolchain.toml, below.
    const code = run(installer, ['-y', '--default-toolchain', 'none', '--profile', 'minimal']);
    if (code !== 0) throw new Error(`rustup-init exited with ${code}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  checkSystemToolchain();

  if (!has('rustup')) await installRustup();
  else console.log('rustup is installed.');

  // Run inside src-tauri so rustup reads rust-toolchain.toml; with no arguments it installs
  // exactly the channel, components and profile that file names.
  console.log('Installing the toolchain pinned by rust-toolchain.toml ...');
  if (!existsSync(join(SHELL_DIR, 'rust-toolchain.toml')))
    throw new Error(`no rust-toolchain.toml in ${SHELL_DIR}`);
  const code = run('rustup', ['toolchain', 'install'], { cwd: SHELL_DIR });
  if (code !== 0) throw new Error(`rustup toolchain install exited with ${code}`);

  // Also the machine's default. rust-toolchain.toml only applies inside src-tauri, but `tauri dev`
  // runs `rustc -vV` from packages/desktop to learn the host triple; with no default rustup prints
  // an error and nothing on stdout, and tauri-cli panics on `.find("host:").unwrap()` (rust.rs:1166).
  const channel = /^\s*channel\s*=\s*"([^"]+)"/m.exec(
    readFileSync(join(SHELL_DIR, 'rust-toolchain.toml'), 'utf8'),
  )?.[1];
  if (!channel) throw new Error('rust-toolchain.toml names no channel');
  if (run('rustup', ['default', channel]) !== 0)
    throw new Error(`rustup default ${channel} failed`);

  run('cargo', ['--version'], { cwd: SHELL_DIR });

  const onPath = (process.env.PATH ?? '').split(delimiter).includes(CARGO_BIN);
  if (!onPath) {
    console.log(
      `\n${CARGO_BIN} is not on this shell's PATH yet. rustup added it to your shell profile: open a new terminal` +
        ' (and restart VS Code, so the devhub panel inherits it), or run `. "$HOME/.cargo/env"`.',
    );
  }
  console.log('\nDone. Next: pnpm dev:desktop');
}

main().catch((error) => {
  console.error(`setup:rust failed: ${error.message}`);
  process.exit(1);
});
