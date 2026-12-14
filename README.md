# Tauri App Template

A desktop application: a native shell around a SolidJS renderer, installed and run locally rather
than served. The same product surface also builds as an ordinary web app, so the browser is the fast
loop and the shell is what ships.

| | |
| --- | --- |
| Template id | `desktop/tauri-app/default` |
| Shell | Tauri v2 (Rust) |
| Renderer | SolidJS + Vite, through `@eywaria-libs/ui-prebuilt` |
| Deliveries | `web` (browser, port **4390**) and `desktop` (Tauri webview, port **4391**) |
| Node inspector | **4392** |

Ports come from the container registry at `ports.json`; this template owns the block 4390-4399.

## Prerequisites

The web delivery needs only Node and pnpm. **The desktop delivery additionally needs a Rust
toolchain**, and nothing about the JavaScript half will tell you it is missing — you get a compiler
error from `cargo`.

- [rustup](https://rustup.rs), then the MSVC toolchain on Windows (`x86_64-pc-windows-msvc`, never
  `-gnu`) - or run `pnpm setup:rust`, which installs rustup if it is missing and then the exact
  toolchain `rust-toolchain.toml` pins, on Windows, macOS and Linux alike
- Windows: Visual Studio Build Tools with the **Desktop development with C++** workload
- macOS: Xcode Command Line Tools (`xcode-select --install`)
- Linux: a C compiler and the WebKitGTK development packages Tauri lists for your distribution
  (`pnpm desktop:info` names what is missing)
- `pnpm desktop:info` prints Tauri's own view of the environment. Run it first when a desktop build
  fails on a new machine.

The minimum supported Rust version is pinned in `packages/desktop/src-tauri/rust-toolchain.toml`.

## Layout

Three delivery-shaped packages plus the standard four. The important line is the first one:

| Package | Owns |
| --- | --- |
| `packages/app` | **The product surface.** Routes, pages, layout, and the host port. A library — no entrypoint, no `index.html`. It does not know which shell it is running in, and it imports nothing from `@tauri-apps/*` |
| `packages/web` | Browser delivery. An entrypoint, a document, a vite config, and a browser implementation of the host port |
| `packages/desktop` | Desktop delivery. The same three, plus `src-tauri/` — the Rust crate, the Tauri config, and the capability files |
| `packages/core` | Every renderer-independent capability, the core API interface, and its one exported instance. **Workflow and state live here**, not in the UI |
| `packages/eywarian` | The Eywarian definition and its API contract, in two separate files |
| `packages/client` | Transport, session, and registration. Receives the definition as a parameter; never imports the eywarian package |
| `packages/test` | Every test in the project |

There is **one** `defineEywarian()` id for the product. Whichever delivery runs registers it.

## Commands

Run from the project root. Every VS Code task calls one of these; none of them use a package filter,
because generating a project rewrites the package scope.

```sh
pnpm install

pnpm dev              # browser delivery, hot reload, no Rust needed
pnpm dev:desktop      # the Tauri shell; compiles Rust first, so the first run is slow

pnpm build            # everything
pnpm build:web        # the browser bundle
pnpm build:desktop    # the installer

pnpm test
pnpm typecheck
pnpm lint
pnpm format:check
```

`pnpm dev:desktop` is slow the first time in a way that looks like a hang: `cargo` compiles the
whole dependency tree before a window exists. The endpoint is the window opening, not the terminal
going quiet.

## The host port

`packages/app/src/host/AppHost.ts` is the seam. The product surface declares what it needs from a
shell; each delivery implements it. This is what keeps the UI testable without a Tauri window and
runnable in a browser:

- `readRuntime()` — which delivery is running, and what it can say about the OS
- `chooseDirectory()` — a folder picker, or `null` where there is none
- `runCount(root, onProgress)` — the long-running example operation, with progress and cancellation
- `start()`, `revealWindow()` — shell lifecycle

The browser implementation is honest about what a browser cannot do rather than faking it.

## The example operation

Counting entries under a folder is a demo, but it is written correctly, because it is the pattern
every desktop feature here will copy:

- The walk runs on `spawn_blocking`, not the main thread and not the async worker pool. A
  synchronous walk in a plain command freezes the window for its whole duration.
- Progress streams over `tauri::ipc::Channel`, not events — Tauri documents events as not designed
  for throughput, and on Windows the IPC cost of large payloads is roughly an order of magnitude
  worse than on macOS. Sends are batched and rate-limited.
- Cancellation is a shared flag checked at the same cadence as the progress send. Tauri has no
  built-in cancellation primitive.
- The walker never follows a link. `walkdir`'s `follow_root_links` **defaults to true**, which is
  the easiest way to silently walk out of the folder the user chose; it is set false explicitly,
  alongside `follow_links(false)` and `same_file_system(true)`.
