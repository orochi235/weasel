import type { GestureSpec, ModSpec, PhaseSpec, TargetSpec } from '../ui/spec';
import { parseTargetSpec } from '../ui/match';
import { formatRoute, type ParsedRoute } from './routeGrammar';
import { keyArgRoute, keyRouteToSpec } from './keyRouteGrammar';
import { specKindForRouteGesture } from './specKinds';
import { getGestureDescriptor } from './gestures';
import { decodeMimeList } from './routeEscape';

/**
 * Build the `GestureSpec` a parsed route describes, so a route string can
 * drive `matchSpec` and `specificity` directly.
 *
 * Wildcards become omitted fields: a `*` target, direction or MIME list, and a
 * `[*:*]` phase slot. `[*]` is `[&:*]`, which an ambient binding never
 * matches, so it stays a phase atom. A `keyDown` / `keyHeld` arg is read as a
 * key route, so `keyDown(z?shift)` yields `mods.shift: 'optional'`; a drop, carry, or
 * paste arg is a `|`-separated MIME list, split by `decodeMimeList` (an escaped
 * `\|`, or one inside a quoted MIME parameter, is the glob's own). A `drag` arg is the button, and its
 * `*` takes either button rather than being dropped.
 *
 * Throws on a route no spec can express: `keyUp`, a key, finger-count or
 * hover-motion wildcard, a paste requiring a modifier, a target that is not a `TargetSpec` form, or a slot
 * the gesture lacks — `held` on anything but `hover`, an `arg` where the
 * descriptor has none, a `target` where it has no target — which a spec could
 * only drop, matching more than the route says. An undefined slot is absent.
 */
export function routeToSpec(parsed: ParsedRoute): GestureSpec {
  const fail = (why: string): never => {
    throw new Error(`routeToSpec: ${why}: ${formatRoute(parsed)}`);
  };
  // A slot the gesture lacks would be dropped, widening the match, so it is refused instead.
  const desc = getGestureDescriptor(parsed.gesture);
  if (parsed.held !== undefined && parsed.gesture !== 'hover') fail(`${parsed.gesture} takes no held button`);
  if (parsed.arg !== undefined && !desc.arg) fail(`${parsed.gesture} has no arg`);
  if (parsed.target !== undefined && !desc.hasTarget) fail(`${parsed.gesture} has no target`);
  const arg = parsed.arg === '*' ? undefined : parsed.arg;

  const mods: ModSpec = {};
  for (const [name, req] of Object.entries(parsed.modifiers)) {
    if (req === undefined) continue;
    mods[name as keyof ModSpec] = req === 'required' ? true : 'optional';
  }

  const common: { mods?: ModSpec; phase?: PhaseSpec } = {};
  const isUnconstrained = parsed.phases.length === 1
    && parsed.phases[0]!.channel === '*' && parsed.phases[0]!.phase === '*';
  if (!isUnconstrained) common.phase = parsed.phases;

  const withMods = <S extends GestureSpec>(spec: S): S => {
    const extra = spec.mods;
    const merged = { ...mods, ...extra };
    const out = { ...spec, ...common };
    if (Object.keys(merged).length > 0) out.mods = merged;
    return out;
  };

  let target: TargetSpec | undefined;
  if (parsed.target !== undefined && parsed.target !== '*') {
    if (parseTargetSpec(parsed.target as TargetSpec) === null) {
      fail(`"${parsed.target}" is not a target form`);
    }
    target = parsed.target as TargetSpec;
  }
  const t = target === undefined ? {} : { target };

  const kind = specKindForRouteGesture(parsed.gesture);
  switch (kind) {
    case undefined:
      return fail(`${parsed.gesture} has no GestureSpec kind`);
    case 'hover':
      // A hover spec is a move or a leave, never both, so a wildcard has nothing to mean.
      if (parsed.arg === '*') return fail('a hover spec moves or leaves, so it needs a concrete motion');
      return withMods({
        kind,
        ...(arg === 'leave' ? { motion: 'leave' as const } : {}),
        ...(parsed.held ? { held: parsed.held === 'required' ? (true as const) : ('optional' as const) } : {}),
        ...t,
      });
    case 'drag':
      return withMods({ kind, ...(parsed.arg !== undefined && parsed.arg !== 'primary' ? { button: parsed.arg as 'middle' | 'secondary' | '*' } : {}), ...t });
    case 'click':
    case 'pointerDown':
    case 'doubleClick':
    case 'contextMenu':
    case 'longPress':
      return withMods({ kind, ...t });
    case 'wheel':
      return withMods({ kind, ...(arg ? { direction: arg as 'up' | 'down' } : {}), ...t });
    case 'pinch':
      return withMods({ kind, ...(arg ? { direction: arg as 'in' | 'out' } : {}), ...t });
    case 'key':
    case 'keyHeld': {
      if (arg === undefined) return fail('a key spec needs a concrete key');
      return withMods({ ...keyRouteToSpec(keyArgRoute(arg, parsed.modifiers)), kind });
    }
    case 'multiTouch':
    case 'multiTouchTap':
      if (arg === undefined) return fail(`a ${kind} spec needs concrete fingers`);
      return withMods({ kind, fingers: Number(arg) });
    case 'carry':
      return withMods({ kind, ...mimeTypes(arg, fail), ...t });
    case 'drop':
      return withMods({ kind, ...mimeTypes(arg, fail) });
    case 'paste':
      if (Object.values(mods).includes(true)) return fail('a paste event reports no modifiers, so a spec can require none');
      return withMods({ kind, ...mimeTypes(arg, fail) });
  }
}

function mimeTypes(arg: string | undefined, fail: (why: string) => never): { types?: string[] } {
  if (arg === undefined) return {};
  const types = decodeMimeList(arg);
  if (types.includes('')) fail('a MIME list has an empty glob');
  return { types };
}
