import { describe, it, expect } from 'vitest';
import { buildRouteRegistry, routesForSpec, PREDICATE_TARGET, type RegistryEntry } from './registry';
import type { Tool } from '../../types';
import { parseRoute, routeToSpec, specificity, type GestureSpec } from '@weasel-js/gestures';
import { hitPredicate } from '@weasel-js/gestures';

function tool(id: string, bindings: unknown[]): Tool {
  return { id, bindings } as unknown as Tool;
}

describe('buildRouteRegistry', () => {
  it('returns an empty array for no tools', () => {
    expect(buildRouteRegistry([])).toEqual([]);
  });

  it('returns an empty array for a tool with no bindings', () => {
    expect(buildRouteRegistry([tool('select', [])])).toEqual([]);
  });

  it('flattens one row per binding', () => {
    const r = buildRouteRegistry([tool('select', [
      { spec: { kind: 'click', target: 'empty' }, actionId: 'clearSelection' },
      { spec: { kind: 'drag', target: 'selected-body' }, actionId: 'move' },
    ])]);
    expect(r).toContainEqual<RegistryEntry>({
      ownerId: 'select', actionId: 'clearSelection', phase: 'any',
      gesture: 'click', arg: undefined, target: 'empty', modifiers: {},
      spec: { kind: 'click', target: 'empty' },
    });
    expect(r).toContainEqual<RegistryEntry>({
      ownerId: 'select', actionId: 'move', phase: 'any',
      gesture: 'drag', arg: 'primary', target: 'selected-body', modifiers: {},
      spec: { kind: 'drag', target: 'selected-body' },
    });
    expect(r).toHaveLength(2);
  });

  it('maps spec kinds onto route-grammar gesture names', () => {
    const r = buildRouteRegistry([tool('t', [
      { spec: { kind: 'key', key: 'Escape' }, actionId: 'a' },
      { spec: { kind: 'keyHeld', key: ' ' }, actionId: 'b' },
      { spec: { kind: 'doubleClick' }, actionId: 'c' },
      { spec: { kind: 'pointerDown' }, actionId: 'd' },
    ])]);
    expect(r.map((e) => e.gesture)).toEqual(['keyDown', 'keyHeld', 'doubleClick', 'pointerDown']);
  });

  it('names multiTouch, carrying the finger count as the arg', () => {
    const r = buildRouteRegistry([tool('t', [
      { spec: { kind: 'multiTouch', fingers: 2 }, actionId: 'pinch' },
    ])]);
    expect(r.map((e) => [e.gesture, e.arg, e.target])).toEqual([['multiTouch', '2', undefined]]);
  });

  it('carries a drag’s button as the arg', () => {
    const r = buildRouteRegistry([tool('t', [
      { spec: { kind: 'drag' }, actionId: 'a' },
      { spec: { kind: 'drag', button: 'middle' }, actionId: 'b' },
    ])]);
    expect(r.map((e) => e.arg)).toEqual(['primary', 'middle']);
  });

  it('names drop and paste, carrying the MIME filter as the arg', () => {
    const r = buildRouteRegistry([tool('t', [
      { spec: { kind: 'drop', types: ['image/*', 'image/svg+xml'] }, actionId: 'ingest' },
      { spec: { kind: 'paste' }, actionId: 'ingest' },
    ])]);
    expect(r.map((e) => [e.gesture, e.arg, e.target])).toEqual([
      ['drop', 'image/*|image/svg+xml', undefined],
      ['paste', undefined, undefined],
    ]);
  });

  it('carries the gesture arg for arg-bearing kinds', () => {
    const r = buildRouteRegistry([tool('t', [
      { spec: { kind: 'key', key: 'ArrowUp' }, actionId: 'nudge' },
      { spec: { kind: 'key', key: ['a', 'b'] }, actionId: 'either' },
      { spec: { kind: 'wheel', direction: 'up' }, actionId: 'zoomIn' },
      { spec: { kind: 'wheel' }, actionId: 'zoomAny' },
      { spec: { kind: 'multiTouchTap', fingers: 2 }, actionId: 'undo' },
    ])]);
    expect(r.map((e) => e.arg)).toEqual(['ArrowUp', 'a|b', 'up', '*', '2']);
  });

  it('reports a predicate target as such — the grammar cannot name a function', () => {
    const r = buildRouteRegistry([tool('select', [
      { spec: { kind: 'drag', target: { kindOf: hitPredicate(() => true) } }, actionId: 'resize' },
    ])]);
    expect(r[0].target).toBe(PREDICATE_TARGET);
  });

  it('leaves target undefined for targetless gestures and untargeted specs', () => {
    const r = buildRouteRegistry([tool('t', [
      { spec: { kind: 'key', key: 'Escape', target: 'empty' }, actionId: 'escape' },
      { spec: { kind: 'click' }, actionId: 'anywhere' },
    ])]);
    expect(r.map((e) => e.target)).toEqual([undefined, undefined]);
  });

  it('translates ModSpec into the parsed form, dropping must-not-be-held keys', () => {
    const r = buildRouteRegistry([tool('t', [
      { spec: { kind: 'click', mods: { shift: true, alt: 'optional', meta: false } }, actionId: 'a' },
      { spec: { kind: 'click', mods: {} }, actionId: 'b' },
      { spec: { kind: 'click' }, actionId: 'c' },
    ])]);
    expect(r[0].modifiers).toEqual({ shift: 'required', alt: 'optional' });
    expect(r[1].modifiers).toEqual({});
    expect(r[2].modifiers).toEqual({});
  });

  it('reports the engaged phase only when the spec restricts to it', () => {
    const r = buildRouteRegistry([tool('polygon', [
      { spec: { kind: 'wheel', phase: 'engaged' }, actionId: 'polygon.adjustSides' },
      { spec: { kind: 'wheel' }, actionId: 'zoom' },
      { spec: { kind: 'wheel', phase: 'initial' }, actionId: 'other' },
    ])]);
    expect(r.map((e) => e.phase)).toEqual(['engaged', 'any', 'initial']);
  });

  it('walks every tool it is given', () => {
    const r = buildRouteRegistry([
      tool('a', [{ spec: { kind: 'click' }, actionId: 'x' }]),
      tool('b', [{ spec: { kind: 'click' }, actionId: 'y' }]),
    ]);
    expect(r.map((e) => e.ownerId)).toEqual(['a', 'b']);
  });

  it('carries the source spec on each row', () => {
    const spec = { kind: 'drag', target: 'selected-body', mods: { shift: true } };
    const r = buildRouteRegistry([tool('select', [{ spec, actionId: 'move' }])]);
    expect(r).toHaveLength(1);
    expect(r[0].spec).toBe(spec);
  });

  describe('phase resolution', () => {
    const phaseOfBinding = (phase: unknown) =>
      buildRouteRegistry([tool('t', [{ spec: { kind: 'click', phase }, actionId: 'a' }])])[0].phase;

    it('reports the wildcard as any', () => {
      expect(phaseOfBinding('*')).toBe('any');
    });

    it('reports an atom array by its agreed phase', () => {
      expect(phaseOfBinding([{ channel: '*', phase: 'engaged' }])).toBe('engaged');
      expect(phaseOfBinding([{ channel: '*', phase: 'initial' }])).toBe('initial');
      expect(phaseOfBinding([
        { channel: '&', phase: 'engaged' },
        { channel: 'select', phase: 'engaged' },
      ])).toBe('engaged');
    });

    it('reports any when atoms disagree or any atom is a wildcard', () => {
      expect(phaseOfBinding([
        { channel: '&', phase: 'initial' },
        { channel: 'select', phase: 'engaged' },
      ])).toBe('any');
      expect(phaseOfBinding([{ channel: '*', phase: '*' }])).toBe('any');
    });

    it('reports an empty atom array as any', () => {
      expect(phaseOfBinding([])).toBe('any');
    });
  });
});


