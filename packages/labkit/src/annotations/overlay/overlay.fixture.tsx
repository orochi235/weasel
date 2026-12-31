/** The overlay tests' shared stage: a tiled surface over two stubbed panes, and the overlays on them. */
import { useMemo, useRef } from 'react';
import { vi } from 'vitest';
import { SurfaceCanvasContext, SurfaceContext } from '../../surface/SurfaceContext';
import type { SurfaceClear, SurfaceHandle } from '../../surface/useTiledSurface';
import { useTiledSurface } from '../../surface/useTiledSurface';
import { AnnotationTargets } from '../controls/AnnotationTargets';
import { createMarkStore } from '../records/store';
import type { AnnotationsCapability, AnnotationTarget } from '../types';

export function stubBox(
  el: HTMLElement,
  left: number,
  top: number,
  width: number,
  height: number,
): void {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect);
}

export function Harness({
  toolId = 'rect',
  onRegisterClear,
  canvas = null,
  onSurface,
  hideA = false,
}: {
  toolId?: string;
  /** Unmount pane a's element, keeping its target declared and its ref object. */
  hideA?: boolean;
  /** Told each tile a clear is registered for, and handed the clear. */
  onRegisterClear?: (id: string, clear: SurfaceClear) => void;
  /** The shared buffer the overlays paint into. */
  canvas?: HTMLCanvasElement | null;
  /** Handed the surface, for a test that drives it. */
  onSurface?: (surface: SurfaceHandle) => void;
}) {
  const a = useRef<HTMLDivElement | null>(null);
  const b = useRef<HTMLDivElement | null>(null);
  const tiled = useTiledSurface({ onFrame: () => {} });
  const surface = useMemo<SurfaceHandle>(
    () =>
      onRegisterClear
        ? {
            ...tiled,
            registerClear: (id, clear) => {
              onRegisterClear(id, clear);
              return tiled.registerClear(id, clear);
            },
          }
        : tiled,
    [tiled, onRegisterClear],
  );
  const annotations = useRef(createMarkStore({ targets: () => [] })).current;
  onSurface?.(surface);

  const capability: AnnotationsCapability = {
    targets: (): AnnotationTarget[] => [
      { id: 'pane:a', ref: a, content: { width: 200, height: 100 } },
      { id: 'pane:b', ref: b, content: { width: 200, height: 100 } },
    ],
  };

  return (
    <SurfaceContext.Provider value={surface}>
      <SurfaceCanvasContext.Provider value={{ over: canvas, under: null }}>
        <div
          data-testid="stage"
          ref={(el) => {
            if (!el) return;
            // A non-zero container origin, so a rect composed against the
            // wrong one is visible rather than accidentally right.
            stubBox(el, 12, 7, 800, 600);
            surface.containerRef(el);
          }}
        >
          {hideA ? null : (
            <div
              data-testid="a"
              ref={(el) => {
                a.current = el;
                if (el) stubBox(el, 40, 20, 200, 100);
              }}
            />
          )}
          <div
            data-testid="b"
            ref={(el) => {
              b.current = el;
              if (el) stubBox(el, 400, 300, 200, 100);
            }}
          />
          <AnnotationTargets
            capability={capability}
            state={{}}
            config={{}}
            trial={{ id: 'harness', view: null }}
            annotations={annotations}
            activeToolId={toolId}
          />
        </div>
      </SurfaceCanvasContext.Provider>
    </SurfaceContext.Provider>
  );
}
