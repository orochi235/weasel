import { describe, it, expect } from 'vitest';
import { createHud } from '../hud';
import type { LensInput } from './aimInput';
import { loupeAimActions, recordHudOn, registerLoupe } from './loupeRoutes';

type Run = { run(deps: unknown, params?: unknown): void };

/** A surface whose client rect starts at `left`, 100 px square, with a HUD and one loupe recording what it hears. */
function surface(left: number) {
  const element = document.createElement('canvas');
  element.getBoundingClientRect = () => new DOMRect(left, 0, 100, 100);
  const hud = createHud();
  recordHudOn({ element, surface: null }, hud);
  const heard: string[] = [];
  const input: LensInput = {
    aimAt: (x) => { heard.push(`aim ${x}`); }, leave: () => { heard.push('leave'); },
    press: () => {}, routed: () => {}, release: () => {},
  };
  registerLoupe(hud, input);
  return { element, heard };
}

describe('loupeAimActions without a HUD of its own', () => {
  it('drives only the loupes on the surface under the aim, and sends leave to the one it left', () => {
    const a = surface(0);
    const b = surface(200);
    const [aim, leave] = loupeAimActions(undefined, new Set([a.element, b.element])) as unknown as { invoker: Run }[];
    aim!.invoker.run({}, { clientX: 50, clientY: 50 });
    aim!.invoker.run({}, { clientX: 250, clientY: 50 });
    leave!.invoker.run({});
    expect(a.heard).toEqual(['aim 50', 'leave']);
    expect(b.heard).toEqual(['aim 250', 'leave']);
  });
});

it('aims and leaves by dispatch surface when canvases overlap', () => {
  const back = surface(0);
  const front = surface(0);
  const [aim, leave] = loupeAimActions(undefined, new Set([back.element, front.element])) as unknown as { invoker: Run }[];
  aim!.invoker.run({ inputSurface: front.element }, { clientX: 50, clientY: 50 });
  leave!.invoker.run({ inputSurface: back.element });
  aim!.invoker.run({ inputSurface: front.element }, { clientX: 110, clientY: 50, held: true });
  leave!.invoker.run({ inputSurface: front.element });
  expect(back.heard).toEqual([]);
  expect(front.heard).toEqual(['aim 50', 'aim 110', 'leave']);
});
