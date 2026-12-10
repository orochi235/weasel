import { useVisibleRaf, type Op } from '@weasel-js/core';
import {
  editableTheme, rendererMeasure, setThemeValue, themeValue, type DiagramTheme, type ThemePath,
} from '@weasel-js/diagram';
import { useEffect, useRef } from 'react';
import type { ChartScene } from '../chartDocument';
import { applyChartTheme } from './applyChartTheme';
import { chartThemeOf } from './themeCommands';

/** The label every theme value edit is undone under. */
export const EDIT_THEME_LABEL = 'Edit theme';

/** What the Theme panel edits the chart's theme through. Every edit starts from the chart's own
 *  theme, forked first when that is a shipped one. */
export interface ThemeEdit {
  theme: DiagramTheme;
  /** A value moving under a gesture: applied at most once a frame, the whole gesture one undo entry. */
  input(path: ThemePath, value: string | number): void;
  /** The value a gesture settles on, or a single edit: applied now, and ends the gesture's entry. */
  commit(path: ThemePath, value: string | number): void;
  /** The gesture was abandoned: what it applied is taken back, leaving no undo entry. */
  cancel(): void;
  /** A whole-theme edit, such as a role added, as an undo entry of its own. */
  change(edit: (theme: DiagramTheme) => DiagramTheme, label: string): void;
}

const keyOf = (path: ThemePath): string => `theme:${path.join('.')}`;

type Pending = { current: { path: ThemePath; value: string | number } | null };

/** The running gesture: the id its first history entry got, and the ids of the entries it wrote. */
type Gesture = { current: { first: number; own: Set<number> } | null };

function applyEdit(scene: ChartScene, gesture: Gesture, path: ThemePath, value: string | number): void {
  const current = chartThemeOf(scene);
  if (themeValue(current, path) === value) return;
  const running = (gesture.current ??= { first: scene.history.nextEntryId(), own: new Set() });
  applyChartTheme(scene, setThemeValue(editableTheme(current), path, value), EDIT_THEME_LABEL, { coalesceKey: keyOf(path), from: current, measure: rendererMeasure });
  const top = scene.history.entries().undo.at(-1);
  if (top !== undefined && top.id >= running.first) running.own.add(top.id);
}

function flushPending(scene: ChartScene, pending: Pending, gesture: Gesture): void {
  const next = pending.current;
  pending.current = null;
  if (next !== null) applyEdit(scene, gesture, next.path, next.value);
}

/** Take back the gesture's own entries, leaving none to redo, and apply again any other edit made since
 *  it began, so an edit committed during the preview survives the cancel. */
function discardGesture(scene: ChartScene, { first, own }: NonNullable<Gesture['current']>): void {
  const undo = scene.history.entries().undo;
  let since = 0;
  while (since < undo.length && undo[undo.length - 1 - since]!.id >= first) since++;
  if (since === 0) return;
  const others: { label: string; ops: readonly Op[] }[] = [];
  const stop = scene.history.observe((step) => {
    if (step.kind !== 'goto' && step.kind !== 'undo') return;
    for (const e of step.entries) if (!own.has(e.id)) others.push({ label: e.label, ops: e.ops });
  });
  try {
    scene.jumpToHistoryIndex(scene.historyIndex() - since);
  } finally {
    stop();
  }
  scene.history.dropRedo();
  for (const { label, ops } of others.reverse()) {
    scene.history.seal();
    scene.history.applyOps([...ops], label);
  }
}

/** The Theme panel's edits to `scene`'s theme. */
export function useThemeEdit(scene: ChartScene): ThemeEdit {
  const pending: Pending = useRef<Pending['current']>(null);
  /** The running gesture, or null when none has written. */
  const gesture: Gesture = useRef<Gesture['current']>(null);
  const apply = (path: ThemePath, value: string | number) => applyEdit(scene, gesture, path, value);
  const flush = () => flushPending(scene, pending, gesture);
  const frame = useVisibleRaf(flush);
  useEffect(() => () => {
    flushPending(scene, pending, gesture);
    if (gesture.current === null) return;
    gesture.current = null;
    scene.history.seal();
  }, [scene]);
  return {
    theme: chartThemeOf(scene),
    input(path, value) {
      if (pending.current !== null && keyOf(pending.current.path) !== keyOf(path)) flush();
      pending.current = { path, value };
      frame.request();
    },
    commit(path, value) {
      frame.cancel();
      if (pending.current !== null && keyOf(pending.current.path) !== keyOf(path)) flush();
      pending.current = null;
      apply(path, value);
      gesture.current = null;
      scene.history.seal();
    },
    cancel() {
      frame.cancel();
      pending.current = null;
      const running = gesture.current;
      gesture.current = null;
      if (running !== null) discardGesture(scene, running);
      scene.history.seal();
    },
    change(edit, label) {
      const current = chartThemeOf(scene);
      const base = editableTheme(current);
      const next = edit(base);
      if (next !== base) applyChartTheme(scene, next, label, { from: current, measure: rendererMeasure });
    },
  };
}
