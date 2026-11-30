/**
 * @weasel-js/devtools — a panel that reads and steers every `<SceneCanvas>` on
 * a page that took the `devtools` contribution (`@weasel-js/devtools/hook`).
 * Mount `DevtoolsPanel` over any transport; `connectDevtools` is the same
 * protocol client without React. The messages and transports are
 * `@weasel-js/devtools/protocol`.
 *
 * @packageDocumentation
 */
export { connectDevtools, createDevtoolsClient } from './client';
export type { DevtoolsClient, DevtoolsClientState, DevtoolsRequestBody, DevtoolsResultMap } from './client';
export { followTrace } from './trace';
export type { TraceFollower, TraceRead } from './trace';
export { followHistory } from './history';
export type { HistoryFollower } from './history';
export { DevtoolsPanel } from './DevtoolsPanel';
export type { DevtoolsPanelProps } from './DevtoolsPanel';
export type { DevtoolsTabId } from './tabs';
export { createInPagePanelTransport } from './inPageTransport';
export { RegistryBrowser } from './views/RegistryBrowser';
export type { RegistryBrowserEntry, RegistryBrowserPick, RegistryBrowserProps, RegistryCategory } from './views/RegistryBrowser';
export { GestureRoute, gestureRouteSegments } from './views/GestureRoute';
export type { GestureRouteProps, RouteSegment } from './views/GestureRoute';
