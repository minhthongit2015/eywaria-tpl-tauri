import { Match, Switch, createResource, type Component } from 'solid-js';
import {
  Card,
  CardContent,
  Grid,
  Stack,
  StatusMark,
  Typography,
  ErrorState,
  LoadingState,
} from '@eywaria-libs/ui-library';
import {
  PageHeader,
  PageStack,
  RecordTable,
  SectionHeader,
  type RecordTableColumn,
} from '@eywaria-libs/ui-prebuilt/patterns';
import { eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';
import { Fact } from '../components/index.js';
import { useAppHost } from '../host/appHostContext.jsx';
import { ONLY_IN_DESKTOP_SHELL, surfaceLabel, surfaceTone } from '../runtimePresentation.js';

/** One shell-reported value, with where it came from and why it might be absent. */
interface ShellFactRow {
  readonly id: string;
  readonly label: string;
  readonly value: string | null;
  readonly absent: string;
  readonly source: string;
}

const shellFactColumns: readonly RecordTableColumn<ShellFactRow>[] = [
  { id: 'label', header: 'Property', identity: true, cell: (row) => row.label },
  {
    id: 'value',
    header: 'Value',
    // Absent, not blank: the sentence says which delivery could have answered.
    cell: (row) =>
      row.value ?? (
        <Typography variant="body2" color="textSecondary">
          <em>{row.absent}</em>
        </Typography>
      ),
  },
  { id: 'source', header: 'Read from', cell: (row) => row.source },
];

/**
 * What this product is configured as, and what the running delivery can tell it.
 *
 * Everything on this page is a real value from a real branch: core's `info`
 * constants, core's `runtime` descriptor, and the host port's shell report. Where
 * the browser delivery has no answer, the row says which delivery does rather
 * than showing a blank.
 *
 * Appearance is deliberately absent. The app frame already owns the theme
 * switch and puts it in the chrome, where it is reachable from a full-screen
 * view and from a dialog; a duplicate control on a `/settings` route would be a
 * second source of truth reachable from exactly one place.
 */
const SettingsPage: Component = () => {
  const host = useAppHost();
  const info = eywariaTplTauriCoreAPI.info;

  const [shell, { refetch }] = createResource(async () => {
    const reported = await host.readRuntime();
    return { reported, descriptor: eywariaTplTauriCoreAPI.runtime.describe() };
  });

  return (
    <PageStack>
      <PageHeader
        title="Settings"
        description="The product's own configuration, and what the delivery currently running can report."
      />

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card variant="outlined">
            <CardContent>
              <SectionHeader
                title="Application configuration"
                subtitle="Compile-time constants in packages/core. Editing them there changes them everywhere."
              />
              <Stack spacing={1}>
                <Fact label="Eywarian id" value={info.id} />
                <Fact label="Display name" value={info.name} />
                <Fact label="Version" value={info.version} />
              </Stack>
              <Typography variant="caption" color="textSecondary" component="p">
                The id is the string the scaffolder rewrites when a project is generated, and the
                key the Eywaria server files this product under. Two products sharing it are
                silently bound to one entity.
              </Typography>
              <Typography variant="body2" component="p">
                {info.description}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card variant="outlined">
            <CardContent>
              <SectionHeader
                title="Runtime descriptor"
                subtitle="Declared by the delivery at boot, not sniffed from the page."
                action={{ label: 'Re-read', onClick: () => void refetch() }}
              />
              <Switch>
                <Match when={shell.loading}>
                  <LoadingState label="Reading the runtime descriptor" />
                </Match>

                <Match when={shell.error}>
                  <ErrorState
                    message={
                      shell.error instanceof Error
                        ? shell.error.message
                        : 'The shell did not answer.'
                    }
                    onRetry={() => void refetch()}
                  />
                </Match>

                <Match when={shell()}>
                  {(read) => (
                    <Stack spacing={1.5}>
                      <StatusMark
                        tone={surfaceTone(read().descriptor.surface)}
                        label={surfaceLabel(read().descriptor.surface)}
                      />
                      <Fact label="Surface" value={read().descriptor.surface} />
                      <Fact
                        label="Declared"
                        value={read().descriptor.declared ? 'yes' : 'no - core is still unknown'}
                      />
                      <Fact
                        label="Desktop shell"
                        value={read().descriptor.desktopShell ? 'yes' : 'no'}
                      />
                    </Stack>
                  )}
                </Match>
              </Switch>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Card variant="outlined">
        <CardContent>
          <SectionHeader
            title="What the shell reports"
            subtitle="Through the host port. A browser tab genuinely has none of these."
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
                <RecordTable
                  caption="Values reported by the running shell"
                  columns={shellFactColumns}
                  rows={
                    [
                      {
                        id: 'shellName',
                        label: 'Shell',
                        value: read().reported.shellName,
                        absent: ONLY_IN_DESKTOP_SHELL,
                        source: 'AppHost.readRuntime()',
                      },
                      {
                        id: 'shellVersion',
                        label: 'Shell version',
                        value: read().reported.shellVersion,
                        absent: 'a browser tab has no shell to version',
                        source: 'AppHost.readRuntime()',
                      },
                      {
                        id: 'osName',
                        label: 'Operating system',
                        value: read().reported.osName,
                        absent: ONLY_IN_DESKTOP_SHELL,
                        source: 'AppHost.readRuntime()',
                      },
                      {
                        id: 'osVersion',
                        label: 'OS version',
                        value: read().reported.osVersion,
                        absent: ONLY_IN_DESKTOP_SHELL,
                        source: 'AppHost.readRuntime()',
                      },
                      {
                        id: 'appVersion',
                        label: 'Packaged version',
                        value: read().reported.appVersion,
                        absent: 'nothing was packaged - this is the dev server',
                        source: 'AppHost.readRuntime()',
                      },
                    ] satisfies readonly ShellFactRow[]
                  }
                />
              )}
            </Match>
          </Switch>
        </CardContent>
      </Card>
    </PageStack>
  );
};

export default SettingsPage;
