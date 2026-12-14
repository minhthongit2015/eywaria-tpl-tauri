import type { StatusMarkTone } from '@eywaria-libs/ui-library';
import { RuntimeSurface } from '@eywaria-tpl-tauri/core';

/**
 * How core's declared runtime surface is worded on screen.
 *
 * `Unknown` gets a sentence that says nobody has spoken yet, rather than
 * "Unknown" - which reads as a failed detection when it is in fact the honest
 * state of a core that has been loaded but not yet claimed by a delivery.
 */
const SURFACE_PRESENTATION: Record<RuntimeSurface, { label: string; tone: StatusMarkTone }> = {
  [RuntimeSurface.Unknown]: { label: 'No delivery has declared itself', tone: 'neutral' },
  [RuntimeSurface.Browser]: { label: 'Browser build', tone: 'info' },
  [RuntimeSurface.DesktopShell]: { label: 'Tauri desktop shell', tone: 'success' },
};

export function surfaceLabel(surface: RuntimeSurface): string {
  return SURFACE_PRESENTATION[surface].label;
}

export function surfaceTone(surface: RuntimeSurface): StatusMarkTone {
  return SURFACE_PRESENTATION[surface].tone;
}

/**
 * Said in place of a value the running delivery genuinely cannot produce.
 *
 * One sentence, used everywhere such a value is rendered, so a reader learns it
 * once. The alternative - an empty cell, a dash, a zero - is the one rendering
 * they cannot tell apart from a real measurement.
 */
export const ONLY_IN_DESKTOP_SHELL = 'only the packaged desktop shell can report this';
