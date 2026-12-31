import { useVisibleRaf } from '@weasel-js/react';
import {
  editableTheme, rendererMeasure, setThemeValue, themeValue, type DiagramTheme, type ThemePath,
} from '@weasel-js/diagram';
import { useEffect, useMemo, useRef } from 'react';
import type { ChartScene } from '../chartDocument';
import { applyChartTheme } from './applyChartTheme';
import { chartThemeOf } from './themeCommands';
import { setThemePreview, themePreviewFrame, themePreviewShow, useShownChartTheme, type ThemePreviewShow } from './themePreview';

/** The label every theme value edit is undone under. */
export const EDIT_THEME_LABEL = 'Edit theme';

/** What the Theme panel edits the chart's theme through. Every edit starts from the chart's own
 *  theme, forked first when that is a shipped one. */
export interface ThemeEdit {
  /** The theme the chart is shown in: a running gesture's preview, else the document's own. */
  theme: DiagramTheme;
  /** A value moving under a gesture: previewed, at most once a frame, without writing the document or its history. */
  input(path: ThemePath, value: string | number): void;
  /** The value a gesture settles on, or a single edit: the gesture's theme with it applied now, as one undo entry. */
  commit(path: ThemePath, value: string | number): void;
  /** The gesture was abandoned: its preview goes, and the document was never touched. */
  cancel(): void;
  /** A whole-theme edit, such as a role added, as an undo entry of its own. */
  change(edit: (theme: DiagramTheme) => DiagramTheme, label: string): void;
}

/** The running gesture's theme, or null when no gesture is previewing one. */
type Preview = { current: DiagramTheme | null };

const withValue = (base: DiagramTheme, path: ThemePath, value: string | number): DiagramTheme =>
  setThemeValue(editableTheme(base), path, value);

/** Shows `preview`'s theme on the chart as the document stands now. */
function render(scene: ChartScene, preview: Preview, show: ThemePreviewShow): void {
  if (preview.current !== null) show.show(themePreviewFrame(scene, preview.current, rendererMeasure));
}

/** Ends the gesture: its theme applied as one undo entry when `apply` and it changes anything, and its preview gone. */
function endGesture(scene: ChartScene, preview: Preview, show: ThemePreviewShow, apply: DiagramTheme | null): void {
  preview.current = null;
  const current = chartThemeOf(scene);
  if (apply !== null && apply !== current) {
    applyChartTheme(scene, apply, EDIT_THEME_LABEL, { from: current, measure: rendererMeasure });
    scene.history.seal();
  }
  // After the write lands, so the chart never shows the old document in between.
  show.drop();
  setThemePreview(scene, null);
}

/**
 * The Theme panel's edits to `scene`'s theme. A gesture's preview writes nothing: its theme is held here and shown
 * through the scene's overrides, worked out again from the document whenever the document changes under it, so an
 * edit or an undo made meanwhile acts on the real document. Only its commit writes.
 */
export function useThemeEdit(scene: ChartScene): ThemeEdit {
  const preview: Preview = useRef<DiagramTheme | null>(null);
  const show = useMemo(() => themePreviewShow(scene), [scene]);
  const frame = useVisibleRaf(() => render(scene, preview, show));
  useEffect(() => scene.subscribe(() => { if (preview.current !== null) frame.request(); }), [scene, frame]);
  // Unmounted mid-gesture, the last value it showed is kept.
  useEffect(() => () => endGesture(scene, preview, show, preview.current), [scene, show]);
  return {
    theme: useShownChartTheme(scene),
    input(path, value) {
      const base = preview.current ?? chartThemeOf(scene);
      if (themeValue(base, path) === value) return;
      preview.current = withValue(base, path, value);
      setThemePreview(scene, preview.current);
      frame.request();
    },
    commit(path, value) {
      frame.cancel();
      const base = preview.current ?? chartThemeOf(scene);
      endGesture(scene, preview, show, themeValue(base, path) === value && preview.current === null ? null : withValue(base, path, value));
    },
    cancel() {
      frame.cancel();
      endGesture(scene, preview, show, null);
    },
    change(edit, label) {
      const current = chartThemeOf(scene);
      const base = editableTheme(current);
      const next = edit(base);
      if (next !== base) applyChartTheme(scene, next, label, { from: current, measure: rendererMeasure });
    },
  };
}
