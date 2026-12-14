import { Match, Show, Switch, createResource, type Component } from 'solid-js';
import {
  Button,
  Card,
  CardContent,
  LinearProgress,
  Stack,
  StatusMark,
  Typography,
  ErrorState,
  LoadingState,
} from '@eywaria-libs/ui-library';
import { PageHeader, PageStack, SectionHeader } from '@eywaria-libs/ui-prebuilt/patterns';
import { ActivityState, eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';
import { Fact } from '../components/index.js';
import { useAppHost } from '../host/appHostContext.jsx';
import { activityLabel, activityTone, useActivitySnapshot } from '../activityPresentation.js';
import { ONLY_IN_DESKTOP_SHELL, surfaceLabel, surfaceTone } from '../runtimePresentation.js';
import { APP_ROUTES } from '../routing/index.js';
import { formatCount } from '../format.js';

/**
 * What this build is, and which of the two deliveries is showing it.
 *
 * The first question of every desktop-app bug report is "were you in the app or
 * in the browser", and the same `packages/app` answers both. Two sources, each
 * asked for what it alone knows: core's `runtime` branch for the surface the
 * delivery *declared*, and the host port for the shell facts only a shell has.
 * Neither sniffs `window`, so both stay true in a test that supplies its own
 * host.
 */
const OverviewPage: Component = () => {
  const host = useAppHost();
  const info = eywariaTplTauriCoreAPI.info;
  const activity = useActivitySnapshot();

  const [shell, { refetch }] = createResource(async () => {
    const reported = await host.readRuntime();
    return { reported, descriptor: eywariaTplTauriCoreAPI.runtime.describe() };
  });

  return (
    <PageStack>
      <PageHeader
        title={info.name}
        description={info.description}
        actions={
          <Button variant="contained" href={APP_ROUTES.activity}>
            Open activity
          </Button>
        }
      />

      <Card variant="outlined">
        <CardContent>
          <SectionHeader
            title="Identity"
            subtitle="Compile-time constants from core, and the id the Eywaria server keys this product by."
          />
          <Stack spacing={1}>
            <Fact label="Eywarian id" value={info.id} />
            <Fact label="Name" value={info.name} />
            <Fact label="Version" value={info.version} />
          </Stack>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent>
          <SectionHeader
            title="Running delivery"
            subtitle="Declared by the delivery to core, and described by the shell through the host port."
            action={{ label: 'Re-read', onClick: () => void refetch() }}
          />
          <Switch>
            <Match when={shell.loading}>
              <LoadingState label="Asking the shell what it is" />
            </Match>

            <Match when={shell.error}>
              <ErrorState
                message={
                  shell.error instanceof Error ? shell.error.message : 'The shell did not answer.'
                }
                onRetry={() => void refetch()}
              />
            </Match>

            <Match when={shell()}>
              {(read) => (
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <StatusMark
                      tone={surfaceTone(read().descriptor.surface)}
                      label={surfaceLabel(read().descriptor.surface)}
                    />
                    <Typography variant="body2">{read().reported.shellName}</Typography>
                  </Stack>

                  <Show when={!read().descriptor.declared}>
                    <Typography variant="caption" color="textSecondary">
                      Core has not been told which delivery is running. That is what
                      <code> mountApp </code> does before the first paint, so seeing this means the
                      host could not be read.
                    </Typography>
                  </Show>

                  <Fact
                    label="Shell version"
                    value={read().reported.shellVersion}
                    absent="a browser tab has no shell to version"
                  />
                  <Fact
                    label="Operating system"
                    value={read().reported.osName}
                    absent={ONLY_IN_DESKTOP_SHELL}
                  />
                  <Fact
                    label="OS version"
                    value={read().reported.osVersion}
                    absent={ONLY_IN_DESKTOP_SHELL}
                  />
                  <Fact
                    label="Packaged version"
                    value={read().reported.appVersion}
                    absent="nothing was packaged - this is the dev server"
                  />

                  <Show when={!read().descriptor.desktopShell}>
                    <Typography variant="caption" color="textSecondary">
                      Run <code>pnpm dev:desktop</code> to see the same pages inside the Tauri
                      window, where these values exist.
                    </Typography>
                  </Show>
                </Stack>
              )}
            </Match>
          </Switch>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent>
          <SectionHeader
            title="Current activity"
            subtitle="Read from core, which owns the run - not from this page."
          />
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1} alignItems="center">
              <StatusMark
                tone={activityTone(activity().state)}
                label={activityLabel(activity().state)}
              />
              <Show
                when={activity().label}
                fallback={
                  <Typography variant="body2" color="textSecondary">
                    Nothing has been run yet.
                  </Typography>
                }
              >
                {(label) => <Typography variant="body2">{label()}</Typography>}
              </Show>
            </Stack>

            <Show when={activity().state === ActivityState.Running}>
              {/*
                Core documents `total === 0` as "the total is not known yet -
                render a spinner, not a 0% bar", and this operation never knows
                its total until it ends. A determinate bar here would be a
                percentage the app invented.
              */}
              <LinearProgress
                variant={activity().total > 0 ? 'determinate' : 'indeterminate'}
                value={
                  activity().total > 0 ? (activity().completed / activity().total) * 100 : undefined
                }
              />
            </Show>

            <Show when={activity().state !== ActivityState.Idle}>
              <Typography variant="body2">
                {formatCount(activity().completed)} counted
                {activity().total > 0 ? ` of ${formatCount(activity().total)}` : ''}
              </Typography>
            </Show>

            <Show when={activity().detail}>
              {(detail) => (
                <Typography variant="caption" color="textSecondary">
                  {detail()}
                </Typography>
              )}
            </Show>
          </Stack>
        </CardContent>
      </Card>
    </PageStack>
  );
};

export default OverviewPage;