/** Every `GestureSpec.kind` the grammar names, with a minimal spec of that
 *  kind. Adding a kind to `GestureSpec` without adding it here fails to
 *  compile — which is the point: the next kind cannot be answered in one
 *  place and forgotten in another. */
const SPEC_BY_KIND: Record<GestureSpec['kind'], GestureSpec> = {
  key: { kind: 'key', key: 'Escape' },
  'keyHeld': { kind: 'keyHeld', key: ' ' },
  wheel: { kind: 'wheel' },
  pinch: { kind: 'pinch' },
  click: { kind: 'click' },
  doubleClick: { kind: 'doubleClick' },
  contextMenu: { kind: 'contextMenu' },
  longPress: { kind: 'longPress' },
  drag: { kind: 'drag' },
  pointerDown: { kind: 'pointerDown' },
  hover: { kind: 'hover' },
  multiTouch: { kind: 'multiTouch', fingers: 2 },
  multiTouchTap: { kind: 'multiTouchTap', fingers: 2 },
  drop: { kind: 'drop' },
  carry: { kind: 'carry' },
  paste: { kind: 'paste' },
};

describe('routesForSpec', () => {
  it('emits a route for every spec kind the grammar names', () => {
    const unrouted = Object.entries(SPEC_BY_KIND)
      .filter(([, spec]) => routesForSpec(spec).length === 0)
      .map(([kind]) => kind);
    expect(unrouted).toEqual([]);
  });

  it('routes the content-ingestion gestures', () => {
    expect(routesForSpec({ kind: 'drop' } as GestureSpec)).toEqual(['[*:*] drop']);
    expect(routesForSpec({ kind: 'paste' } as GestureSpec)).toEqual(['[*:*] paste']);
    expect(routesForSpec({ kind: 'drop', types: ['image/png'] } as GestureSpec))
      .toEqual(['[*:*] drop(image/png)']);
  });

  it('routes a MIME list whose types hold a delimiter so routeToSpec reads the same list back', () => {
    const spec = { kind: 'carry', types: ['Shapes (2D) + 3D', 'a|b'] } as GestureSpec;
    const [route] = routesForSpec(spec);
    expect(routeToSpec(parseRoute(route!))).toMatchObject({ kind: 'carry', types: ['Shapes (2D) + 3D', 'a|b'] });
  });

  it('routes a five-finger gesture as a route parseRoute reads back', () => {
    const [route] = routesForSpec({ kind: 'multiTouch', fingers: 5 } as GestureSpec);
    expect(route).toBe('[*:*] multiTouch(5)');
    expect(parseRoute(route!).arg).toBe('5');
  });

  it('names a literal asterisk key, which the grammar would read as no key, so the route rebuilds it', () => {
    const [route] = routesForSpec({ kind: 'key', key: '*' } as GestureSpec);
    expect(route).toBe('[*:*] keyDown(Asterisk)');
    expect(routeToSpec(parseRoute(route!))).toMatchObject({ kind: 'key', key: '*' });
  });

  it('routes a key spelled by a name the matcher reads, such as Space, Esc, or Asterisk', () => {
    expect(routesForSpec({ kind: 'key', key: 'Space' } as GestureSpec)).toEqual(['[*:*] keyDown(Space)']);
    expect(routesForSpec({ kind: 'key', key: 'Esc' } as GestureSpec)).toEqual(['[*:*] keyDown(Esc)']);
    expect(routesForSpec({ kind: 'key', key: 'Asterisk' } as GestureSpec)).toEqual(['[*:*] keyDown(Asterisk)']);
  });

  it('escapes a target that would otherwise read back as another binding', () => {
    expect(routesForSpec({ kind: 'click', target: 'kind:rating+shift' })).toEqual(['[*:*] click => kind:rating\\+shift']);
    expect(routesForSpec({ kind: 'click', target: 'kind:vendor@2' })).toEqual(['[*:*] click => kind:vendor\\@2']);
    expect(routeToSpec(parseRoute(routesForSpec({ kind: 'click', target: 'kind:rating+shift' })[0]!)))
      .toMatchObject({ kind: 'click', target: 'kind:rating+shift' });
    expect(routesForSpec({ kind: 'click', target: 'kind:rating' })).toEqual(['[*:*] click => kind:rating']);
  });

  it('routes an empty phase list as the unrestricted phase, as the matcher reads it', () => {
    expect(routesForSpec({ kind: 'click', phase: [] } as GestureSpec)).toEqual(['[*:*] click']);
  });

  it('routes a hover that keeps reporting while a button is held', () => {
    expect(routesForSpec({ kind: 'hover', held: 'optional' })).toEqual(['[*:*] hover ?held']);
    expect(routesForSpec({ kind: 'hover', motion: 'leave', held: true })).toEqual(['[*:*] hover(leave) +held']);
  });

  it('routes a pinch with its direction arg', () => {
    expect(routesForSpec({ kind: 'pinch' } as GestureSpec)).toEqual(['[*:*] pinch']);
    expect(routesForSpec({ kind: 'pinch', direction: 'out' } as GestureSpec)).toEqual(['[*:*] pinch(out)']);
  });

  it('emits one route per key alternative', () => {
    expect(routesForSpec({ kind: 'key', key: ['ArrowUp', 'ArrowDown'] } as GestureSpec))
      .toEqual(['[*:*] keyDown(ArrowUp)', '[*:*] keyDown(ArrowDown)']);
  });

  it('renders a predicate target with the same sentinel the registry uses', () => {
    const [route] = routesForSpec({ kind: 'drag', target: { kindOf: hitPredicate(() => true) } } as unknown as GestureSpec);
    expect(route).toContain(PREDICATE_TARGET);
  });

  it('prints multiTouch with its finger count', () => {
    expect(routesForSpec({ kind: 'multiTouch', fingers: 2 })).toEqual(['[*:*] multiTouch(2)']);
  });

  it('prints a route that parses back to a spec of the same specificity', () => {
    const specs = [
      { kind: 'drag' },
      { kind: 'drag', phase: '*' },
      { kind: 'drag', phase: 'engaged', target: 'empty' },
      { kind: 'key', key: 'Escape', phase: [{ channel: '*', phase: 'initial' }] },
      { kind: 'click', target: 'selected-body', mods: { shift: true } },
    ] as GestureSpec[];
    for (const spec of specs) {
      const [route] = routesForSpec(spec);
      expect(specificity(routeToSpec(parseRoute(route!))), route).toEqual(specificity(spec));
    }
  });
});
