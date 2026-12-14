# Application icons

This directory is empty on purpose. The icons are generated from your artwork,
and a placeholder that ships to a release is worse than a missing one — nobody
notices the Tauri logo in a screenshot until a customer does.

## Generate them

From one square source image, with the toolchain installed:

```sh
pnpm --filter @eywaria-tpl-tauri/desktop icons ./path/to/icon.png
```

which is `tauri icon ./path/to/icon.png` run inside `packages/desktop`. Run it
from anywhere in the workspace.

## What the source image must be

- **PNG, square.** A non-square image is rejected with
  `image is not square`; it is not cropped or padded for you.
- **RGBA.** An RGB PNG with no alpha channel is rejected outright. Most export
  tools write RGB unless something in the image is transparent, so this is the
  failure people hit first. In ImageMagick: `magick in.png -define
png:color-type=6 out.png`.
- **1024×1024 or larger.** The generator downsamples; it does not invent
  detail. macOS ships a 1024px slice and it is the one people see.
- **Padding is yours to add.** macOS icons are conventionally inset by about
  10% of the canvas; Windows and Linux fill it. `tauri icon` applies neither.

## What it writes here

`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.icns`, `icon.ico`, and the
`Square*Logo.png` set for Windows Store packaging. The five in
`bundle.icon` in `tauri.conf.json` are the ones the bundler reads; the rest are
generated for completeness.

## Until you run it

On **Windows**, `cargo build` stops with an instruction to run the command
above: the executable's resource block embeds `icon.ico`, so there is no
Windows build of any kind — not even `tauri dev` — without it. That check lives
in `build.rs`, and it exists to replace tauri-build's own message, which says
what is missing but not how to produce it.

On **macOS and Linux**, icons are read at bundling time only. `tauri dev` and
`cargo build` work with this directory empty; `tauri build` is what fails.

## Record what you made

Once the icons are generated, write the app icon's asset record at
`product-docs/assets/image/brand-mark/<app>-app-icon.md`. It says which master
image, which command and which generator version made the set, where the master
lives, and how to change or remake it. Without one, the next person to touch the
icon has to rebuild it from guesses. The record's format and its gate
(`check-asset-records.cjs`) are the eywaria skill tree's asset node; the
container's `AGENTS.md` says where the master and its source data go.
