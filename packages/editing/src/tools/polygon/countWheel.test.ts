import { describe, it, expect, vi, afterEach } from 'vitest';
import { matchModifiers, type ModSpec } from '@weasel-js/gestures';
import { createToolOptionValues, toolOptionParams, WHEEL_BURST_MS, type ImmediateInvoker } from '@weasel-js/routing';
import { createPolygonTool } from './usePolygonTool';
import { createStarTool } from '../star/useStarTool';

const held = (mods: { alt?: boolean; shift?: boolean }) => ({ altKey: !!mods.alt, shiftKey: !!mods.shift, ctrlKey: false, metaKey: false });

afterEach(() => { vi.useRealTimers(); });

describe.each([
  ['polygon', createPolygonTool(), 'polygon.adjustSides'],
  ['star', createStarTool(), 'star.adjustPoints'],
])('the %s tool wheel while Alt draws from the center', (_name, tool, countAction) => {
  /** The action the first wheel binding admitting these modifiers runs. */
  const wheelFor = (mods: { alt?: boolean; shift?: boolean }) =>
    tool.bindings?.find((b) => b.spec.kind === 'wheel' && matchModifiers(held(mods), (b.spec as { mods?: ModSpec }).mods, true))?.actionId;

  it('steps the count with Alt held, as without', () => {
    expect(wheelFor({})).toBe(countAction);
    expect(wheelFor({ alt: true })).toBe(countAction);
  });

  it('rotates on Shift+wheel with Alt held, as without', () => {
    expect(wheelFor({ shift: true })).toBe('insert.rotate');
    expect(wheelFor({ shift: true, alt: true })).toBe('insert.rotate');
  });
});

describe.each([
  ['polygon', () => createPolygonTool(), 'polygon.adjustSides', 'sides', 6],
  ['star', () => createStarTool(), 'star.adjustPoints', 'points', 5],
] as const)('the %s tool count', (name, make, countAction, option, start) => {
  const setup = () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const tool = make();
    const values = createToolOptionValues();
    const action = tool.actions!.find((a) => a.id === countAction)!;
    const run = (params: Record<string, unknown>) =>
      (action.invoker as ImmediateInvoker).run({ toolOptionValues: values } as never, params as never);
    const count = () => (toolOptionParams(name, tool.options!, values) as Record<string, unknown>)[option];
    return { tool, run, count };
  };

  it('steps on ArrowUp and ArrowDown with Alt held, as without', () => {
    const { tool } = setup();
    const keyFor = (key: string, alt: boolean) =>
      tool.bindings?.find((b) => b.spec.kind === 'key' && (b.spec as { key?: string }).key === key
        && matchModifiers(held({ alt }), (b.spec as { mods?: ModSpec }).mods, true))?.actionId;
    for (const alt of [false, true]) {
      expect(keyFor('ArrowUp', alt)).toBe(countAction);
      expect(keyFor('ArrowDown', alt)).toBe(countAction);
    }
  });

  it("steps a trackpad's burst of small turns by the distance it travels, not once per event", () => {
    const { run, count } = setup();
    // Thirty 2px turns in one burst: the first steps at once, and 58px more is short of a second step.
    for (let i = 0; i < 30; i++) run({ deltaY: 2 });
    expect(count()).toBe(start + 1);
  });

  it('steps once for each notch of a mouse wheel, and once for each key press', () => {
    const { run, count } = setup();
    run({ deltaY: 3, deltaMode: 1 });
    run({ deltaY: 3, deltaMode: 1 });
    expect(count()).toBe(start + 2);
    vi.setSystemTime(Date.now() + WHEEL_BURST_MS + 1);
    run({ delta: -1 });
    expect(count()).toBe(start + 1);
  });
});