- Reparse points are detected by file attribute, not by `is_symlink()` — that misses OneDrive
  placeholders and deduplication stubs, which do not set the surrogate tag bit.
- Unreadable paths are counted and reported, never swallowed.

The run's state is owned by `core`, not by the page. That is what lets a progress packet still in
flight from a cancelled run be discarded instead of overwriting the cancelled state.

## Tauri specifics worth knowing before you change them

- **Capability files.** Everything in `src-tauri/capabilities/` is enabled automatically — until you
  put anything in `app.security.capabilities`, which turns it into an allowlist and silently
  disables every file you did not name. Permission ids are namespaced (`dialog:allow-open`); a bare
  `allow-open` fails. Capabilities compile in, so editing one needs a Rust rebuild, not a reload.
- **Your own commands are allowed by default.** Unlike plugin commands, `#[tauri::command]`s
  registered in the builder are reachable from the frontend unless you opt into the ACL.
- **The identifier is permanent.** It decides the WebView2 data directory and Tauri's own
  `app_data_dir`/`app_config_dir`; changing it later orphans user state and installs side by side
  instead of upgrading. The app's own files do not go under it — see
  [Where the app keeps its files](#where-the-app-keeps-its-files).
- **Icons are required for `tauri build` on Windows.** `packages/desktop/src-tauri/build.rs` checks
  for them and fails with the command to generate them rather than letting the resource compiler
  produce a confusing error.
- **Version skew halts the build.** `@tauri-apps/api` and the `tauri` crate must share a minor
  version, and each plugin's npm and crate versions must match. The CLI enforces this.

## Where the app keeps its files

The template keeps nothing in the user profile: a scan's state lives in memory and ends with the
process. When the app does keep something per person — settings, a cache, history — it goes in its
folder of the Eywaria home, the one place every Eywaria app keeps its files, and never under Tauri's
`app_data_dir`, `%APPDATA%`, `%LOCALAPPDATA%` or a `~/.<app>` folder of its own:

```text
~/.eywaria/eywaria-tpl-tauri/   EYWARIA_HOME (absolute) moves ~/.eywaria, for tests
  config.json                    the person's settings
  cache/                         anything that can be rebuilt; safe to delete
```

The app id is the project name, which scaffolding writes in; in Rust it is
`env!("CARGO_PKG_NAME")`. The Rust side cannot import `@eywaria-libs/app-platform`, so the first
Rust feature that stores something adds a small module that resolves the folder the same way:
`EYWARIA_HOME` when it is set and absolute, otherwise `%USERPROFILE%` (Windows) or `$HOME` joined
with `.eywaria/<app-id>`, created only when something is written. gamma-formula's `app_directory`
(`system.rs`) and `home_directory` (`fsmeta.rs`) are a working example of the layout, without the
`EYWARIA_HOME` override. TypeScript that runs in
Node (a script, a test) uses `resolveAppHome` from the package directly. WebView2's own browser data
stays under the identifier unless the app gives its window a data directory; if it does, the
directory goes under the app's folder. The standard is `technical-docs/app-platform.md` in the
Pandora container.

## Where to put things

| You are adding | It goes in |
| --- | --- |
| A screen, a route, a component | `packages/app` |
| A decision, a rule, a workflow, anything with state | `packages/core` |
| Something only a native shell can do | a Rust command, plus a method on the host port |
| Something only the browser build needs | `packages/web`'s host implementation |
| A test | `packages/test`, always |

If a capability is reachable only by importing a module directly, it is not on the API yet, and the
Eywaria server cannot call it either. Put it on the core API first, then build the UI against it.

## Accounts

Several accounts can be signed in at once, in the desktop window and in the browser tab alike, through
the one shared implementation: the sign-in, register, forgot and reset password, verify email, confirm
email change, profile and provider-return pages are the account kit's (`@eywaria-libs/ui-integrations`),
never a flow of this template's own. It lives once, in the product surface, so both deliveries get it:

| Where | What it does |
| --- | --- |
| `packages/app/src/mount.tsx` | Mounts `AccountsRoot` (the shared `MultiAccountApp` with `sessionRequired={false}`, storage namespace = the client id) |
| `packages/app/src/app.tsx` | Routes `/account/*` to the shared `AccountPagesRoute` and puts `AccountEntry` in the header |
| `packages/app/src/account/` | `AccountEntry`: the router bridge (`AccountsRouterBridge`), the account menu (Profile, Sign out, Add account) or a Sign in link; the return path |

The window's own origin (`tauri://localhost`, or `http://tauri.localhost` on Windows) is never accepted as
a mail-link return origin: the server takes only https, or http on a loopback host. So a person
signs in with a password in the window, and the three mail-link pages (verify email, reset password,
confirm email change) complete on the browser delivery, whose origins `eywaria.registration.json` lists.
The app stays fully usable with no account and no server: the entry is a link, never a gate
(`account-access.json` records this as `optional`).

### Staying signed in (session resumption)

This shell's webview is cross-site to the server, so the `SameSite=Strict` session cookie is neither stored nor sent and a session is lost on reload or relaunch. The account kit can keep it with a rotating, device- and app-bound credential (`sessionResumption` prop of `AccountsRoot` / `MultiAccountApp`; design and security analysis: eywaria `technical-docs/architecture/session-resumption-for-native-shells.md`). What this shell must supply:

- A `SessionResumptionStore` (`@eywaria/eywaria-client-core`: `get`, `set`, `remove`, async) over the OS keychain, through a keyring or Stronghold Tauri plugin (never `localStorage`).
- Protection is the OS's: other OS users and apps cannot read it; code in the webview can, so keep the app free of untrusted script.
- The app's registration (`eywaria.registration.json`) must list the exact origin the webview runs from; the server issues a credential only to an origin the app registered, never to a server-own or same-site origin.
- Nothing to supply for the sign-out: signing out of an account removes only that account's credential, and the server ends its family.

## Registering with Eywaria

An Eywaria server admits only programs someone registered, and this one is an **app** eywarian: an
application people use. It holds no key — a bundle is not a place a secret can live — and reaches
the system only through a person who signs in to it, never further than that person. Its eywarian
id is the id its definition declares (`eywarian:<id>`), and it is the `clientId` its sign-in names.

It is declared in `eywaria.registration.json` at this project's root, with the origins its dev
server is reached at — set `eywarianId` to its definition's id and the origins to its ports when you
rename it. A native app (Capacitor, Tauri) lists its webview's origins; one with no browser origin
lists none.

- **Locally**, the development Eywaria server applies every manifest of the container on start;
  after a database reset or a new manifest, run
  `devhub run @eywaria/registry-cli eywaria-registry -- apply`.
- **Anywhere else**, run `eywaria-registry apply --endpoint <wss url>` signed in with your own key, or
  register it on the console's Eywarians page.

A sign-in from an origin it does not list is refused `EYWARIAN_ORIGIN_REFUSED`.

**Who can register: `"users": "owner-reach"`.** The manifest entry admits only the accounts its owner can reach: a person who registers on their own is refused at sign-in, and the sign-in and register pages ask the server whether registration is open for this app's `clientId`, so they show no Register link and the register form says it is closed. That is the right start for an app still being built, and nobody can sign up to it by accident. To let anyone create an account, set `"users": "any"` on the entry and run the `apply` above; the Register link, the form and the social "create account" buttons then appear with no change to the code.

**Staying signed in (session resumption).** The Tauri webview is cross-site to the Eywaria server, which neither stores nor sends the `SameSite=Strict` session cookie there, so without help a relaunch signs the person out. The accounts mount is given `sessionResumption={shellSessionResumption()}` (`AccountsRoot`): inside the Tauri webview (`tauri://localhost`, `http://tauri.localhost`, all in `origins` of `eywaria.registration.json`) it is the shell's store, in a browser tab it is nothing and the cookie applies. The credential is a bearer secret good for days, so it belongs in the OS keychain (a keyring or Stronghold plugin), never `localStorage`; this template declares no keyring or Stronghold plugin (it needs its native side registered, which the template check builds neither of), so `account/secureStoreOfShell.ts` is the one seam to fill and, until it is, it keeps nothing and throws the typed `NoSecureStoreSuppliedError` - which stops the sign-in flow before the server issues a credential nobody could keep, and leaves the app exactly as it was: the person signs in again at each start. `account-access.json` records the store as `unsupplied-secure-store` with that reason; change it to the real one when you fill the seam. The seam also holds the install's device id (`readDeviceId` / `writeDeviceId`, kept apart from the credential so a sign-out leaves it): the server issues a credential only to the device the sign-in named, so a store filled in without them makes every start a new device. The model and the per-shell table: `eywaria/technical-docs/architecture/session-resumption-for-native-shells.md`.

## Users, permissions and data from Eywaria

Eywaria is its user system; it writes none of it. Every call is decided as the signed-in person AND
this app's layer, and the server refuses whatever they do not hold — so hiding a control the person
lacks (in a SolidJS app, `useCaller()` and `useEywarianAccess(id)` from
`@eywaria/eywaria-client-solidjs`) is a convenience, not the protection. Its tables come from its store:
`(await eywaria.store()).table(name, spec)` is the signed-in person's own; data every user shares
is in the app's, `eywaria.store({ for: 'app' })`. People see their access on every eywarian at the Eywaria console's
`/account/access`. The guide, with worked examples:
`eywaria/technical-docs/best-practices/eywarian-authoring.md` in the Pandora container.
