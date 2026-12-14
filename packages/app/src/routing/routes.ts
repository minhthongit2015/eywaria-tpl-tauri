/**
 * Every address this product answers, named once.
 *
 * The route table in `app.tsx` and every `href` in a page read from here, so a
 * renamed path cannot leave a dead link behind in a page nobody opened during
 * review.
 */
export const APP_ROUTES = Object.freeze({
  overview: '/',
  activity: '/activity',
  settings: '/settings',
  about: '/about',
});

export type AppRoutePath = (typeof APP_ROUTES)[keyof typeof APP_ROUTES];
