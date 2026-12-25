import type { MenuEntry, MenuSide, MenuRect } from '@weasel-js/menu';
import { mergeAskedMenu, pickMenu } from './pickMenu';
import { resolveMenu, type MenuSources } from './resolveMenu';
import type { MenuDef, MenuHit, MergedMenuDef, OwnedMenuDef } from './types';
import type { Point } from '@weasel-js/geom';
import { createEmitter } from '@weasel-js/registry';

/** Ask to open a menu: by id (chrome) or by what was hit (canvas). */
export interface MenuOpenRequest {
  menu?: string;
  hit?: MenuHit;
  /** Viewport point the menu is placed at, unless `under` is set. */
  client: Point;
  /** Viewport rect of the button the menu hangs from: placed below it, or above when below does not fit. */
  under?: MenuRect;
  /** With `under`: the side of the button it opens on when it fits there, flipping to the opposite side when it does not.
   *  Default below. */
  side?: MenuSide;
  /** World point, passed to `enabled` and to every item. */
  world?: Point;
  params?: Record<string, unknown>;
  source?: 'pointer' | 'keyboard';
  /** The opener’s reading direction, when known. */
  dir?: 'ltr' | 'rtl';
  /** The element the request was raised on, whose window `client` and `under` are measured in: a menu raised in an
   *  iframe or a popout and drawn by a host in another window is placed by mapping them from it. Absent, they are in
   *  the window the menu is drawn in. */
  from?: Element;
}

/** The menu on screen. `seq` changes on every open, so a renderer remounts. */
export interface OpenMenu {
  seq: number;
  label?: string;
  entries: readonly MenuEntry[];
  client: Point;
  under?: MenuRect;
  /** `MenuOpenRequest.side`, carried to the renderer. */
  side?: MenuSide;
  world?: Point;
  source: 'pointer' | 'keyboard';
  dir?: MenuOpenRequest['dir'];
  /** `MenuOpenRequest.from`, carried to the renderer. */
  from?: Element;
}

/** Holds the declared menus and the one open menu. */
export interface MenuHost {
  /** Declare a menu; `owner` is a tool id, or `null` for always. Returns a release. Throws, declaring nothing, when the
   *  open menu it adds to cannot be drawn with it. A release whose redraw of the open menu throws closes that menu, then
   *  rethrows. */
  define(def: MenuDef, owner?: string | null): () => void;
  /** Pick, resolve and show. False when nothing matched or nothing resolved. */
  open(req: MenuOpenRequest): boolean;
  /** Whether `open(req)` would show anything. Changes no state and notifies no one. */
  has(req: MenuOpenRequest): boolean;
  /** Whether a menu matches the request, before evaluating its rows. */
  hasDefinition?(req: MenuOpenRequest): boolean;
  close(): void;
  current(): OpenMenu | null;
  subscribe(fn: () => void): () => void;
}

/** The declared menus and the one open menu, shared by every view of one host. */
interface MenuStore {
  readonly defs: OwnedMenuDef[];
  readonly listeners: ReturnType<typeof createEmitter>;
  open: OpenMenu | null;
  /** The id of the menu open and how to resolve it again, so a def of that id coming or going redraws it. */
  shown: { id: string; resolve(): Pick<OpenMenu, 'label' | 'entries'> | undefined } | null;
  seq: number;
}

type HostSources = MenuSources & { activeTool(): string | null };

const STORES = new WeakMap<MenuHost, MenuStore>();

/** Creates the host that decides which context menu is open, from the menus registered to it. */
export function createMenuHost(src: MenuSources & { activeTool(): string | null }): MenuHost {
  return hostOver({ defs: [], listeners: createEmitter(), open: null, shown: null, seq: 0 }, src);
}

/** @internal A view of `host` that resolves and runs its rows against `src`: the same declared menus and the same open
 *  menu, read for another scope. `null` when `host` was not made by `createMenuHost`. */
export function menuHostView(host: MenuHost, src: HostSources): MenuHost | null {
  const store = STORES.get(host);
  return store ? hostOver(store, src) : null;
}

