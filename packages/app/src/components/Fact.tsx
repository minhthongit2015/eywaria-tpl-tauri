import { Show, type Component } from 'solid-js';
import { Stack, Typography } from '@eywaria-libs/ui-library';

export interface FactProps {
  label: string;
  /** The value, or `null` where the running delivery genuinely has none. */
  value: string | null;
  /**
   * Why there is no value. Shown in place of it, never alongside a blank.
   *
   * Defaulted rather than required, so a caller rendering a value that is always
   * present does not have to invent a sentence that can never be shown.
   */
  absent?: string;
}

const DEFAULT_ABSENT = 'not available in this delivery';

/**
 * One labelled fact, or an explicit statement that there is none.
 *
 * The `absent` branch is the whole reason this exists. Rendering an empty cell
 * for a value the browser cannot produce invites the reader to read "missing" as
 * "empty", and those two need opposite fixes - one is a delivery that cannot
 * answer, the other is an answer of nothing.
 */
export const Fact: Component<FactProps> = (props) => (
  <Stack direction="row" spacing={1} alignItems="baseline" sx={{ flexWrap: 'wrap' }}>
    <Typography variant="body2" color="textSecondary" sx={{ minWidth: 160 }}>
      {props.label}
    </Typography>
    <Show
      when={props.value}
      fallback={
        <Typography variant="body2" color="textSecondary">
          <em>{props.absent ?? DEFAULT_ABSENT}</em>
        </Typography>
      }
    >
      {(value) => <Typography variant="body2">{value()}</Typography>}
    </Show>
  </Stack>
);
