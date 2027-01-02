import type { PrefCondition } from './condition';
import type { PrefValuelessBase } from './schema';

/** Where an action sits, with access to values when the surface supplies it. */
export type PrefActionContext = {
  /** The path the action sits at on the surface drawing it. */
  path: string;
} & (
  | {
    /** The value at a path as the surface shows it: its default where nothing holds one. */
    read: (path: string) => unknown;
    /** Write a value at a path as one of the surface's controls would. */
    write: (path: string, value: unknown) => void;
  }
  | { read?: never; write?: never }
);

/** How a schema-driven UI should present an action leaf. */
export type PrefActionControl = 'button' | 'icon';

/** What every {@link PrefAction} carries, whichever of the two it fires. */
export interface PrefActionBase extends PrefValuelessBase<'action'> {
  /** The button's text. Default: the leaf's `name`, and where that is empty, the registered action's label. */
  label?: string;
  /** `button` reads its label; `icon` is the icon alone, with the label in
   *  its tooltip. Unset: a button in a row, an icon in a bar. */
  control?: PrefActionControl;
  /** How serious pressing it is: `'danger'` for one that destroys something, as a "Clear all" does. */
  grade?: 'info' | 'success' | 'warn' | 'danger';
  /** The keys that fire it, as the tooltip and a menu's row show them (`⌘⌫`). Shown only: binding them is the
   *  host's. Unset: the registered action's, for a leaf naming an `action`. */
  shortcut?: string;
  /** Leave the menu open after choosing this row. */
  keepOpen?: boolean;
  /** Present this action's checked state as a radio choice. */
  radio?: true;
  /** Mark this row as the current page. */
  current?: boolean;
  /** Drawn pressed while this holds, as a toggle that is on is: the state its button latches into. Read as
   *  `enableIf` is, so it survives JSON. Unset: the registered action's own pressed state, for a leaf naming an
   *  `action`; none for one with only `run`. */
  activeIf?: PrefCondition;
}

/**
 * A leaf that holds no value: a button among the rows or in a bar. A store
 * neither reads nor writes one, and its path is not a {@link PrefPath}.
 *
 * It fires one of two things. `action` names an action the host registered,
 * by key, which keeps the leaf plain data: it survives JSON, so a layout
 * holding it can be saved and exported. Forms, panels, and bars call the schema’s `run`. A menu draws a
 * leaf with only `run` as a disabled row. Name a registered `action` for a leaf used in a menu.
 * A leaf with both fires `action`. While a promise `run` returned is
 * pending, the button is disabled, as it is on a leaf left with neither, whose
 * `run` JSON dropped.
 */
export type PrefAction = PrefActionBase & (
  | {
    /** The key of a registered action to fire: its id, or `id:variant` for one
     *  variant of a parametric action. The leaf's `name` and `icon` are what
     *  the button shows, over the registered action's own. */
    action: string;
    /** Never called while `action` is named. */
    run?: (ctx: PrefActionContext) => void | Promise<void>;
  }
  | {
    action?: never;
    /** Distinguishes local actions that can replace each other at the same path while a run is pending. */
    identity?: string;
    /** What a form, panel, or bar calls when no `action` is named. */
    run: (ctx: PrefActionContext) => void | Promise<void>;
  }
);

/**
 * Every action the host registered in the action group `group`, in registry
 * order, each drawn as an {@link PrefAction} naming it would be: an action
 * registered later appears without the schema changing. Holds no value, as
 * an `action` holds none.
 */
export interface PrefActions extends PrefValuelessBase<'actions'> {
  /** The registry action group whose actions are drawn. */
  group: string;
  /** Action keys in the order to draw them; one not named goes at the end. */
  order?: readonly string[];
}
