/**
 * Which path is being anchor-edited, which of its anchors are selected, and
 * the anchor marquee in flight: one object every reader shares — the
 * `editAnchors` dep, the anchor overlay, the selection overlay's suppressed
 * set, the chrome-caps rule context, and the select tool's shift-click lock.
 */
import { createEmitter } from '@weasel-js/registry';
import type { PathEditHost } from 'canvas/SceneCanvas/pathEditHost';
import type { HandleLocks } from 'interactions/actions/edit-anchors/params';
import { deepEqual } from '@weasel-js/registry';
import type { PathEditExtension, PathEditMark } from './pathEditExtension';
import type { Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { effectSourceFor } from 'domains/pathEffects/effectSources';
import type { Rect } from '@weasel-js/geom';

/**
 * What decides whether a stored edit target is still one: its node exists and
 * is selected, and the mode permits anchor editing. Each is read at the
 * moment of the question.
 */
export interface PathEditSource {
  /** Whether `id` names a node that exists and is selected. Absent means
   *  every id does. */
  isSelectedNode?(id: string): boolean;
  /** A host that owns the id; the state then keeps none of its own. */
  host?(): PathEditHost | undefined;
  /**
   * Whether anchor editing is permitted right now — whether the active mode
   * allows the `anchors.edit` capability.
   *
   * **Omit this when no mode registry is wired.** Absent means "no modality,
   * so nothing revokes edit mode"; a predicate built from an empty capability
   * set would revoke edit mode instantly.
   */
  isAllowed?(): boolean;
  /** The extensions it starts with; `setExtensions` replaces them. */
  extensions?: readonly PathEditExtension[];
}

/** Anchors or a mark to select on a requested path. As on an open path, one drops the other, and no anchors leaves a
 *  mark alone. */
export type RequestedSelection = { anchors: ReadonlySet<number> } | { mark: PathEditMark | null };

/** Which node path editing is on, and its live state, as a canvas reads it. */
export interface PathEditState {
  /**
   * The node whose anchors are editable now, or `''`: the stored id, or the
   * host's, while `PathEditSource` still lets it stand. Masked rather than
   * cleared: a host's mode machine can leave path-edit mode without running
   * `leavePathEdit`, and nothing re-renders when it does, so there is no
   * moment to write the id back.
   */
  getEditingId(): string;
  /** The stored id, or the host's, whether or not `PathEditSource` lets it stand; `''` when none. */
  getStoredId(): string;
  /** The path last asked for: a request the host has yet to apply, or the stored id. */
  getEditTarget(): string;
  /** Selects on the path of a request the host has yet to apply, shown once it opens. Nothing without one. */
  setRequestedSelection(next: RequestedSelection): void;
  /** `getEditingId()` as the set the selection overlay skips. */
  getEditingIds(): ReadonlySet<string>;
  setEditingId(id: string | null, opening?: { anchors: ReadonlySet<number> }): void;
  /** Reconcile and publish any opening selection after a host change. */
  reconcileHost(): void;
  /** Selected anchors (flat indices) of the path being edited. */
  getSelectedAnchors(): ReadonlySet<number>;
  setSelectedAnchors(next: ReadonlySet<number>): void;
  /** The in-flight anchor-marquee rect, in the edited path's world. */
  getMarquee(): Rect | null;
  setMarquee(rect: Rect | null): void;
  /** The extension mark selected in place of anchors, or null. */
  getSelectedMark(): PathEditMark | null;
  setSelectedMark(mark: PathEditMark | null): void;
  /** The canvas's path-edit extensions, in order. */
  getExtensions(): readonly PathEditExtension[];
  /** Replace the extensions; the overlay repaints when they change. */
  setExtensions(next: readonly PathEditExtension[]): void;
  /** The handle locks the `handleLock.*` toggles set; null until one is
   *  pressed. Not tied to the edited path, so they outlast a change of it. */
  getHandleLocks(): HandleLocks | null;
  setHandleLocks(next: HandleLocks): void;
  /** Notified when a write changes what the anchor overlay paints. A host
   *  that owns the id announces its own changes. */
  subscribe(listener: () => void): () => void;
}

const NO_IDS: ReadonlySet<string> = new Set();
const NO_EXTENSIONS: readonly PathEditExtension[] = [];
const NO_ANCHORS: ReadonlySet<number> = new Set();

/** Whether `id` names a node `scene` holds and `selection` includes, or the path a selected effect hides and is edited
 *  through. */
export function isSelectedNode(
  scene: Pick<Scene<unknown, string, unknown>, 'get'>,
  selection: { readonly current: readonly string[] },
  id: string,
): boolean {
  if (scene.get(id as NodeId) == null) return false;
  return selection.current.includes(id)
    || selection.current.some((sel) => effectSourceFor(scene, sel as NodeId, 'path') === id);
}

interface OpenRequest {
  from: string;
  id: string;
  anchors: ReadonlySet<number>;
  mark: PathEditMark | null;
}

function createPathEditTarget(
  source: PathEditSource, reset: (mark: PathEditMark | null) => void, anchorsChanged: (anchors: ReadonlySet<number>) => boolean, notify: () => void,
) {
  let ownId = '';
  let current = '';
  let requested: OpenRequest | null = null;
  let asking = false;
  let selected = NO_ANCHORS;
  let seed: ReadonlySet<number> | undefined;

  const hostAnchors = () => {
    const host = source.host?.();
    return host?.selectedAnchors && typeof host.setSelectedAnchors === 'function' ? host : null;
  };
  const getId = (): string => {
    const host = source.host?.();
    const id = host ? host.editingId() ?? '' : ownId;
    if (current !== id) {
      current = id;
      selected = NO_ANCHORS;
      seed = undefined;
      reset(null);
    }
    if (requested) {
      if (!host || (requested.id !== id && requested.from !== id)) {
        requested = null;
      } else if (!asking && requested.id === id) {
        seed = requested.anchors;
        if (requested.mark) reset(requested.mark);
        requested = null;
      }
    }
    return id;
  };
  const getAnchors = (): ReadonlySet<number> => {
    getId();
    return seed ?? hostAnchors()?.selectedAnchors() ?? selected;
  };
  const setAnchors = (anchors: ReadonlySet<number>, announce = true): void => {
    getId();
    seed = undefined;
    const dropsMark = anchorsChanged(anchors);
    const owner = hostAnchors();
    if (owner) {
      owner.setSelectedAnchors(anchors);
      if (dropsMark && announce) notify();
    } else {
      selected = anchors;
      if (announce) notify();
    }
  };
  const flush = (): void => {
    getId();
    const anchors = seed;
    if (anchors !== undefined) setAnchors(anchors, anchors.size !== 0);
  };
  return {
    getId, flush, getAnchors, setAnchors,
    getTarget(): string {
      const id = getId();
      return requested?.id ?? id;
    },
    setRequested(next: RequestedSelection) {
      getId();
      if (!requested) return;
      const { anchors, mark } = requested;
      requested = 'mark' in next
        ? { ...requested, mark: next.mark, anchors: next.mark ? NO_ANCHORS : anchors }
        : { ...requested, anchors: next.anchors, mark: next.anchors.size > 0 ? null : mark };
    },
    setId(id: string | null, anchors?: ReadonlySet<number>) {
      const from = getId();
      const next = id ?? '';
      const host = source.host?.();
      const previous = requested;
      requested = null;
      if (!host) {
        if (from !== next) {
          ownId = next;
          getId();
        }
        if (anchors !== undefined) setAnchors(anchors);
        else if (from !== next) notify();
        return;
      }
      if (from !== next) {
        requested = previous?.id === next && anchors === undefined
          ? previous : { from, id: next, anchors: anchors ?? NO_ANCHORS, mark: null };
      }
      asking = true;
      // A host that throws has declined too.
      let declined = true;
      try {
        declined = host.setEditingId(id) === false;
      } finally {
        asking = false;
        if (declined) requested = previous;
      }
      if (declined) return;
      if (from === next && anchors !== undefined && getId() === next) setAnchors(anchors);
      else flush();
    },
  };
}

/**
 * The anchors, mark, and marquee belong to the id the canvas or host currently reports.
 * An opening request carries its selection until the host applies it.
 * Selecting a mark clears the anchors, and a nonempty anchor selection clears the mark.
 */
export function createPathEditState(source: PathEditSource = {}): PathEditState {
  let marquee: Rect | null = null;
  let handleLocks: HandleLocks | null = null;
  let idSet = NO_IDS;
  let selectedMark: PathEditMark | null = null;
  let extensions = source.extensions ?? NO_EXTENSIONS;
  const changed = createEmitter();
  const notify = changed.emit;
  const reset = (mark: PathEditMark | null): void => {
    marquee = null;
    selectedMark = mark;
  };
  const anchorsChanged = (anchors: ReadonlySet<number>): boolean => {
    if (anchors.size === 0 || selectedMark === null) return false;
    selectedMark = null;
    return true;
  };
  const target = createPathEditTarget(source, reset, anchorsChanged, notify);
  const getStoredId = target.getId;
  const getEditingId = (): string => {
    const id = getStoredId();
    if (!id) return '';
    if (source.isAllowed && !source.isAllowed()) return '';
    if (source.isSelectedNode && !source.isSelectedNode(id)) return '';
    return id;
  };

  return {
    getEditingId,
    getStoredId,
    getEditTarget: target.getTarget,
    setRequestedSelection: target.setRequested,
    getEditingIds() {
      const id = getEditingId();
      if (!id) return NO_IDS;
      if (!idSet.has(id)) idSet = new Set([id]);
      return idSet;
    },
    setEditingId(id, opening) {
      target.setId(id, opening?.anchors);
    },
    reconcileHost: target.flush,
    getSelectedAnchors: target.getAnchors,
    setSelectedAnchors: target.setAnchors,
    getMarquee: () => { getStoredId(); return marquee; },
    setMarquee(rect) {
      target.flush();
      marquee = rect;
      notify();
    },
    getSelectedMark: () => { getStoredId(); return selectedMark; },
    setSelectedMark(mark) {
      target.flush();
      const dropsAnchors = mark !== null && target.getAnchors().size > 0;
      const same = mark?.owner === selectedMark?.owner && mark?.index === selectedMark?.index
        && deepEqual(mark?.identity, selectedMark?.identity);
      if (same && !dropsAnchors) return;
      selectedMark = mark;
      if (dropsAnchors) target.setAnchors(NO_ANCHORS, false);
      notify();
    },
    getExtensions: () => extensions,
    setExtensions(next) {
      if (next === extensions) return;
      extensions = next;
      // A mark goes with its owner; one whose owner is still installed, under the same id, stays.
      if (selectedMark && !next.some((e) => e.id === selectedMark!.owner)) selectedMark = null;
      notify();
    },
    getHandleLocks: () => handleLocks,
    setHandleLocks(next) {
      handleLocks = { angle: next.angle, length: next.length };
      notify();
    },
    subscribe: changed.subscribe,
  };
}
