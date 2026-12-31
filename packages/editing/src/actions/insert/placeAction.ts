import { defineAction, reportRefusal, type Action, type ImmediateParams, type ModifierState } from '@weasel-js/routing';
import { SNAP_ROLES, snapMods } from '@weasel-js/core/engine';
import { gesturePlaneReader, inPlane, insertLayer, insertSite, minSizeOf } from '@weasel-js/core';
import { insertKind, insertShape, placeableSize, takesMinimum } from './shape';
import { fitRadialExtras, heldRadius, leastRadius, raiseRadius } from './extras';
import { clearedSelection, restoreSelection, viewPlaneOf } from './session';
import type {} from '@weasel-js/core';
import { INSERT_GROUP } from '../../actionGroups';

/** What the dispatcher lays under an immediate action's params for a pointer event (`immediateRunParams`). */
const CLICK_FIELDS = [
  'world', 'press', 'clientX', 'clientY', 'affordance', 'bodyTarget', 'bodyKind', 'mods', 'roles', 'viewId', 'held', 'carry',
] as const;

const NO_KEYS: ModifierState = { alt: false, ctrl: false, meta: false, shift: false };

/** The keys a click held, and the roles the dispatcher resolved them to (`ImmediateParams`). */
function clickRoles(params: Readonly<Record<string, unknown>> | undefined) {
  const p = params as ImmediateParams | undefined;
  return { modifiers: p?.mods ?? NO_KEYS, ...(p?.roles ? { roles: p.roles } : {}) };
}

/**
 * Click-to-insert: the companion to `insertAction` for a click, which draws
 * no box. It commits a node of `params.kind` at `params.size`, centered on the
 * click's press, snapped through a `point` session of the `snap` dep unless the
 * click held `snap.suspend` (Ctrl), and commits
 * through the same `insert` dep a drag commits through. Its extras are the
 * ones a drag out from the click's center to the size's corner makes
 * (`insertShape`), built from the rest of the binding's params, except that a
 * polygon or star is fitted inside the size, turned to the binding's `rotation` or 0.
 *
 * A `minSize` in the params floors the size, and goes on to the node; a polygon
 * or star grows past the size until its own extent is no smaller. A line or a
 * pencil takes no minimum, as a drag of one does. Style params (a shape tool's
 * fill, stroke, …) reach the dep as `extras.style`.
 *
 * A container that refuses the node with a reason (`DropRefusal`) gets nothing, and the reason is reported
 * (`reportRefusal`).
 *
 * A binding with no `size`, or one not finite and positive on both sides,
 * places nothing: the kind's extent is the tool's to name, and a click has none
 * of its own. A line may be 0 on one side (an axis-aligned line), never on both.
 * The size is judged as asked, before a minimum floors it.
 */
export const placeAction: Action = inPlane(defineAction({
  id: 'place',
  label: 'Place',
  group: INSERT_GROUP,
  eligible: { capability: 'shape.create' },
  modifierRoles: SNAP_ROLES,
  requires: ['insert', 'insertInto', 'canDropInto', 'operands', 'snap', 'scene', 'view'],
  invoker: {
    timing: 'immediate',
    run(deps, params) {
      const dep = deps.insert;
      const asked = params?.size;
      const kind = insertKind(params);
      const click = params as ImmediateParams | undefined;
      const pressed = click?.press ?? click?.world;
      // The size the binding asked for is judged before any minimum floors it.
      if (!dep || !asked || !pressed || !placeableSize(kind, asked)) return;
      // A minimum floors the size as it floors a drag, and not for a kind it does not apply to.
      const min = takesMinimum(kind) ? minSizeOf(params) : null;
      const size = min
        ? { width: Math.max(asked.width, min.width), height: Math.max(asked.height, min.height) }
        : asked;
      // A minimum past any finite size places nothing either.
      if (!placeableSize(kind, size)) return;
      const { x, y } = pressed;

      const prior = deps.operands ? [...deps.operands.get()] : [];
      deps.operands?.set([]);
      let committed = false;
      const planeOf = viewPlaneOf(deps.view);
      try {
        const site = deps.scene
          ? insertSite(deps.scene, { at: { x, y }, into: deps.insertInto?.get(), canDropInto: deps.canDropInto, ...(planeOf ? { planeOf } : {}) })
          : null;
        if (site?.refusal) {
          reportRefusal({ action: { id: 'place', label: 'Place' }, reason: site.refusal.reason });
          return;
        }
        const parent = site?.parent ?? null;
        const snap = deps.snap?.begin({ gesture: 'point', press: { x, y }, ...(parent === null ? {} : { parent }) });
        let out;
        try {
          out = snap?.at({ x, y }, snapMods(clickRoles(params)));
        } finally {
          snap?.end();
        }
        const at = out ? out.point : { x, y };
        const binding: Record<string, unknown> = { ...params, originMode: 'center' };
        for (const k of [...CLICK_FIELDS, 'size']) delete binding[k];
        // A radial kind reads a turn off the drag's direction, which a click has none of.
        if (binding['kind'] === 'polygon' || binding['kind'] === 'star') binding['rotation'] ??= 0;
        const landing = out?.landing;
        const shape = insertShape(
          binding,
          {
            shaped: { start: at, current: { x: at.x + size.width / 2, y: at.y + size.height / 2 } },
            altHeld: false,
            ...(landing !== undefined ? { landings: { start: landing } } : {}),
          },
          null, 0,
          { x, y },
        );
        const { extras } = shape;
        let { bounds, ends } = shape;
        fitRadialExtras(extras, size);
        const least = min && leastRadius(extras, min);
        // The drag the click stands for reads its diagonal as the radius, so the box is grown here, about the click,
        // to hold a radius the fit to the size left short of the minimum.
        if (least !== null && (heldRadius(extras) ?? least) < least) {
          raiseRadius(extras, least);
          const hw = Math.max(bounds.width / 2, least);
          const hh = Math.max(bounds.height / 2, least);
          bounds = { x: at.x - hw, y: at.y - hh, width: hw * 2, height: hh * 2 };
          ends = { ...ends, end: { x: at.x + hw, y: at.y + hh } };
        }
        // The click was carried into the plane of the layer under it; the dep finds where it lands from there.
        const plane = gesturePlaneReader(deps)();
        committed = dep.commit(bounds, extras, plane ? { ...ends, plane } : ends, clearedSelection({ priorSelection: prior, selection: deps.operands })) !== null;
      } finally {
        if (!committed) restoreSelection({ priorSelection: prior, selection: deps.operands });
      }
    },
  },
  /** Like `insert`, needs no selection. */
  enabled: () => true as const,
}), insertLayer);
