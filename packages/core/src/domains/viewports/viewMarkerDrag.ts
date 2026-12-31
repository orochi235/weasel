import { hitPredicate } from '@weasel-js/gestures';
import type { Action, AffordanceHit, InvocationCtx } from '@weasel-js/routing';
import type { SurfaceContribution } from 'canvas/extension/surfaceContribution';
import type { ViewMarkerGrab } from './viewMarker';

/** The action id a drag on a view marker routes to. */
export const VIEW_MARKER_DRAG = 'view-marker.drag';

/** The id of the entry {@link createViewMarkerContribution} builds. */
export const VIEW_MARKER_ENTRY_ID = 'view-marker';

const MARKER_KIND_PREFIX = 'layer:view-marker:';

/** The affordance a press holding `grab` routes as, which the marker drag starts from. What a canvas with no views
 *  answers from its `affordanceAt` for a marker it hit-tests itself. */
export function viewMarkerAffordance(grab: ViewMarkerGrab): AffordanceHit {
  return { kind: `${MARKER_KIND_PREFIX}${grab.markerId}`, owner: `view-marker:${grab.markerId}`, strength: 'shared', payload: grab };
}

/** Whether an affordance hit is on a view marker: for a binding that leaves a marker's press to its drag. */
export function isViewMarkerHit(hit: unknown): boolean {
  const kind = (hit as { kind?: unknown } | null | undefined)?.kind;
  return typeof kind === 'string' && kind.startsWith(MARKER_KIND_PREFIX);
}

/** The marker grab a press holds, or `null` for an affordance of another kind, or a marker's whose payload is no
 *  grab: a host may bind this action to a drag of its own. */
function grabIn(affordance: unknown): ViewMarkerGrab | null {
  if (!isViewMarkerHit(affordance)) return null;
  const grab = (affordance as { payload?: Partial<ViewMarkerGrab> | null }).payload;
  return typeof grab?.moveTo === 'function' ? grab as ViewMarkerGrab : null;
}

/** Drags the grabbed marker through its release position. Cancellation leaves it at its last live position. */
export function createViewMarkerDragAction(): Action {
  return {
    id: VIEW_MARKER_DRAG,
    label: 'View marker — drag',
    invoker: {
      timing: 'ongoing',
      start: (ctx: InvocationCtx) => {
        const grab = grabIn(ctx.drag?.affordance);
        if (!grab) return {};
        let last: { x: number; y: number } | undefined;
        const moveTo = (at: { x: number; y: number }): void => {
          last = { x: at.x, y: at.y };
          grab.moveTo(at);
        };
        return {
          kind: VIEW_MARKER_DRAG,
          onMove: (m) => { moveTo(m.drag?.current ?? m.world); },
          onEnd: (end, reason) => {
            const at = end.drag?.current;
            if (reason === 'commit' && at && (last?.x !== at.x || last?.y !== at.y)) moveTo(at);
          },
        };
      },
    },
  };
}

/**
 * The always-on entry (id `'view-marker'`) that binds a drag on any marker to {@link VIEW_MARKER_DRAG}.
 * A `<SceneCanvas>` installs it, beside a `tools` takeover too, unless `actions={null}` leaves it out; to turn
 * marker dragging back on there, pass it in `ambient`.
 */
export function createViewMarkerContribution(): SurfaceContribution {
  return {
    id: VIEW_MARKER_ENTRY_ID,
    eligibility: { always: true },
    actions: [createViewMarkerDragAction()],
    bindings: [{
      spec: {
        kind: 'drag',
        target: { kindOf: hitPredicate(isViewMarkerHit) },
      },
      actionId: VIEW_MARKER_DRAG,
      opts: { id: 'view-marker.drag' },
    }],
  };
}
