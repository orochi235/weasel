/** How {@link PlotView} keeps its scene's chart in step with its props, and reports the edits made in it. */
import { type RectPose, type Scene } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import type { NodeId } from '@weasel-js/routing';
import { createPart, deepEqual } from '@weasel-js/registry';
import { useEffect, useMemo, useRef } from 'react';
import type { PlotMeasure } from './measure';
import type { PlotData } from './plotData';
import { plotRootOf, plotSpecs, replacePlotData, type PlotSceneData, type PlotSpec } from './plotScene';
import { PLOT_THEME, type PlotTheme } from './theme';

/** What a plot's marks are drawn from besides its spec. */
export interface PlotDrawing {
  width: number;
  height: number;
  theme?: PlotTheme | undefined;
  measure?: PlotMeasure | undefined;
}

type PlotSceneOf = Scene<PlotSceneData, 'main', RectPose>;

/** What a scene's marks were drawn for, kept with the scene rather than the view, so a view mounted again on a scene
 *  that outlived the last one knows which marks are current. */
interface DrawnState {
  drawnWith: { measure: PlotMeasure | undefined } | null;
  /** The root traits drawn under the current size, theme, and measure, and every one drawn under any. */
  fresh: WeakSet<object>;
  seen: WeakSet<object>;
}

const drawnStateOf = createPart((_scene: object): DrawnState => ({ drawnWith: null, fresh: new WeakSet(), seen: new WeakSet() }));

/**
 * Redraws the plot rooted at `rootId` from `data` and `drawing` without an undo entry, and reports each spec an edit,
 * an undo, or a redo leaves to `onChange`. An undo or redo that puts back marks drawn for an older size, theme, or
 * measure redraws them for the current ones.
 *
 * A new `data` that differs in structure from the spec in view is another chart: it is drawn, and the history, whose
 * entries belong to the chart it replaced, is cleared. One equal to it (a copy of what `onChange` reported) keeps both.
 * A new size, theme, or measure alone keeps the history. So a host that rewrites each reported spec into a different
 * one drops undo.
 *
 * With `data` undefined the scene's own spec is the chart: a host commits into it and its history holds every edit.
 * With `drawing` null the size is not known yet, and nothing is drawn; a `data` chart with no root in the scene gets
 * its root once there is a size.
 */
export function usePlotPropsSync(
  scene: PlotSceneOf, rootId: string, data: PlotData | undefined, drawing: PlotDrawing | null,
  onChange: ((data: PlotData) => void) | undefined,
): void {
  const changed = useLatest(onChange);
  const current = useLatest(drawing);
  // The spec last reported or drawn from props, which a redraw from props must not report back.
  const last = useRef(plotRootOf(scene.get(rootId as NodeId))?.data);
  const redrawing = useRef(false);
  // The `data` prop last seen: only a new one replaces the spec; a new size, theme, or measure redraws the spec in view.
  const given = useRef(data);

  const { traitOf, redraw } = useMemo(() => {
    const state = drawnStateOf(scene);
    const traitOf = () => plotRootOf(scene.get(rootId as NodeId));
    const redraw = (spec: PlotData, at: PlotDrawing, sized: boolean) => {
      redrawing.current = true;
      try {
        scene.untracked(() => {
          if (!sized) scene.setPose(rootId as NodeId, { x: 0, y: 0, width: at.width, height: at.height });
          replacePlotData(scene, rootId, spec, { theme: at.theme ?? PLOT_THEME, ...(at.measure ? { measure: at.measure } : {}) });
        });
      } finally {
        redrawing.current = false;
      }
      const trait = traitOf();
      last.current = trait?.data;
      state.fresh = new WeakSet(trait ? [trait] : []);
      if (trait) state.seen.add(trait);
    };
    return { traitOf, redraw };
  }, [scene, rootId]);

  const width = drawing?.width;
  const height = drawing?.height;
  const theme = drawing?.theme;
  const measure = drawing?.measure;
  // A spec from outside redraws without an undo entry; one the view reported back is already drawn. A new size,
  // theme, or measure redraws the spec in view, edits and all, and a theme taken away redraws in the default one.
  useEffect(() => {
    if (width === undefined || height === undefined) return;
    const state = drawnStateOf(scene);
    const root = scene.get(rootId as NodeId);
    const trait = plotRootOf(root);
    if (trait === null) {
      if (data !== undefined && root === undefined) addRoot(scene, rootId, data, { width, height, theme, measure }, state);
      given.current = data;
      return;
    }
    const pose = root!.pose;
    const sized = pose.width === width && pose.height === height;
    const drawn = state.drawnWith;
    // A new chart from the host replaces the one in view, and the entries that edited the old one with it.
    const replaced = data !== undefined && data !== given.current && !deepEqual(data, trait.data);
    const spec = replaced ? data : trait.data;
    given.current = data;
    // The root keeps the theme it was drawn in; the measure is known only once some view has drawn with one.
    const unchanged = trait.theme === (theme ?? PLOT_THEME) && (drawn === null || drawn.measure === measure);
    state.drawnWith = { measure };
    if (trait.data === spec && sized && unchanged) {
      if (!state.seen.has(trait)) {
        state.fresh.add(trait);
        state.seen.add(trait);
        return;
      }
      // Marks an undo put back while no view watched the scene are redrawn below if they are stale.
      if (state.fresh.has(trait)) return;
    }
    redraw(spec, { width, height, theme, measure }, sized);
    if (replaced) scene.history.clear();
  }, [scene, rootId, data, width, height, theme, measure, redraw]);

  // Reporting is the last thing it does: whatever `onChange` does, even drawing a new chart synchronously, finds the
  // marks already drawn for the current settings and nothing left to run over it.
  useEffect(() => scene.subscribe(() => {
    const state = drawnStateOf(scene);
    const trait = traitOf();
    const now = trait?.data;
    if (redrawing.current) last.current = now;
    if (trait === null || now === undefined || redrawing.current) return;
    const report = now !== last.current;
    last.current = now;
    const at = current.current;
    if (at !== null && !state.fresh.has(trait)) {
      if (!state.seen.has(trait)) {
        state.fresh.add(trait);
        state.seen.add(trait);
      } else {
        const pose = scene.get(rootId as NodeId)!.pose;
        redraw(now, at, pose.width === at.width && pose.height === at.height);
      }
    }
    if (report) changed.current?.(now);
  }), [scene, rootId, changed, current, traitOf, redraw]);
}

/** Puts a `data` chart's root and marks in the scene at its first size, outside the history. */
function addRoot(scene: PlotSceneOf, rootId: string, data: PlotData, at: PlotDrawing, state: DrawnState): void {
  const specs = plotSpecs(data, {
    id: rootId, box: { x: 0, y: 0, width: at.width, height: at.height },
    ...(at.theme ? { theme: at.theme } : {}), ...(at.measure ? { measure: at.measure } : {}),
  });
  scene.untracked(() => { for (const spec of specs) scene.add(spec as PlotSpec); });
  state.drawnWith = { measure: at.measure };
  const trait = plotRootOf(scene.get(rootId as NodeId));
  if (trait) {
    state.fresh = new WeakSet([trait]);
    state.seen.add(trait);
  }
}
