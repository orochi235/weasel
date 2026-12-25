/**
 * @weasel-js/devtools — a panel that reads and steers every `<SceneCanvas>` on
 * a page that took the `devtools` contribution (`@weasel-js/devtools/hook`).
 * Mount `DevtoolsPanel` over any transport; `connectDevtools` is the same
 * protocol client without React. The messages and transports are
 * `@weasel-js/devtools/protocol`.
 *
 * Beside the panel, views over a canvas held in the same page: its tools
 * (`useToolReflection`, `ToolTable`), actions (`ActionTable`), routes
 * (`RouteTable`), binding conflicts (`ConflictTable`), and how an input
 * resolves (`ResolutionView`).
 *
 * @packageDocumentation
 */
export { connectDevtools, createDevtoolsClient, DevtoolsRequestError } from './client';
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
export { slottedTools, toolSetSignature, useToolReflection } from './toolkit/useToolReflection';
export type { ToolReflection, ToolReflectionScope, ToolSlot, ToolSlots } from './toolkit/useToolReflection';
export { ToolTable } from './toolkit/ToolTable';
export type { ToolTableProps } from './toolkit/ToolTable';
export { ActionTable } from './toolkit/ActionTable';
export type { ActionTableProps } from './toolkit/ActionTable';
export { RouteTable } from './toolkit/RouteTable';
export type { RouteTableProps } from './toolkit/RouteTable';
export { ConflictTable } from './toolkit/ConflictTable';
export type { ConflictTableProps } from './toolkit/ConflictTable';
export { ResolutionView } from './toolkit/ResolutionView';
export type { ResolutionViewProps } from './toolkit/ResolutionView';
export type {
  ResolutionGesture, ResolutionHoverMotion, ResolutionInput, ResolutionMods, ResolutionPinchDirection, ResolutionWheelDirection,
} from './toolkit/resolutionInput';
