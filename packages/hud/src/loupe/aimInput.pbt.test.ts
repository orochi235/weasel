/**
 * Stateful property test of a lens following the pointer through the HUD's contribution: random moves, presses by a
 * mouse and two fingers on and off the part that holds the aim, back to back or overlapping, and every way a press
 * ends, against a model of which press owns the lens. Each move aims it at the point relative to the input unless the
 * press that owns it began on the held part.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { CanvasExtensionApi } from '@weasel-js/core';
import { LOUPE_AIM_ID } from '@weasel-js/loupe';
import { createHud } from '../hud';
import { runs, tally } from '../pbt.fixture';
import { createHudContribution } from '../tool';
import { lensAimInput } from './aimInput';
import { recordHudOn, registerLoupe } from './loupeRoutes';

const RUNS = 200;
const MOUSE = 1;

const ev = (type: string, pointerId: number, x = 0, y = 0) =>
  Object.assign(new Event(type, { bubbles: true }), { clientX: x, clientY: y, pointerId, pointerType: pointerId === MOUSE ? 'mouse' : 'touch' });

describe('a HUD lens’s aim (stateful)', () => {
  it('follows every move but those of a press that began on the held part, until that pointer lets go', async () => {
    const seen = tally();
    const at = { x: fc.integer({ min: -50, max: 250 }), y: fc.integer({ min: -50, max: 250 }) };
    const pointer = fc.constantFrom(MOUSE, 2, 3);
    const step = fc.oneof(
      { arbitrary: fc.record({ kind: fc.constant('move' as const), pointer, ...at }), weight: 14 },
      { arbitrary: fc.record({ kind: fc.constant('down' as const), pointer, ...at }), weight: 8 },
      { arbitrary: fc.record({ kind: fc.constant('up' as const), pointer, type: fc.constantFrom('pointerup', 'pointercancel') }), weight: 7 },
      { arbitrary: fc.constant({ kind: 'blur' as const }), weight: 1 },
    );
    await fc.assert(fc.property(fc.integer({ min: -100, max: 100 }), fc.integer({ min: -100, max: 100 }), fc.array(step, { maxLength: 40, size: 'large' }), (left, top, steps) => {
      const element = document.createElement('div');
      element.getBoundingClientRect = () => new DOMRect(left, top, 200, 200);
      document.body.append(element);
      const hud = createHud();
      const forget = recordHudOn({ element, surface: null }, hud);
      const aims: { x: number; y: number }[] = [];
      registerLoupe(hud, lensAimInput(element, { aimAt: (p) => { aims.push(p); }, holds: (p) => p.x < 50 }));
      const entry = createHudContribution();
      const detach = entry.attach!({ element, surface: null } as unknown as CanvasExtensionApi, undefined as never);
      const aim = entry.actions!.find((a) => a.id === LOUPE_AIM_ID)!.invoker as { run(deps: unknown, params: unknown): void };
      const down = new Set<number>();
      let owner: { pointer: number; holds: boolean } | null = null;
      for (const s of steps) {
        if (s.kind === 'blur') {
          window.dispatchEvent(new Event('blur'));
          down.clear();
          owner = null;
          continue;
        }
        if (s.kind === 'down') {
          if (owner && owner.pointer !== s.pointer) seen.hit('overlapping');
          else owner = { pointer: s.pointer, holds: s.x - left < 50 };
          down.add(s.pointer);
          element.dispatchEvent(ev('pointerdown', s.pointer, s.x, s.y));
          continue;
        }
        if (s.kind === 'up') {
          down.delete(s.pointer);
          if (owner?.pointer === s.pointer) owner = null;
          element.dispatchEvent(ev(s.type, s.pointer));
          continue;
        }
        // A finger off the glass moves nothing.
        if (s.pointer !== MOUSE && !down.has(s.pointer)) continue;
        const before = aims.length;
        aim.run({ inputSurface: element }, { clientX: s.x, clientY: s.y, held: down.has(s.pointer) });
        if (owner?.holds) {
          expect(aims).toHaveLength(before);
          seen.hit('frozen');
        } else {
          expect(aims.slice(before)).toEqual([{ x: s.x - left, y: s.y - top }]);
          seen.hit('aimed');
        }
      }
      detach?.();
      forget();
      element.remove();
    }), runs(RUNS));
    for (const name of ['aimed', 'frozen', 'overlapping']) seen.atLeast(name, 50);
  });
});
