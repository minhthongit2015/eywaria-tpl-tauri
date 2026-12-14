/**
 * Turning numbers the host reported into words a reader can act on.
 *
 * Presentation only. Nothing here decides anything - if a value needs a rule
 * applied to it before it is shown, the rule belongs in
 * `@eywaria-tpl-tauri/core` and this file formats whatever core returns.
 */

import { formatByteCount } from '@eywaria-libs/common-utils/primitive';

/**
 * Bytes at a scale a person can hold in their head.
 *
 * Base 1024 and labelled with the short units, which is what every desktop file
 * manager on the three target platforms shows. Matching the surrounding OS
 * matters more here than matching the SI definition: a reader comparing this
 * number with Explorer or Finder should get the same answer.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'unknown';
  /*
    A fractional count is rounded to whole bytes before the unit is chosen
    (`1023.5` is `1.0 KB`, not `1024 B`): that rule is the owner's,
    `@eywaria-libs/common-utils`' `formatByteCount`; this is the app's setting.
  */
  return formatByteCount(bytes, {
    maxUnit: 'TB',
    fractionDigits: (value) => (value >= 100 ? 0 : 1),
  });
}

/** A count with thousands separators, so six digits are readable at a glance. */
export function formatCount(value: number): string {
  // Guarded like its siblings. `Intl.NumberFormat` renders NaN as the
  // string "NaN", which reads as a count rather than as an absent one.
  if (!Number.isFinite(value)) return 'unknown';
  return new Intl.NumberFormat().format(value);
}

/**
 * The tail of a long path, for a progress line that must not reflow the layout.
 *
 * The end rather than the start: on a walk, the leading directories are the ones
 * the reader already chose and the trailing ones are the new information.
 */
export function formatPathTail(path: string, maxLength = 72): string {
  if (path.length <= maxLength) return path;
  return `...${path.slice(path.length - (maxLength - 3))}`;
}
