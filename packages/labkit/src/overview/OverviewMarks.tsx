/**
 * Every annotation target's marks, drawn read-only on the overview through the
 * export's own vector path: `markSvgNodes`, then `serializeSvg` — synchronous
 * with no `warmSvg`, since marks export nothing that loads on demand.
 */
import { clientScaleOf, type View } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import { serializeSvg } from '@weasel-js/svg';
import { type CSSProperties, type RefObject, useEffect, useReducer, useRef } from 'react';
import { useAnnotationsOptional } from '../annotations/controls/AnnotationsContext';
import { markSvgNodes } from '../annotations/export/svgNodes';
import { fitView } from '../annotations/overlay/view';
import type { AnnotationsApi, AnnotationTarget, AnnotationTargetInfo } from '../annotations/types';
import type { CameraContextValue } from '../canvas/CameraInput';
import { hostBox } from '../canvas/hostBox';
import { useLabCommandsOptional } from '../lab/LabContext';
import { useElementWatch } from '../surface/useElementWatch';

/** A target's box, in the camera's frame-local units. */
type LocalRect = Rect;

/** Where `el` sits in the camera's frame-local units: its client rect, measured against the camera's element in
 *  that element's own px, through the camera. */
export function localRectOf(
  el: HTMLElement,
  camera: Pick<CameraContextValue, 'element' | 'view'>,
): LocalRect | null {
  const h = hostBox(camera.element());
  if (!h) return null;
  const r = el.getBoundingClientRect();
  const v = camera.view.get();
  const sx = h.scaleX * v.scale.x;
  const sy = h.scaleY * v.scale.y;
  return {
    x: (r.left - h.left) / sx + v.x,
    y: (r.top - h.top) / sy + v.y,
    width: r.width / sx,
    height: r.height / sy,
  };
}

/** How wide `el` is in its own layout px, border included, whatever an ancestor's transform makes of it. */
function layoutWidth(el: HTMLElement): number {
  const r = el.getBoundingClientRect();
  return r.width / Math.abs(clientScaleOf(el, r).x);
}

/** The element a target's marks sit on. The capability's targets carry their
 *  `ref`; the store's type names only the half it reads. */
function elementOf(target: object): HTMLElement | null {
  return (target as { ref?: RefObject<HTMLElement | null> }).ref?.current ?? null;
}

/** Where a target's whole content box sits, as `box` is where its element does: the element shows the part of the
 *  content its camera is on, or with none the part that fits. `scale` is frame-local units to an element px. */
export function contentRectOf(
  target: AnnotationTargetInfo & Pick<Partial<AnnotationTarget>, 'view' | 'shown'>,
  box: LocalRect,
  scale: number,
): LocalRect {
  const pane = { width: box.width / scale, height: box.height / scale };
  const { zoom, pan } = target.view ?? fitView(target.content, pane, target.shown);
  return {
    x: box.x + pan.x * scale,
    y: box.y + pan.y * scale,
    width: target.content.width * zoom * scale,
    height: target.content.height * zoom * scale,
  };
}

function markupOf(
  api: AnnotationsApi,
  target: string,
  content: { width: number; height: number },
  shown: { width: number; height: number },
): string {
  const painted = api.paintedMarks(target);
  if (painted.length === 0) return '';
  // The document is shown at `shown` px, fitted like any SVG viewBox.
  const k = Math.min(shown.width / content.width, shown.height / content.height) || 1;
  const nodes = painted.flatMap(({ mark, style }) => markSvgNodes(mark, style, { x: k, y: k }));
  return serializeSvg(nodes, {
    viewBox: { x: 0, y: 0, width: content.width, height: content.height },
  });
}

/** Props for `<OverviewMarks>`. */
export interface OverviewMarksProps {
  fit: View;
  camera: CameraContextValue;
}

/**
 * Redraws when a target's element, or the camera's, resizes or moves, which can happen with no annotation, camera or
 * parent update: a sibling collapsing on the stage, say. The watched set follows the targets after each render.
 */
function useTargetGeometry(
  targets: readonly AnnotationTargetInfo[],
  camera: Pick<CameraContextValue, 'element'>,
  redraw: () => void,
): void {
  const { watch } = useElementWatch(redraw);
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const next = new Map<string, HTMLElement>();
    for (const t of targets) {
      const el = elementOf(t);
      if (el) next.set(`target:${t.id}`, el);
    }
    const host = camera.element();
    if (host && next.size > 0) next.set('camera', host);
    for (const key of keys.current) if (!next.has(key)) watch(key, null);
    for (const [key, el] of next) watch(key, el, { moves: true });
    keys.current = new Set(next.keys());
  });
}

const NO_TARGETS: readonly AnnotationTargetInfo[] = [];

/**
 * The marks of every target in the annotations store in scope, placed where
 * each target's content sits on the stage, following each target as it moves.
 * Draws nothing outside an annotating trial or while the lab hides marks, and
 * takes no input.
 */
export function OverviewMarks({ fit, camera }: OverviewMarksProps) {
  const api = useAnnotationsOptional();
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => api?.subscribe(redraw), [api]);
  const shown = useLabCommandsOptional()?.marks !== false;
  useTargetGeometry(api && shown ? api.targets() : NO_TARGETS, camera, redraw);
  if (!api || !shown) return null;
  const s = fit.scale.x;
  return (
    <>
      {api.targets().map((t) => {
        const el = elementOf(t);
        const on = el ? localRectOf(el, camera) : null;
        const drawn = el && on && on.width > 0 ? layoutWidth(el) : 0;
        const box = on && drawn > 0 ? contentRectOf(t, on, on.width / drawn) : null;
        const markup = box
          ? markupOf(api, t.id, t.content, { width: box.width * s, height: box.height * s })
          : '';
        if (!box || !markup) return null;
        const place = {
          ['--lk-overview-mx' as string]: `${(box.x - fit.x) * s}px`,
          ['--lk-overview-my' as string]: `${(box.y - fit.y) * s}px`,
          ['--lk-overview-mw' as string]: `${box.width * s}px`,
          ['--lk-overview-mh' as string]: `${box.height * s}px`,
        } as CSSProperties;
        return (
          <div
            key={t.id}
            className="lk-overview__marks"
            style={place}
            data-target={t.id}
            // biome-ignore lint/security/noDangerouslySetInnerHtml: the export's SVG serializer is the one vector path marks have; re-deriving React nodes would be a second.
            dangerouslySetInnerHTML={{ __html: markup }}
          />
        );
      })}
    </>
  );
}
