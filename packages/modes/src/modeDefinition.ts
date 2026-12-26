import {
  capabilitiesAllowed, capabilitiesAllowing, capabilitiesBarring,
  type AllowedCapabilities, type CapabilityPattern, type CapabilityTag,
} from './capabilities';

/** How a mode tints the workspace — the area around the page — so the user
 *  can see at a glance which mode is active. */
export interface WorkspaceVisual {
  readonly tint?: string;
  readonly gradient?: 'top-down' | 'bottom-up';
  readonly intensity?: number;
}

/** A mode's key chord (`'Escape'`, `'Mod+Alt+T'`), or one per platform: `apple` on macOS and iOS, `other`
 *  everywhere else. A platform left out has no key there, and the mode is left from a menu or the palette. */
export type ModeShortcut = string | { readonly apple?: string; readonly other?: string };

/** The chord `shortcut` names on an Apple platform or off one, or `undefined` for none. */
export function shortcutOn(shortcut: ModeShortcut | undefined, apple: boolean): string | undefined {
  if (shortcut === undefined || typeof shortcut === 'string') return shortcut;
  return apple ? shortcut.apple : shortcut.other;
}

/** How a mode is entered. */
export type ModeEntry = { readonly shortcut?: ModeShortcut } & ({
  /** `'double-click-target'`: double-clicking a node enters the mode on that node. Which nodes is
   *  `targets`; `createModeTriggersContribution` in `@weasel-js/core` turns the pair into a canvas binding. */
  readonly trigger: 'double-click-target';
  /** The routing kinds a double-click enters this mode on — the `Hit.kind` vocabulary a
   *  binding's `kind:<k>` target reads, so `'path'` or an app's own `'group'`. A trigger with no
   *  targets binds nothing, for a mode whose entry follows something else (text-edit, which the
   *  edit opening enters). */
  readonly targets?: readonly string[];
} | { readonly trigger?: never; readonly targets?: never });

/**
 * A mode: an app-level editing context that narrows which tools are usable and
 * how the workspace looks. Tools live inside modes; a tool is never "in" one.
 *
 * `kind` picks the lifecycle. A `soft` mode (path-edit, text-edit)
 * is a scoped context with no commit ceremony — while it is open every edit
 * inside it is independently undoable, and `exit` is non-destructive. A machine
 * lands the session as one undoable step on leaving unless it was made with
 * `journalSoftModes: () => false`. A `strict` mode
 * (free-transform, crop) is a transaction: the whole session collapses to one
 * undoable step and leaving requires an explicit `commit` or `cancel`.
 *
 * The shortcut fields (`entry`, `exit`, `discard`, `commit`, `cancel`) are {@link ModeShortcut}s that
 * `createModeShortcutsContribution` in `@weasel-js/routing` turns into dispatcher bindings,
 * each live only while the mode it acts on is (or, for `entry`, while another soft mode is).
 */
export interface ModeDefinitionFields {
  readonly id: string;
  /** Human-readable name for chrome — a breadcrumb, a status bar. Falls back
   *  to `id`; read it through {@link modeLabel}. */
  readonly label?: string;
  /** One sentence on what the mode is for, for a tooltip or a hint line. */
  readonly description?: string;
  /** What this mode allows beyond `IMPLICIT_CAPABILITIES`, as tags or patterns (`path.*`, `*.create`): a
   *  list, which refuses every tag it matches none of, or `{ except }`, which allows every tag but those it
   *  matches, an app's own included. */
  readonly allows: readonly CapabilityPattern[] | { readonly except: readonly CapabilityPattern[] };
  /** When true, out-of-target objects dim at the renderer layer. */
  readonly scoping: boolean;
  readonly workspace?: WorkspaceVisual;
  readonly entry?: ModeEntry;
  /**
   * The tool the mode starts on. Entering the mode activates it and leaving
   * restores the tool active at entry. The mode's `exit` or `cancel` key,
   * pressed with another tool on, returns to it instead; `discard` and
   * `commit` leave the mode from any tool. Ignored where the canvas mounts no
   * tool by that id.
   */
  readonly defaultTool?: string;
}

/** A way out of a mode, and the shortcut that takes it. */
export type LeavingShortcut = { readonly shortcut?: ModeShortcut };

/** Soft modes leave through exit or discard. Strict modes leave through commit or cancel. */
export type ModeDefinition = ModeDefinitionFields & (
  | { readonly kind: 'soft'; readonly exit?: LeavingShortcut; readonly discard?: LeavingShortcut; readonly commit?: never; readonly cancel?: never }
  | { readonly kind: 'strict'; readonly commit?: LeavingShortcut; readonly cancel?: LeavingShortcut; readonly exit?: never; readonly discard?: never }
);

/** The id of the resting mode: the one a mode machine sits in between modes. It opens no transaction whatever its
 *  `kind` says, so a mode is entered from it and nothing commits or cancels it. */
export const RESTING_MODE_ID = 'normal';

/** Whether `id` names the resting mode ({@link RESTING_MODE_ID}). */
export function isRestingMode(id: string): boolean {
  return id === RESTING_MODE_ID;
}

/** A mode's display name: its `label`, else its `id`. */
export function modeLabel(mode: ModeDefinition): string {
  return mode.label ?? mode.id;
}

/** The tool `mode` starts on, when `has` says the canvas mounts it; else null. */
export function defaultToolOf(mode: ModeDefinition, has: (toolId: string) => boolean): string | null {
  const id = mode.defaultTool;
  return id !== undefined && has(id) ? id : null;
}

/** True iff a tool carrying `toolTags` is eligible for `mode`. */
export function eligibleForMode(mode: ModeDefinition, toolTags: readonly CapabilityTag[]): boolean {
  return capabilitiesAllowed(allowedCapabilitiesOf(mode), toolTags);
}

/** What `mode` permits: what its `allows` matches, plus `IMPLICIT_CAPABILITIES`, which `{ except }` never bars. */
export function allowedCapabilitiesOf(mode: ModeDefinition): AllowedCapabilities {
  const { allows } = mode;
  return 'except' in allows ? capabilitiesBarring(allows.except) : capabilitiesAllowing(allows);
}
