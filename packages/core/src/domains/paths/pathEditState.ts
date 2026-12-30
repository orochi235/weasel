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
import type { NodeId, Scene } from 'core/scene/types';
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
  /** The path new writes belong to, including a request the host is applying asynchronously. */
  getEditTarget(): string;
  /** `getEditingId()` as the set the selection overlay skips. */
  getEditingIds(): ReadonlySet<string>;
  setEditingId(id: string | null): void;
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

/**
 * The path-edit state. It keeps the rules between its parts, so no caller has to:
 *
 * - The anchors, mark and marquee the canvas owns belong to the path they were made on. A change of the stored id,
 *   the host's included, hides them, and they are dropped: none comes back on another path, or on this one later.
 *   Writes made after a `setEditingId` the host has not applied yet belong to the path it asked for.
 * - A mark and anchors are never selected at once: selecting anchors drops the mark, and selecting a mark drops the
 *   anchors, a host's included. An empty anchor set leaves a mark alone.
 * - A selected mark goes with its owner when `setExtensions` leaves that out.
 */
export function createPathEditState(source: PathEditSource = {}): PathEditState {
  let ownId = '';
  let selectedAnchors = NO_ANCHORS;
  let marquee: Rect | null = null;
  let handleLocks: HandleLocks | null = null;
  let idSet = NO_IDS;
  let selectedMark: PathEditMark | null = null;
  let extensions = source.extensions ?? NO_EXTENSIONS;
  // The id the canvas-owned anchors, mark and marquee were made on, and a request the host has yet to apply.
  let madeOn = '';
  let asked: string | null = null;
  const changed = createEmitter();
  const notify = changed.emit;

  const next = (id: string | null): string => id ?? '';
  const getStoredId = (): string => {
    const host = source.host?.();
    return host ? host.editingId() ?? '' : ownId;
  };
  const hostAnchors = () => {
    const host = source.host?.();
    return host?.selectedAnchors && host.setSelectedAnchors ? host as Required<Pick<PathEditHost, 'selectedAnchors' | 'setSelectedAnchors'>> : null;
  };
  /** The path writes now belong to: a request still waiting on the host, else the stored id. */
  const target = (): string => {
    const stored = getStoredId();
    if (asked !== null && asked === stored) asked = null;
    return asked ?? stored;
  };
  /** Drops what was made on a path that is no longer the target. */
  const settle = (): void => {
    const now = target();
    if (madeOn === now) return;
    madeOn = now;
    selectedAnchors = NO_ANCHORS;
    selectedMark = null;
    marquee = null;
  };
  /** Whether what the canvas holds shows now: made on the stored path. */
  const shows = (): boolean => {
    settle();
    return madeOn === getStoredId();
  };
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
    getEditTarget: target,
    getEditingIds() {
      const id = getEditingId();
      if (!id) return NO_IDS;
      if (!idSet.has(id)) idSet = new Set([id]);
      return idSet;
    },
    setEditingId(id) {
      const host = source.host?.();
      const changes = next(id) !== target();
      if (host) {
        const previous = asked;
        asked = next(id);
        if (host.setEditingId(id) === false) {
          asked = previous;
          return;
        }
        if (changes) hostAnchors()?.setSelectedAnchors(NO_ANCHORS);
        settle();
        return;
      }
      if (!changes) return;
      ownId = next(id);
      settle();
      notify();
    },
    getSelectedAnchors: () => {
      const owner = hostAnchors();
      if (owner) return owner.selectedAnchors();
      return shows() ? selectedAnchors : NO_ANCHORS;
    },
    setSelectedAnchors(next) {
      settle();
      const dropsMark = next.size > 0 && selectedMark !== null;
      if (dropsMark) selectedMark = null;
      const owner = hostAnchors();
      if (owner) {
        owner.setSelectedAnchors(next);
        // The host announces its anchors; the mark is this state's to announce.
        if (dropsMark) notify();
        return;
      }
      selectedAnchors = next;
      notify();
    },
    getMarquee: () => (shows() ? marquee : null),
    setMarquee(rect) {
      settle();
      marquee = rect;
      notify();
    },
    getSelectedMark: () => (shows() ? selectedMark : null),
    setSelectedMark(mark) {
      settle();
      let dropsAnchors = false;
      if (mark !== null) {
        const owner = hostAnchors();
        if (owner) {
          if (owner.selectedAnchors().size > 0) owner.setSelectedAnchors(NO_ANCHORS);
        } else if (selectedAnchors.size > 0) {
          selectedAnchors = NO_ANCHORS;
          dropsAnchors = true;
        }
      }
      const same = mark?.owner === selectedMark?.owner && mark?.index === selectedMark?.index
        && deepEqual(mark?.identity, selectedMark?.identity);
      if (same && !dropsAnchors) return;
      selectedMark = mark;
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
