/**
 * A theme shown on the chart without writing it: what applying it would change, worked out on a copy of the
 * document and shown through the scene's overrides, and the theme itself for what draws from the theme directly.
 * Nothing here touches the document or its history.
 */
import { loadScene, type PoseHold, type PoseOverride, type ShownOverride } from '@weasel-js/core';
import type { NodeId, ProposedNode } from '@weasel-js/routing';
import type { DiagramTheme, MeasureRowText } from '@weasel-js/diagram';
import { createPart, isPlainObject } from '@weasel-js/registry';
import { useCallback, useSyncExternalStore } from 'react';
import type { ChartData, ChartPose, ChartScene } from '../chartDocument';
import { applyChartTheme } from './applyChartTheme';
import { chartThemeOf } from './themeCommands';

/** Whether two values of node data or poses hold the same: plain arrays and objects by their entries, a typed array
 *  (a path's commands and coordinates) by its elements, anything else by identity. */
function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (ArrayBuffer.isView(a) && ArrayBuffer.isView(b)) {
    if (a.constructor !== b.constructor || a instanceof DataView || b instanceof DataView) return false;
    const [x, y] = [a as unknown as ArrayLike<unknown>, b as unknown as ArrayLike<unknown>];
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (!Object.is(x[i], y[i])) return false;
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && sameValue(a[k], b[k]));
}

/** What applying a theme would show: changed data and poses of nodes that stay, nodes it adds, and ids it removes. */
export interface ThemePreviewFrame {
  shown: [NodeId, ShownOverride<ChartPose, ChartData>][];
  proposed: ProposedNode[];
  removed: NodeId[];
}

/**
 * What applying `theme` to `scene` would change, from the document as it stands, without changing it. Worked out on
 * a copy loaded from `toJSON` and set against a second, untouched copy, so what the round trip itself reshapes reads
 * as no change.
 */
export function themePreviewFrame(scene: ChartScene, theme: DiagramTheme, measure?: MeasureRowText): ThemePreviewFrame {
  const json = scene.toJSON();
  const load = () => loadScene(json, { registry: scene.registry, composition: scene.composition });
  const [before, copy] = [load(), load()];
  applyChartTheme(copy, theme, undefined, { from: chartThemeOf(scene), ...(measure ? { measure } : {}) });
  const frame: ThemePreviewFrame = { shown: [], proposed: [], removed: [] };
  for (const node of copy.nodes.values()) {
    const was = before.get(node.id);
    if (was === undefined) {
      const { children: _, ...spec } = node as typeof node & { children?: unknown };
      frame.proposed.push(spec as unknown as ProposedNode);
      continue;
    }
    const entry: ShownOverride<ChartPose, ChartData> = {};
    if (!sameValue(was.data, node.data)) {
      const data = node.data;
      entry.data = () => data;
    }
    if (!sameValue(was.pose, node.pose)) entry.pose = node.pose;
    if (entry.data !== undefined || entry.pose !== undefined) frame.shown.push([node.id, entry]);
  }
  for (const id of before.nodes.keys()) if (!copy.nodes.has(id)) frame.removed.push(id);
  return frame;
}

/** One preview's claim on the scene's overrides: a hold for what changes and what is added, and a ply of alpha 0 on
 *  each node the theme would remove. */
export interface ThemePreviewShow {
  show(frame: ThemePreviewFrame): void;
  drop(): void;
}

export function themePreviewShow(scene: ChartScene): ThemePreviewShow {
  let hold: PoseHold<ChartPose, ChartData> | null = null;
  const gone = new Map<NodeId, PoseOverride<ChartPose, ChartData>>();
  const release = (keep: ReadonlySet<NodeId>) => {
    for (const [id, entry] of gone) {
      if (keep.has(id)) continue;
      scene.overrides.clear(id, entry);
      gone.delete(id);
    }
  };
  return {
    show(frame) {
      hold ??= scene.overrides.hold();
      const removed = new Set(frame.removed);
      release(removed);
      for (const id of removed) {
        let entry = gone.get(id);
        if (entry === undefined) gone.set(id, entry = { alpha: 0 });
        if (!scene.overrides.has(id, entry)) scene.overrides.set(id, entry);
      }
      hold.show(frame.shown, frame.proposed);
      scene.overrides.commit();
    },
    drop() {
      hold?.drop();
      hold = null;
      if (gone.size > 0) {
        release(new Set());
        scene.overrides.commit();
      }
    },
  };
}

interface PreviewSlot { theme: DiagramTheme | null; listeners: Set<{ fn: () => void }> }

const slotOf = createPart((_scene: ChartScene): PreviewSlot => ({ theme: null, listeners: new Set() }));

/** Tells whatever draws from `scene`'s theme to show `theme` in its place, or the document's again with `null`. */
export function setThemePreview(scene: ChartScene, theme: DiagramTheme | null): void {
  const slot = slotOf(scene);
  if (slot.theme === theme) return;
  slot.theme = theme;
  for (const listener of [...slot.listeners]) listener.fn();
}

/** The theme `scene` is shown in: a running preview's, else the document's own. */
export function shownChartThemeOf(scene: ChartScene): DiagramTheme {
  return slotOf(scene).theme ?? chartThemeOf(scene);
}

/** {@link shownChartThemeOf}, rendering again when a preview starts, moves or ends. The document's own theme is the
 *  caller's to follow, as it follows the scene. */
export function useShownChartTheme(scene: ChartScene): DiagramTheme {
  const subscribe = useCallback((fn: () => void) => {
    const { listeners } = slotOf(scene);
    // Each subscription its own entry, so one listener subscribed twice is released once per subscription.
    const mine = { fn };
    listeners.add(mine);
    return () => { listeners.delete(mine); };
  }, [scene]);
  const preview = useSyncExternalStore(subscribe, () => slotOf(scene).theme);
  return preview ?? chartThemeOf(scene);
}
