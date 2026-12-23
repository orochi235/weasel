import { isElement } from '@weasel-js/gestures';
import { useLatest } from '@weasel-js/react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { lensIdsOf } from './lensScene';
import type { LensScene } from './lensTypes';

/** The lens whose hit box `target` is in, if any: an element of this window's or, in a portal, another's. */
function pressedLens<C>(scene: LensScene<C>, target: EventTarget | null): string | null {
  const hit = isElement(target) ? target.closest<HTMLElement>('.lk-lens-hit') : null;
  const node = hit?.dataset.node;
  return node === undefined ? null : (lensIdsOf(scene, node)?.lensId ?? null);
}

/** The lens whose own DOM over its body (its chrome, zoom or a readout's control) `target` is in, if any. */
function interiorLens(target: EventTarget | null): string | null {
  const interior = isElement(target) ? target.closest<HTMLElement>('.lk-lens-interior') : null;
  return interior?.dataset.lens ?? null;
}

/**
 * Reports the lens the scene's selection focuses on mount and each new selection focuses after, and the selected lens again on a press on a lens that leaves the
 * selection as it was, so a press takes the focus back from a chrome toggle. A press focuses the lens it lands on
 * when that lens is selected, and otherwise the first selected. A press on a lens's chrome or zoom, which selects
 * nothing, focuses that lens. The press half runs around the dispatcher's own:
 * `start` in the capture phase, before the press picks, and `end` after it.
 */
export function useFocusReports<C>(
  scene: LensScene<C>,
  onFocusLens: ((id: string | null) => void) | undefined,
) {
  const focusRef = useLatest(onFocusLens);
  const press = useRef<{ on: boolean; reported: boolean; lens: string | null }>({
    on: false,
    reported: false,
    lens: null,
  });
  const report = useCallback(() => {
    const selected = scene.getSelection().map((id) => lensIdsOf(scene, id)?.lensId ?? null);
    const pressed = press.current.lens;
    const lens = pressed !== null && selected.includes(pressed) ? pressed : selected[0];
    focusRef.current?.(lens ?? null);
  }, [scene, focusRef]);
  useEffect(() => {
    let last = scene.getSelection();
    // A scene that comes with a lens selected focuses it, as the canvas shows it.
    if (last.length > 0) report();
    return scene.subscribe(() => {
      const next = scene.getSelection();
      if (next === last) return;
      last = next;
      press.current.reported = true;
      report();
    });
  }, [scene, report]);
  return useMemo(
    () => ({
      start: (e: { target: EventTarget | null }) => {
        press.current = { on: true, reported: false, lens: pressedLens(scene, e.target) };
        // Ahead of the control pressed, so an action it fires lands on this lens.
        const over = interiorLens(e.target);
        if (over !== null) focusRef.current?.(over);
      },
      end: (e: { target: EventTarget | null }) => {
        const { on, reported } = press.current;
        const hit = pressedLens(scene, e.target) !== null;
        if (on && !reported && hit && scene.getSelection().length > 0) report();
        press.current = { on: false, reported: false, lens: null };
      },
    }),
    [scene, report, focusRef],
  );
}
