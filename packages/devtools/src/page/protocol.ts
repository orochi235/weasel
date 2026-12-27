/**
 * The messages a devtools panel and a page running weasel exchange. Plain
 * data only, so the same messages cross a direct call or `window.postMessage`.
 */
import type { DebugFeature } from '@weasel-js/core';
import type { SerializedValue } from './serialize';

/** Bumped on any change a panel built against the previous number would misread. */
export const DEVTOOLS_PROTOCOL = 2;

/** How long a panel waits for a page's `sup` once it says `yo`, in ms, before the connection fails. A transport that
 *  opens the connection afresh under its client, such as an extension's port reconnecting, holds to the same limit. */
export const DEVTOOLS_HANDSHAKE_TIMEOUT_MS = 5000;

/** An `error` reply's `code` when the request names a node the scene does not hold. */
export const NO_NODE = 'no-node';

/** The areas of a root a `changed` notice reports. */
export type DevtoolsArea = 'scene' | 'selection' | 'view' | 'tool' | 'trace' | 'registry' | 'history';

/** One mounted `<SceneCanvas>`. */
export interface DevtoolsRootInfo {
  id: string;
  /** The canvas's `aria-label` or DOM id, else the nearest `<DevtoolsLabel>`'s value, else the nearest labeled
   *  ancestor's `aria-label`, else its root id. */
  label: string;
  dimension: '2d' | '3d';
}

/** Debug overlay features a panel turns on or off over the canvas's own `debug` prop. A flag left undefined
 *  keeps whatever the panel set it to before, as an absent one does. */
export type DevtoolsOverlays = Partial<Record<DebugFeature, boolean>>;

/** A request a panel sends about one root. */
export type DevtoolsRequest = { protocol: number; requestId: number; rootId: string; session?: string } & (
  | { type: 'get-children'; nodeId?: string }
  | { type: 'get-node'; nodeId: string }
  | { type: 'get-state' }
  /** Coord records come back only when `coordCursor` is given. */
  | { type: 'get-trace'; cursor: number; coordCursor?: number }
  | { type: 'get-frame' }
  | { type: 'get-registry' }
  /** The stack's entry labels come back only when `historyEntries` is true. */
  | { type: 'get-history'; cursor: number; historyEntries?: boolean }
  | { type: 'select'; ids: string[] }
  | { type: 'highlight'; ids: string[] }
  | { type: 'set-tool'; toolId: string | null }
  | { type: 'set-overlays'; overlays: DevtoolsOverlays }
);

/**
 * Every message a panel sends the page. `session` names the connection a `yo` opens: the page tags every message
 * it sends that connection with it, so a panel sharing a channel with another hears only its own, and a `bye`
 * naming another connection closes nothing. An untagged `bye` closes only an untagged connection.
 */
export type PanelMessage =
  | { type: 'yo'; protocol: number; session?: string }
  /** The panel is closing: drop its overlays and highlight, and stop tracing for it. */
  | { type: 'bye'; protocol: number; session?: string }
  | DevtoolsRequest;

/** Every message the page sends a panel, tagged with the `session` the panel's `yo` named, if it named one. */
export type PageMessage = { session?: string } & (
  | { type: 'sup'; protocol: number; kitVersion: string; roots: DevtoolsRootInfo[] }
  | { type: 'root-added'; protocol: number; root: DevtoolsRootInfo }
  | { type: 'root-removed'; protocol: number; rootId: string }
  /** Each changed area with its new version. At most one per root per frame. */
  | { type: 'changed'; protocol: number; rootId: string; areas: Partial<Record<DevtoolsArea, number>> }
  | { type: 'result'; protocol: number; requestId: number; result: DevtoolsResult }
  /** `requestId` is null for a message that was not a request. `code` names a refusal a panel acts on, such as
   *  {@link NO_NODE}; a page that predates codes sends none, and a newer one may send others. */
  | { type: 'error'; protocol: number; requestId: number | null; message: string; code?: string }
);

/** One child row of the scene tree. `nodeId` absent asks for the top level. */
export interface DevtoolsNodeSummary {
  id: string;
  kind: 'mark' | 'group';
  layer: string;
  childCount: number;
  /** Whether the canvas hides or locks the node, through its own flag, an ancestor's, or its layer's. */
  hidden: boolean;
  locked: boolean;
  /** The node's own flag: pickability does not pass down a subtree. */
  pickable: boolean;
}

/** A node as `get-node` returns it: its row in the tree, plus its parent, pose and data. */
export interface DevtoolsNodeDetail extends DevtoolsNodeSummary {
  parent: string | null;
  pose: SerializedValue;
  data: SerializedValue;
}

/** What `get-state` returns about a root. */
export interface DevtoolsRootState {
  selection: string[];
  view: SerializedValue;
  activeTool: string | null;
  tools: string[];
  /** The debug overlay features in effect: the canvas's own, with the panel's over them. */
  overlays: DevtoolsOverlays;
  /** Probes registered through the test hook, by name. */
  probes: Record<string, SerializedValue>;
}

/** What `get-trace` returns: the records after the cursor, and the cursor to send next. */
export interface DevtoolsTraceSlice {
  entries: SerializedValue[];
  cursor: number;
  /** What a press at the pointer would do; null when the pointer is off the canvas, while a pointer is
   *  held or a gesture is in flight, or when the trace was not recording at the last hover. */
  live: SerializedValue;
  coords?: { entries: SerializedValue[]; cursor: number };
}

