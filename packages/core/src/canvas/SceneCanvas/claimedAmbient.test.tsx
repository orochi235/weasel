/**
 * An entry declaring `claimed`, installed through `<SceneCanvas ambient>`, hears only input that hit its own
 * affordances: the canvas installs it live under any tool without restating it as `always`.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, act } from '@testing-library/react';
import { SceneCanvas } from './SceneCanvas';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { createScene } from 'core/scene/scene';
import type { SurfaceContribution } from '../extension/surfaceContribution';
import { useTools } from '../../tools/overlayBinding';
import { WeaselProvider } from '../../WeaselProvider';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

/** A claimed entry whose one layer covers the canvas's left half, binding any press to an action of its own. */
function handles() {
  const presses = { count: 0 };
  const entry: SurfaceContribution = {
    id: 'handles',
    eligibility: { claimed: true },
    layers: [{ id: 'handles', label: 'handles', space: 'screen', draw: () => [], hitTest: (x) => (x < 50 ? {} : null) }],
    actions: [{ id: 'test.handles', label: 'handles', invoker: { timing: 'immediate', run: () => { presses.count += 1; } } }],
    bindings: [{ spec: { kind: 'pointerDown' }, actionId: 'test.handles' }],
  };
  return { entry, presses };
}

const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });

function Plain({ ambient }: { ambient: SurfaceContribution[] }) {
  return <SceneCanvas scene={scene} layers={{}} width={100} height={100} defaultTools={[]} ambient={ambient} />;
}

function Takeover({ ambient }: { ambient: SurfaceContribution[] }) {
  const tools = useTools({ active: null, registry: {} });
  return <SceneCanvas scene={scene} layers={{}} width={100} height={100} tools={tools} ambient={ambient} />;
}

function press(canvas: Element, clientX: number) {
  act(() => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX, clientY: 20,
    }));
    canvas.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 0, clientX, clientY: 20,
    }));
  });
}

describe('<SceneCanvas ambient> with a claimed entry', () => {
  it.each([['its own tools', Plain], ['a tools takeover', Takeover]])('routes it only input on its layer, under %s', (_name, Host) => {
    const { entry, presses } = handles();
    const canvas = render(<WeaselProvider><Host ambient={[entry]} /></WeaselProvider>).container.querySelector('canvas')!;
    press(canvas, 80);
    expect(presses.count).toBe(0);
    press(canvas, 20);
    expect(presses.count).toBe(1);
  });
});
