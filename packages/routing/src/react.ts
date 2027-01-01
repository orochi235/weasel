/**
 * @weasel-js/routing/react — the React seam.
 *
 * `useGestureDispatcher` is the only code in the kit that assembles a
 * `DispatcherContext` and pumps DOM events into it; everything else here is a
 * provider it reads from. React is an optional peer of this package, so a
 * kernel that drives routing itself imports only the main entry and never
 * loads any of this.
 *
 * @packageDocumentation
 */
export { useGestureDispatcher, type LiveBindingResolver } from './interactions/dispatcher/useGestureDispatcher';
export { usePageActions } from './interactions/dispatcher/surface/usePageActions';
export { useControlDrags, type StartControlDrag } from './interactions/controlDrag/useControlDrags';
export type { ControlDragPress } from './interactions/controlDrag/controlDragInput';
export type {
  UseGestureDispatcherOptions, DispatcherChannels, HeldPointerFeed,
} from './interactions/dispatcher/useGestureDispatcher';

export { ActionsProvider, ActionsScope, useActionsRegistry, useAction } from './interactions/actions/ActionsProvider';
export { useCommand } from './interactions/actions/useCommand';
export { lastOperationOf, useLastOperation, useLastOperationStore } from './interactions/actions/useLastOperation';
export { actionScopeOf } from './interactions/actions/actionScope';
export type { ActionScope } from './interactions/actions/actionScope';
export type { CommandBaseOptions, CommandOptions, CommandSettings, SettingsCommandOptions, VariantCommandOptions } from './interactions/actions/useCommand';
export { useMenuHost, useMenus } from './menus/MenuHostContext';
export { InputScope, useYoke, Yoke } from './interactions/actions/inputScope';
export type { InputScopeProps, YokeProps } from './interactions/actions/inputScope';
export { useOngoingAction } from './interactions/actions/useOngoingAction';
export { useOpenKeymap } from './keymaps/useOpenKeymap';
export type { OngoingAction, OngoingActionOptions } from './interactions/actions/useOngoingAction';
export {
  DepRank, DepRegistryProvider, DepRegistryScope, useDepRegistry, useOptionalDepRegistry, useDepSource,
} from './interactions/actions/depRegistry';
export type { DepRegistry } from './interactions/actions/depRegistry';
export type { MovableNode, ScopeNode, ScopeTree } from './interactions/actions/scopeNode';
export type { ActionsNode } from './interactions/actions/ActionsProvider';
export type { DepNode } from './interactions/actions/depNode';
export type { LastOperationHost, LastOperationKeeper } from './interactions/actions/lastOperation';
export {
  ActiveToolContextProvider, ActiveToolContextProviderIfRoot, ActiveToolScope,
  useActiveToolContext, useOptionalActiveToolContext,
} from './interactions/actions/activeToolContext';
export type {
  ActiveToolContextValue, ActiveToolContextProviderProps, HotkeyHold,
} from './interactions/actions/activeToolContext';
export type { ToolNode } from './interactions/actions/activeToolContext';

export {
  PointerBoundary, PointerContextProvider, PointerScope, createPointerStore, usePointerContext, usePointerPosition,
} from './ambient/PointerContext';
export type { PointerContextValue, PointerWorldPos } from './ambient/PointerContext';
export {
  SelectionContextProvider, SelectionContextProviderIfRoot, SelectionScope, useSelectionContext, usePublishSelection,
} from './ambient/SelectionContext';
export type { SelectionContextValue } from './ambient/SelectionContext';

export { useTools, alwaysOn } from './tools/useTools';
export type { UseToolsOptions, ToolsApi } from './tools/useTools';
export { ToolsScope, usePublishTools, useScopedTools } from './tools/toolsScope';
export { useElementSize } from './viewport/useElementSize';
export { useHandleDrag } from './interactions/handleDrag/handleDrag';
export type {
  HandleDragEnd, HandleDragPoint, UseHandleDragOptions, UseHandleDragReturn,
} from './interactions/handleDrag/handleDrag';
export type { ElementSize, ElementSizeOptions } from './viewport/useElementSize';
export {
  useCanvasToolOptionValues, useToolOptionParams, useToolOptionTunings, useToolOptionValues,
} from './tools/useToolOptionValues';
export { useContributions } from './contributions/useContributions';
export { useOffhandAction } from './contributions/useOffhandAction';
export type { ContributionsApi, UseContributionsOptions } from './contributions/useContributions';
