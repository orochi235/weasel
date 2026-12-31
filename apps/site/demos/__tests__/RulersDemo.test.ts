import { describe, expect, it } from 'vitest';
import {
  asNodeId, createScene, type CanvasExtensionApi, type ContributionFrameCtx, type RectPose,
} from '@weasel-js/core';
import type { ActionDeps, ImmediateInvoker } from '@weasel-js/routing';
import { createRulers } from '@weasel-js/guides';
import { PART, ROOT } from '../RulersDemo';

function rulersAt(scale: number) {
  const rulers = createRulers({ guides: { addGuide: () => {}, removeGuide: () => {}, getGuides: () => [] }, root: ROOT });
  const api = { requestRedraw: () => {}, getSurfaceRect: () => ({ x: 0, y: 0, width: 520, height: 340 }) } as unknown as CanvasExtensionApi;
  rulers.contribution.attach!(api, { get: () => undefined });
  rulers.contribution.beforePaint!({ view: { x: -40, y: -40, scale: { x: scale, y: scale } } } as ContributionFrameCtx);
  return rulers;
}

describe('RulersDemo', () => {
  it('rules the document in inches at every zoom, the opening one included', () => {
    for (const scale of [0.25, 0.5, 1, 1.5, 2, 4, 8]) {
      const layout = rulersAt(scale).layout()!;
      expect([scale, layout.top.unit, layout.left.unit]).toEqual([scale, 'in', 'in']);
    }
  });

  it('still rules the millimeter part in metric units', () => {
    const rulers = rulersAt(1);
    const scene = createScene<object, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: asNodeId('part'), kind: 'group', layer: 'main', parent: null, units: PART, pose: { x: 260, y: 90, width: 200, height: 160 }, data: {} }],
    });
    const pointer = rulers.contribution.actions!.find((a) => a.id === 'rulers.pointer')!.invoker as ImmediateInvoker;
    pointer.run({ scene } as unknown as ActionDeps, { world: { x: 300, y: 120 }, over: true } as never);
    expect(rulers.layout()!.top.unit).toMatch(/^(mm|cm)$/);
  });
});