/** @internal Whether `a` and `b` are views of one host. */
export function sameMenuHost(a: MenuHost, b: MenuHost): boolean {
  const store = STORES.get(a);
  return store !== undefined && store === STORES.get(b);
}

function hostOver(store: MenuStore, src: HostSources): MenuHost {
  const { defs, listeners } = store;
  const emit = () => listeners.emit();

  const close = () => {
    store.shown = null;
    if (!store.open) return;
    store.open = null;
    emit();
  };

  const pick = (req: MenuOpenRequest): MergedMenuDef | undefined => mergeAskedMenu(defs, src.activeTool(), req);
  const resolve = (req: MenuOpenRequest): readonly MenuEntry[] => {
    const def = pick(req);
    return def ? resolveMenu(def, src, req.world, req.params) : [];
  };
  /** `src` as the menu opened as `seq` reads it: a write from one of its rows redraws it while it is the one open. */
  const sourcesOf = (seq: number): MenuSources => {
    const redrawn = () => { if (store.open?.seq === seq) redraw(); };
    const { onChange } = src;
    return {
      ...src,
      ...(onChange ? { onChange: (path, value) => { onChange(path, value); redrawn(); } } : {}),
      valuesChanged: () => { src.valuesChanged?.(); redrawn(); },
    };
  };
  /** The menu of `id` resolved again for `req`, or none once a menu opened from a hit no longer answers it. */
  const resolveAgain = (id: string, req: MenuOpenRequest, from: MenuSources) => {
    const def = mergeAskedMenu(defs, src.activeTool(), { menu: id });
    if (!def || (req.menu === undefined && req.hit && !pickMenu([def], req.hit))) return undefined;
    return { label: def.name, entries: resolveMenu(def, from, req.world, req.params) };
  };

  /** Resolves the open menu again under its `seq`, closing it when nothing is left to show. */
  const redraw = () => {
    const { open, shown } = store;
    if (!open || !shown) return;
    const resolved = shown.resolve();
    // A row's resolver is app code: what it closed, opened, or redrew meanwhile is newer than this.
    if (store.open !== open || store.shown !== shown) return;
    if (!resolved?.entries.length) return close();
    store.open = { ...open, ...resolved };
    emit();
  };
  /** Redraws the open menu when a def of its id comes or goes. */
  const changed = (id: string) => { if (store.shown?.id === id) redraw(); };

  const host: MenuHost = {
    define(def, owner = null) {
      const entry = { def, owner };
      const drop = (): boolean => {
        const i = defs.indexOf(entry);
        if (i >= 0) defs.splice(i, 1);
        return i >= 0;
      };
      defs.push(entry);
      try {
        changed(def.id);
      } catch (error) {
        drop();
        throw error;
      }
      return () => {
        if (!drop()) return;
        const { open } = store;
        try {
          changed(def.id);
        } catch (error) {
          // The rows on screen include the ones just released.
          if (store.open === open) close();
          throw error;
        }
      };
    },
    open(req) {
      const def = pick(req);
      const seq = ++store.seq;
      const from = sourcesOf(seq);
      const entries = def ? resolveMenu(def, from, req.world, req.params) : [];
      // A row's resolver opened another menu, which is newer than this one.
      if (store.open && store.open.seq > seq) return false;
      if (!def || !entries.length) {
        close();
        return false;
      }
      store.shown = { id: def.id, resolve: () => resolveAgain(def.id, req, from) };
      store.open = {
        seq, label: def.name, entries, client: req.client, world: req.world,
        ...(req.under ? { under: req.under } : {}),
        ...(req.side ? { side: req.side } : {}),
        ...(req.dir ? { dir: req.dir } : {}),
        ...(req.from ? { from: req.from } : {}),
        source: req.source ?? 'pointer',
      };
      emit();
      return true;
    },
    has: (req) => resolve(req).length > 0,
    hasDefinition: (req) => pick(req) !== undefined,
    close,
    current: () => store.open,
    subscribe(fn) {
      return listeners.subscribe(fn);
    },
  };
  STORES.set(host, store);
  return host;
}
