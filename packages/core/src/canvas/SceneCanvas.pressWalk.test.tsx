/**
 * A press is resolved by one walk over what the frame paints, topmost first: slot and registered layers by their
 * hit-tests and view markers by their grabs, in the order and under the gate the frame paints them.
 */
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { createRef } from 'react';
import { SceneCanvas } from './SceneCanvas';
import { CanvasView } from './CanvasView';
import { ViewMarker } from './ViewMarker';
import { useOptionalViewRegistry, type ViewRegistry } from './viewRegistry';
import { createScene } from 'core/scene/scene';
import type { RenderLayer } from 'core/layers/render';
import type { SceneCanvasApi } from './canvasExtension';
import type { SceneCanvasLayers } from './SceneCanvas/props';
import type { Node } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import { rectAim } from 'domains/viewports/aim';
import type { ViewMarkerProps } from 'domains/viewports/viewMarker';

type D = { kind: 'rect' };
type P = { x: number; y: number; width: number; height: number };

const ROOT: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const PIP = { id: 'pip', bounds: { x: 0, y: 0, width: 400, height: 300 }, defaultView: ROOT };

const widthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
const heightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 400 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 300 });
});
afterAll(() => {
  if (widthDesc) Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDesc);
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  if (heightDesc) Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDesc);
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
});
afterEach(() => { cleanup(); });

/** A slot layer that claims every point. */
const claiming = (id: string): RenderLayer<unknown> => ({ id, label: id, space: 'screen', draw: () => [], hitTest: () => ({}) });

/** A marker outlining the world square at (`x`, `x`), 100 on a side, in `target`'s frame. */
const marker = (id: string, x: number, target: string | null): ViewMarkerProps => ({
  id, target, source: { aim: () => rectAim(null, { x, y: x, width: 100, height: 100 }), setAim: vi.fn() },
});

type Props = {
  layers?: SceneCanvasLayers<Node<D, 'main', P>, P>;
  layerOrder?: string[];
  layerVisibility?: Record<string, boolean>;
  markers?: ViewMarkerProps[];
  pip?: boolean;
};

function mount({ markers = [], pip = false, ...props }: Props): ViewRegistry {
  let registry: ViewRegistry | null = null;
  function Probe() {
    registry = useOptionalViewRegistry();
    return null;
  }
  const api = createRef<SceneCanvasApi>();
  const scene = createScene<D, 'main', P>({ systemLayers: [{ id: 'main' }] });
  render(
    <SceneCanvas scene={scene} layers={{}} width={400} height={300} defaultView={ROOT} ref={api} {...props}>
      <Probe />
      {pip ? <CanvasView {...PIP} /> : null}
      {markers.map((m) => <ViewMarker key={m.id} {...m} />)}
    </SceneCanvas>,
  );
  return registry!;
}

const ownerAt = (registry: ViewRegistry, x: number, y: number): string | null =>
  registry.surface()!.pressAt(x, y)?.owner ?? null;

describe('a press on the root', () => {
  it('passes through a marker hidden by layerVisibility', () => {
    const shown = mount({ markers: [marker('m', 100, null)] });
    expect(ownerAt(shown, 150, 150)).toBe('view-marker:m');
    cleanup();
    const hidden = mount({ markers: [marker('m', 100, null)], layerVisibility: { 'view-marker:m': false } });
    expect(ownerAt(hidden, 150, 150)).toBeNull();
  });

  it('takes the marker layerOrder paints on top where two overlap', () => {
    const markers = [marker('a', 100, null), marker('b', 120, null)];
    expect(ownerAt(mount({ markers }), 150, 150)).toBe('view-marker:b');
    cleanup();
    expect(ownerAt(mount({ markers, layerOrder: ['view-marker:b', 'view-marker:a'] }), 150, 150)).toBe('view-marker:a');
  });

  it('gives a marker painted over a slot that claims the point the press', () => {
    const layers = { probe: { layer: claiming('probe'), after: 'scene' as const } };
    const registry = mount({ layers, markers: [marker('m', 100, null)] });
    expect(ownerAt(registry, 150, 150)).toBe('view-marker:m');
    expect(ownerAt(registry, 50, 50)).toBe('probe');
  });
});

describe('a press in a view', () => {
  it('gives a marker painted over a slot that claims the point the press', () => {
    const layers = { probe: { layer: claiming('probe'), after: 'scene' as const } };
    const registry = mount({ layers, pip: true, markers: [marker('m', 100, 'pip')] });
    const pressed = (x: number, y: number) => registry.get('pip')!.target.affordanceAt!({ x, y })?.owner ?? null;
    expect(pressed(150, 150)).toBe('view-marker:m');
    expect(pressed(50, 50)).toBe('probe');
  });
});

describe('occlusion over a view', () => {
  it('lets a slot that layerOrder paints above an interactive view take the press', () => {
    const layers = { probe: { layer: claiming('probe'), after: 'scene' as const } };
    const below = mount({ layers, pip: true, layerOrder: ['probe', 'pip'] });
    expect(below.surface()!.claimsAbove(50, 50, below.get('pip')!.layer as RenderLayer<unknown>)).toBe(false);
    cleanup();
    const above = mount({ layers, pip: true, layerOrder: ['pip', 'probe'] });
    expect(above.surface()!.claimsAbove(50, 50, above.get('pip')!.layer as RenderLayer<unknown>)).toBe(true);
  });
});
