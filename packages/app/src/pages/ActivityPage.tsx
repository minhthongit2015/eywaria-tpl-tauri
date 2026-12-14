import {
  Match,
  Show,
  Switch,
  createResource,
  createSignal,
  onCleanup,
  type Component,
} from 'solid-js';
import { BiRegularFolderOpen } from '@eywaria-libs/icons/bi';
import { formatElapsed } from '@eywaria-libs/time-utils';
import {
  Alert,
  Button,
  Card,
  CardContent,
  LinearProgress,
  Stack,
  StatusMark,
  TextField,
  Typography,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@eywaria-libs/ui-library';
import { PageHeader, PageStack, SectionHeader } from '@eywaria-libs/ui-prebuilt/patterns';
import { ActivityState, eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';
import { useAppHost } from '../host/appHostContext.jsx';
import type { CountResult, CountRun } from '../host/AppHost.js';
import { activityLabel, activityTone, useActivitySnapshot } from '../activityPresentation.js';
import { formatBytes, formatCount, formatPathTail } from '../format.js';

const activity = eywariaTplTauriCoreAPI.activity;

/** What the walk found, as the sentence core stores in `detail`. */
function summarise(result: CountResult): string {
  return (
    `${formatCount(result.files)} files and ${formatCount(result.directories)} directories, ` +
    `${formatBytes(result.bytes)} on disk, in ${formatElapsed(result.elapsedMs)}.`
  );
}

/**
 * The long-running shell operation, driven from the product surface.
 *
 * This is the page every desktop app in this workspace ends up needing: work
 * that happens outside the renderer, takes long enough that the reader must be
 * told it is happening, and must be stoppable.
 *
 * **The page does not own the run.** `core.activity` does. The buttons call
 * `start`/`cancel`, the host port's progress callback feeds `progress`, and
 * everything on screen is rendered from the snapshot core publishes back. The
 * decisive reason is the `runId`: the Rust side streams progress from another
 * thread and cannot know it has been cancelled until its next packet, so the
 * final in-flight batch always arrives *after* the reader has been told the run
 * stopped. Core drops that packet because its run id no longer matches. A signal
 * in this file could not - it would reopen the progress bar over the cancelled
 * state, in the one delivery nobody tests that path in.
 *
 * What stays local is genuinely local: which folder the reader picked, and
 * cancelling the in-flight host run when the page goes away.
 */
const ActivityPage: Component = () => {
  const host = useAppHost();
  const snapshot = useActivitySnapshot();

  const [shell] = createResource(() => host.readRuntime());
  const [root, setRoot] = createSignal('');
  const [pickerNote, setPickerNote] = createSignal<string | null>(null);
  /**
   * The host call's own failure, which core does not model.
   *
   * `ActivityState` has four states and none of them is "the shell could not
   * start". Recording the reason here and cancelling core's run with the same
   * sentence keeps one owner of the run while still telling the reader that this
   * stop was not theirs.
   */
  const [hostError, setHostError] = createSignal<string | null>(null);

  let activeRun: CountRun | null = null;
  let disposed = false;

  const isDesktop = () => shell()?.delivery === 'desktop';
  const isRunning = () => snapshot().state === ActivityState.Running;
  const canStart = () => isDesktop() && !isRunning() && root().trim().length > 0;

  const messageOf = (error: unknown): string =>
    error instanceof Error ? error.message : 'The shell stopped the walk without saying why.';

  const start = () => {
    const target = root().trim();
    if (!target || isRunning()) return;

    setPickerNote(null);
    setHostError(null);

    // Core mints the run id; every progress report carries it back so that a
    // packet from a previous run is discarded rather than attributed to this one.
    const started = activity.start({
      label: `Walking ${target}`,
      detail: 'Waiting for the first report from the shell.',
    });
    const runId = started.runId;

    const run = host.runCount(target, (progress) => {
      activity.progress({
        // Files and directories together, because "items seen" is the one number
        // that only ever goes up as the walk advances.
        completed: progress.files + progress.directories,
        detail: progress.currentPath
          ? `Reading ${formatPathTail(progress.currentPath)}`
          : undefined,
        runId,
      });
    });
    activeRun = run;

    void run.done.then(
      (result) => {
        activeRun = null;
        // `cancel` and `finish` are both no-ops unless the run is still the
        // running one, so a race with the reader's own cancel cannot produce a
        // "finished" run they already stopped.
        if (result.cancelled) activity.cancel(`Stopped after ${summarise(result)}`);
        else activity.finish(summarise(result));
      },
      (error: unknown) => {
        activeRun = null;
        const message = messageOf(error);
        activity.cancel(message);
        if (!disposed) setHostError(message);
      },
    );
  };

  /**
   * Asks the shell to stop, and says so without lying about the state.
   *
   * The run is still running until the shell says otherwise - that is what a
   * cancel on another thread means - so this reports the request as progress
   * detail rather than flipping the state. Core moves to `Cancelled` when the
   * outcome actually arrives.
   */
  const requestCancel = () => {
    if (!activeRun) return;
    activeRun.cancel();
    if (isRunning()) {
      activity.progress({
        completed: snapshot().completed,
        detail: 'Stopping - waiting for the shell to acknowledge.',
        runId: snapshot().runId,
      });
    }
  };

  const reset = () => {
    if (isRunning()) return;
    setHostError(null);
    activity.reset();
  };

  const chooseFolder = async () => {
    const chosen = await host.chooseDirectory();
    if (chosen) {
      setRoot(chosen);
      setPickerNote(null);
      return;
    }
    setPickerNote(
      isDesktop()
        ? 'No folder chosen - the picker was dismissed.'
        : 'A browser tab has no folder picker. Run the desktop delivery to choose one.',
    );
  };

  /**
   * Leaving the page stops the shell's work, but does not touch core's record of
   * it: the outcome handler above still runs and still files the result, which
   * is exactly what an owner outside the view is for.
   */
  onCleanup(() => {
    disposed = true;
    activeRun?.cancel();
  });

  return (
    <PageStack>
      <PageHeader
        title="Activity"
        description="A long-running operation owned by the shell, tracked by core, and observed from here."
        actions={
          <Stack direction="row" spacing={1}>
            <Button variant="contained" disabled={!canStart()} onClick={start}>
              Start walk
            </Button>
            <Button variant="outlined" disabled={!isRunning()} onClick={requestCancel}>
              Cancel
            </Button>
            <Button
              variant="text"
              disabled={isRunning() || snapshot().state === ActivityState.Idle}
              onClick={reset}
            >
              Reset
            </Button>
          </Stack>
        }
      />

      <Show when={shell.loading}>
        <LoadingState label="Asking the shell what it is" />
      </Show>

      <Show when={shell() !== undefined && !isDesktop()}>
        <Alert severity="info">
          Walking a folder is a desktop capability. This is the browser delivery, so the controls
          below stay disabled - any number shown here would have been invented, and an invented
          count is indistinguishable from a measured one. Run <code>pnpm dev:desktop</code>.
        </Alert>
      </Show>

      <Card variant="outlined">
        <CardContent>
          <SectionHeader
            title="Folder to walk"
            subtitle="An absolute path on this machine. The shell reads it; this package never does."
          />
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ flexWrap: 'wrap' }}>
              <TextField
                label="Root folder"
                placeholder="C:\Users\you\Projects"
                value={root()}
                disabled={!isDesktop() || isRunning()}
                onChange={(event) => setRoot((event.target as HTMLInputElement).value)}
                helperText="Nothing is written. The walk only counts."
                sx={{ minWidth: 320, flexGrow: 1 }}
              />
              <Button
                variant="outlined"
                startIcon={<BiRegularFolderOpen />}
                disabled={isRunning()}
                onClick={() => void chooseFolder()}
              >
                Choose folder
              </Button>
            </Stack>
            <Show when={pickerNote()}>
              {(note) => (
                <Typography variant="caption" color="textSecondary">
                  {note()}
                </Typography>
              )}
            </Show>
          </Stack>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent>
          <SectionHeader
            title="Walk"
            subtitle="Idle, running, cancelled, finished - the four states core publishes, each rendered as itself."
          />
          <Switch>
            <Match when={snapshot().state === ActivityState.Idle}>
              <EmptyState
                icon={<BiRegularFolderOpen />}
                title="Nothing has been walked yet"
                description={
                  isDesktop()
                    ? 'Choose a folder and start the walk. Progress appears here as the shell reports it.'
                    : 'The desktop delivery is what performs the walk. Nothing has been counted in this tab.'
                }
                actionLabel={canStart() ? 'Start walk' : undefined}
                onAction={canStart() ? start : undefined}
              />
            </Match>

            <Match when={snapshot().state === ActivityState.Running}>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <StatusMark
                    tone={activityTone(snapshot().state)}
                    label={activityLabel(snapshot().state)}
                  />
                  <Typography variant="body2">{snapshot().label}</Typography>
                </Stack>

                {/*
                  Indeterminate while the total is zero, which core documents as
                  "not known yet" - and for this operation it never becomes
                  known, because discovering it is what the walk is for. A
                  percentage bar here would be a number the app made up. The
                  count below is the real progress signal, and it moves.
                */}
                <LinearProgress
                  variant={snapshot().total > 0 ? 'determinate' : 'indeterminate'}
                  value={
                    snapshot().total > 0
                      ? (snapshot().completed / snapshot().total) * 100
                      : undefined
                  }
                />
                <Typography variant="body2">
                  {formatCount(snapshot().completed)} items counted
                </Typography>
                <Show when={snapshot().total === 0}>
                  <Typography variant="caption" color="textSecondary">
                    The total is unknown until the walk finishes, so the bar cannot show a
                    percentage.
                  </Typography>
                </Show>
                <Show when={snapshot().detail}>
                  {(detail) => (
                    <Typography variant="caption" color="textSecondary">
                      {detail()}
                    </Typography>
                  )}
                </Show>

                <Button variant="outlined" onClick={requestCancel} sx={{ alignSelf: 'flex-start' }}>
                  Cancel
                </Button>
              </Stack>
            </Match>

            <Match when={snapshot().state === ActivityState.Cancelled}>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <StatusMark
                    tone={hostError() ? 'error' : activityTone(snapshot().state)}
                    label={hostError() ? 'Stopped by the shell' : activityLabel(snapshot().state)}
                  />
                  <Typography variant="body2">{snapshot().label}</Typography>
                </Stack>

                <Show
                  when={hostError()}
                  fallback={
                    <Alert severity="warning">
                      You stopped the walk. The count below is true of the part that was walked, not
                      of the folder.
                    </Alert>
                  }
                >
                  {(message) => (
                    <ErrorState
                      message={message()}
                      onRetry={canStart() ? start : undefined}
                      retryLabel="Try again"
                    />
                  )}
                </Show>

                <Typography variant="body2">
                  {formatCount(snapshot().completed)} items counted before it stopped
                </Typography>
                <Show when={snapshot().detail}>
                  {(detail) => (
                    <Typography variant="caption" color="textSecondary">
                      {detail()}
                    </Typography>
                  )}
                </Show>

                <Button
                  variant="contained"
                  disabled={!canStart()}
                  onClick={start}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Walk it again
                </Button>
              </Stack>
            </Match>

            <Match when={snapshot().state === ActivityState.Finished}>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <StatusMark
                    tone={activityTone(snapshot().state)}
                    label={activityLabel(snapshot().state)}
                  />
                  <Typography variant="body2">{snapshot().label}</Typography>
                </Stack>
                <Typography variant="body2">
                  {formatCount(snapshot().completed)} items counted
                </Typography>
                <Show when={snapshot().detail}>
                  {(detail) => <Typography variant="body2">{detail()}</Typography>}
                </Show>
                <Button variant="outlined" onClick={reset} sx={{ alignSelf: 'flex-start' }}>
                  Walk something else
                </Button>
              </Stack>
            </Match>
          </Switch>
        </CardContent>
      </Card>
    </PageStack>
  );
};

export default ActivityPage;
