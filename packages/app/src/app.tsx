import {
  BiRegularCog,
  BiRegularHome,
  BiRegularInfoCircle,
  BiRegularPulse,
} from '@eywaria-libs/icons/bi';
import { createAppComposite } from '@eywaria-libs/ui-prebuilt/infrastructure';
import { eywariaTplTauriCoreAPI } from '@eywaria-tpl-tauri/core';
import { ACCOUNT_ROUTE_PATH, AccountEntry } from './account/index.js';
import { APP_ROUTES } from './routing/index.js';

/**
 * The whole application frame - bootstrap, providers, router, theme shell, and
 * the responsive app chrome - comes from this one call.
 *
 * The template supplies only what is genuinely product-specific: the route
 * table, the navigation wording, and the pages. Rebuilding the frame locally is
 * a contract violation, not a style choice: the shared frame is where
 * responsiveness, the appearance switch, keyboard reachability, and the
 * catch-all route are already solved, and a hand-rolled copy inherits none of
 * the fixes made to it later.
 *
 * `layout: "responsive"` rather than `"dashboard"`, even though this is a
 * desktop product. A desktop window is resizable down to a phone's width, and
 * the very same `packages/app` is what the browser delivery renders - a frame
 * that only reflows above a breakpoint would ship a broken half-width window
 * and a broken browser tab from the one decision.
 */
export const App = createAppComposite({
  layout: 'responsive',
  title: eywariaTplTauriCoreAPI.info.name,
  brandSubtitle: 'SolidJS + Tauri template',
  routes: [
    {
      path: APP_ROUTES.overview,
      label: 'Overview',
      icon: BiRegularHome,
      description: 'What this build is and which delivery is running it.',
      component: () => import('./pages/OverviewPage.jsx'),
    },
    {
      path: APP_ROUTES.activity,
      label: 'Activity',
      section: 'Operations',
      icon: BiRegularPulse,
      description: 'Run the shell operation, watch it, stop it.',
      component: () => import('./pages/ActivityPage.jsx'),
    },
    {
      path: APP_ROUTES.settings,
      label: 'Settings',
      section: 'Administration',
      icon: BiRegularCog,
      component: () => import('./pages/SettingsPage.jsx'),
    },
    {
      path: APP_ROUTES.about,
      label: 'About',
      section: 'Administration',
      icon: BiRegularInfoCircle,
      component: () => import('./pages/AboutPage.jsx'),
    },
    // The shared account pages (sign-in, register, forgot and reset password, verify email, confirm email
    // change, profile, provider return): no label, so they are a route and not a destination.
    {
      path: ACCOUNT_ROUTE_PATH,
      component: () =>
        import('@eywaria-libs/ui-integrations/account-menu').then((kit) => ({
          default: kit.AccountPagesRoute,
        })),
    },
  ],
  // Read when the shell renders, inside the accounts provider and the router: an element written here
  // would be created at import, before either exists.
  get userMenu() {
    return <AccountEntry />;
  },
  bottomNavigationIds: [
    APP_ROUTES.overview,
    APP_ROUTES.activity,
    APP_ROUTES.settings,
    APP_ROUTES.about,
  ],
  notFound: () => import('./pages/NotFoundPage.jsx'),
});
