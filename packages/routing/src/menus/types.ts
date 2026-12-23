import type { BodyTarget } from '@weasel-js/gestures';
import type { PrefGroup } from '@weasel-js/prefs-schema';

/** Which canvas hit a menu answers. Every field given must match. */
export interface MenuWhen {
  bodyTarget?: BodyTarget | readonly BodyTarget[];
  bodyKind?: string | readonly string[];
}

/** A menu as data: a prefs schema drawn as a menu (`resolveSchemaMenu`).
 *  A def without `when` is opened only by id, from chrome. */
export interface MenuDef {
  id: string;
  when?: MenuWhen;
  menu: PrefGroup;
}

/** What a context menu opens on: what a right-click landed on, or, from the keyboard, the selection. */
export interface MenuHit {
  bodyTarget?: BodyTarget;
  bodyKind?: string;
}

/** A def with who contributed it: a tool id, or `null` for ambient. */
export interface OwnedMenuDef {
  def: MenuDef;
  owner: string | null;
}

/** The menu one id's live contributions make (`mergeMenuDefs`). */
export interface MergedMenuDef {
  id: string;
  when?: MenuWhen;
  name: string;
  /** Each contribution's schema, in order: its root's `showIf` and `enableIf` hold for its own rows and no other's. */
  parts: readonly PrefGroup[];
}
