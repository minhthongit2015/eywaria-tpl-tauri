import { For, type Component } from 'solid-js';
import { Card, CardContent, Stack, Typography } from '@eywaria-libs/ui-library';
import {
  FeatureGrid,
  PageHeader,
  PageStack,
  SectionHeader,
  type FeatureItem,
} from '@eywaria-libs/ui-prebuilt/patterns';
import { eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';
import { Fact } from '../components/index.js';

const packageBoundaries: FeatureItem[] = [
  {
    title: 'packages/app',
    description:
      'This package. The product surface: the host port, the route table, the pages, and the app frame from ui-prebuilt. No entrypoint, no index.html, and no knowledge of Tauri.',
  },
  {
    title: 'packages/web',
    description:
      'The browser delivery. An index.html and a one-line main.tsx that mounts the surface with the browser host.',
  },
  {
    title: 'packages/desktop',
    description:
      'The Tauri delivery. The same one-line mount, plus the only implementation of the host port that touches @tauri-apps, and the Rust side it talks to.',
  },
  {
    title: 'packages/core',
    description:
      'UI-free and renderer-free. Owns the app identity, the declared runtime surface, and the activity state machine that this surface only renders.',
  },
  {
    title: 'packages/eywarian',
    description:
      'The code-level Eywaria definition, and the API proxy that publishes the same core instance under its core branch.',
  },
  {
    title: 'packages/client',
    description: 'Transport, connection lifecycle, and registration of the supplied definition.',
  },
  {
    title: 'packages/test',
    description: 'Every test file in the workspace; no production package ships its own.',
  },
];

const boundaryRules: readonly string[] = [
  'The product surface declares what it needs from a shell as an interface; each delivery implements it.',
  'Nothing under packages/app imports @tauri-apps - that import is what would make the browser build unbuildable and every test need a window.',
  'A capability the browser lacks is reported as absent, never simulated with a stand-in value.',
  'A long-running shell operation reports progress through a callback and ends through a handle that can cancel it.',
  'The state of that operation lives in core, not in a page signal: core carries the run id that discards a progress packet arriving after a cancel.',
];

/**
 * Why the workspace is shaped the way it is.
 *
 * Kept as a route rather than a README because the shape is the thing a reader
 * has to hold in their head before their first change, and a file in the repo
 * root is read once, by the person who generated the template.
 */
const AboutPage: Component = () => {
  const info = eywariaTplTauriCoreAPI.info;

  return (
    <PageStack>
      <PageHeader
        title={`About ${info.name}`}
        description="One product surface, two deliveries, and the narrow seam between them."
      />

      <Card variant="outlined">
        <CardContent>
          <SectionHeader title="This build" subtitle="From core's info branch." />
          <Stack spacing={1}>
            <Fact label="Eywarian id" value={info.id} />
            <Fact label="Version" value={info.version} />
          </Stack>
          <Typography variant="body2" component="p">
            {info.description}
          </Typography>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent>
          <SectionHeader
            title="Package boundaries"
            subtitle="What each package is allowed to own."
          />
          <FeatureGrid features={packageBoundaries} columns={2} />
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent>
          <SectionHeader
            title="The rules that hold it together"
            subtitle="Each one exists because breaking it produced a bug that looked like something else."
          />
          <Stack spacing={1} component="ul">
            <For each={boundaryRules}>
              {(rule) => (
                <Typography variant="body2" component="li">
                  {rule}
                </Typography>
              )}
            </For>
          </Stack>
        </CardContent>
      </Card>
    </PageStack>
  );
};

export default AboutPage;
