import type { Component } from 'solid-js';
import { ErrorPage } from '@eywaria-libs/ui-prebuilt/templates/site';

/**
 * Mounted for any path the route table does not match, so a stale or mistyped
 * address is answered instead of rendering the shell around an empty content
 * area - which reads as a broken application rather than a wrong address.
 */
const NotFoundPage: Component = () => <ErrorPage code={404} />;

export default NotFoundPage;