/** One gesture-to-action binding, as a tool, an always-on entry or an action declares it. */
export interface DevtoolsBinding {
  actionId: string;
  /** The `GestureSpec` as written. */
  spec: SerializedValue;
  /** The spec in the route grammar, one string per route it expands to. */
  routes: string[];
  /** The binding's `BindingOptions`: params, roles, views. */
  opts: SerializedValue;
}

/** A tool or other contribution the canvas's dispatcher assembles bindings from. */
export interface DevtoolsToolEntry {
  id: string;
  /** A switchable tool, an always-on entry, or one a `features` preset brought. */
  slot: 'tool' | 'ambient' | 'contribution';
  label: string;
  /** The icon's qualified name, and its mark's after ` + ` when it has one. */
  icon: string | null;
  group: string | null;
  shortcut: string | null;
  /** Every key that holds it engaged while pressed, joined with ` / `. */
  hotkey: string | null;
  hidden: boolean;
  cursor: SerializedValue;
  eligibility: SerializedValue;
  bindings: DevtoolsBinding[];
  /** Ids of the actions it brings with it. */
  actions: string[];
  /** Names of the deps it registers. */
  deps: string[];
  hasOverlay: boolean;
}

/** One of the ways an action runs, as a menu or a palette lists it. */
export interface DevtoolsActionVariant {
  key: string;
  label: string;
  icon: string | null;
  params: SerializedValue;
  /** `true`, or the reason it is disabled, asked with `params`. Absent from a page that asked the action alone. */
  enabled?: true | string;
  /** Whether it reads as pressed, asked with `params`; null for an action with no pressed state. Absent as `enabled` is. */
  active?: boolean | null;
}

/** A registered action. `enabled` and `active` are asked when the registry is read. */
export interface DevtoolsActionEntry {
  id: string;
  label: string;
  icon: string | null;
  group: string | null;
  tags: string[];
  shortcut: string | null;
  /** Which binding scope its own bindings ride. */
  scope: 'hotkey' | 'ambient';
  invoker: 'immediate' | 'ongoing' | null;
  requires: string[];
  variants: DevtoolsActionVariant[];
  /** `true`, or the reason it is disabled, asked with no params: a variant may answer differently. */
  enabled: true | string;
  /** Asked with no params, as `enabled` is. Null for an action with no pressed state. */
  active: boolean | null;
  hasPreview: boolean;
  /** The eligibility rule, or null for always eligible. */
  eligible: SerializedValue;
  bindings: DevtoolsBinding[];
}

/** A dep name the canvas's registry answers. */
export interface DevtoolsDepEntry {
  name: string;
  /** How many scopes above the canvas's own its live source sits: 0 for the canvas's. */
  depth: number;
  /** How many sources are stacked under the name there, the live one included. */
  stacked: number;
}

/** What `get-registry` returns: what one canvas has registered. */
export interface DevtoolsRegistry {
  tools: DevtoolsToolEntry[];
  actions: DevtoolsActionEntry[];
  deps: DevtoolsDepEntry[];
  /** The node routing kinds a binding's `kind:` target can name, in classify order. */
  routingKinds: string[];
}

/** One op of a recorded history step. */
export interface DevtoolsHistoryOp {
  /** The op's registered name, `'kit:setPose'` and the like; `'?'` for an op with none. */
  kind: string;
  /** The node ids its args address, up to `HISTORY_RECORD_LIMITS.targets`. */
  targets: string[];
  /** How many node ids its args address: `targets` may hold fewer. Absent from a page that never cut them. */
  targetCount?: number;
  summary: SerializedValue;
}

/** One change to a scene's history: an edit recorded, merged, undone, redone or jumped across. */
export interface DevtoolsHistoryRecord {
  ts: number;
  step: 'push' | 'coalesce' | 'undo' | 'redo' | 'goto' | 'branch' | 'prune' | 'drop' | 'clear' | 'restore' | 'discard';
  /** The entries the step pushed, merged into or walked across, in the order it touched them. For a step that applies
   *  something (a push, a coalesce, an undo, a redo, a goto), each entry's ops are what the step applied for it: a
   *  coalesce's own, an undo's inverses. For the rest, they are the entry's forward ops. */
  entries: { id: string; label: string; opCount: number; ops: DevtoolsHistoryOp[] }[];
  /** What the step applied for no entry: a session's discard, or a canceled journal's edits no entry held. */
  applied?: { opCount: number; ops: DevtoolsHistoryOp[] };
  /** How many entries the step touched, and ops among them, or in `applied` when it has that: `entries` and each list
   *  of ops may hold fewer. */
  entryCount: number;
  opCount: number;
  /** Where the history stood after the step: entries applied, and entries in all. */
  position: { index: number; total: number };
}

/** What `get-history` returns: the steps after the cursor, the cursor to send next, and where the history stands. */
export interface DevtoolsHistorySlice {
  entries: DevtoolsHistoryRecord[];
  cursor: number;
  /** The scene's own stack, past any journal an ongoing edit holds open: `canUndo` means `index > 0`. */
  position: { index: number; total: number; canUndo: boolean; canRedo: boolean };
  /** Every entry on the stacks, oldest applied first, then the redoable ones. */
  historyEntries?: { id: string; label: string }[];
  /** Which scene the steps belong to: a count the page moves on each scene swap. A reader holding steps read under
   *  another value drops them, since they belong to a scene the canvas no longer shows. */
  scene?: number;
}

/** The body of a `result` reply; which one depends on the request it answers. */
export type DevtoolsResult =
  | DevtoolsNodeSummary[]
  | DevtoolsNodeDetail
  | DevtoolsRootState
  | DevtoolsTraceSlice
  | DevtoolsRegistry
  | DevtoolsHistorySlice
  | SerializedValue
  | null;
