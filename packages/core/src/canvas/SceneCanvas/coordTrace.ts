/** One `clientToWorld` call, so a cursor position can be reconciled with the
 *  world point it became. A canvas keeps these once an inspector asks for
 *  them (`CanvasInspection.coords`). */
export interface CoordTraceEntry {
  ts: number;
  clientX: number;
  clientY: number;
  rect: { left: number; top: number; width: number; height: number } | null;
  view: { x: number; y: number; scaleX: number; scaleY: number } | null;
  world: { x: number; y: number };
  /** True when the canvas element was unavailable and the conversion returned the client point. */
  fallback: boolean;
  via: 'canvas' | 'override' | 'fallback';
}

/** How one `clientToWorld` call mapped its point: which conversion answered, and the rect and view it used. */
export type CoordMapping = Pick<CoordTraceEntry, 'via' | 'rect' | 'view' | 'fallback'>;

export const FALLBACK_MAPPING: CoordMapping = { via: 'fallback', rect: null, view: null, fallback: true };
export const OVERRIDE_MAPPING: CoordMapping = { via: 'override', rect: null, view: null, fallback: false };
