/**
 * `<Canvas backgroundFill>`.
 *
 * Layer composition is read from the debug snapshot's layer list. The
 * recording GL context has no pixels, so this proves that a layer was
 * registered and ordered, never what it painted.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { render } from '@testing-library/react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import type { CanvasDebugSink } from '../../debug/types';
import { waitForFrame } from '../testing/stubCanvasContext';
import { stubPaintingContext } from '../testing/stubPaintingContext';

beforeAll(stubPaintingContext);

describe('<Canvas> backgroundFill prop', () => {
  it('includes a scene-background-fill layer before scene in the debug snapshot', async () => {
    const sinkRef: { current: CanvasDebugSink | null } =
      { current: null };

    render(
      <Canvas
        width={200}
        height={200}
        layers={{}} sceneLayers={{ layers: [{ key: 'scene', layer: { id: 'scene', label: 'Scene', draw: () => [] } }] }}
        backgroundFill={{ color: '#ff0000' }}
        debug={{ layers: true }}
        debugSinkRef={sinkRef}
      />,
    );
    await waitForFrame();

    const ids = sinkRef.current!.snapshot().layers.map((l) => l.id);
    expect(ids).toContain('scene');
    expect(ids).toContain('scene-background-fill');
    expect(ids.indexOf('scene-background-fill')).toBeLessThan(ids.indexOf('scene'));
  });

  it('omitting backgroundFill produces no scene-background-fill layer', async () => {
    const sinkRef: { current: CanvasDebugSink | null } =
      { current: null };

    render(
      <Canvas
        width={200}
        height={200}
        layers={{}} sceneLayers={{ layers: [{ key: 'scene', layer: { id: 'scene', label: 'Scene', draw: () => [] } }] }}
        debug={{ layers: true }}
        debugSinkRef={sinkRef}
      />,
    );
    await waitForFrame();

    const ids = sinkRef.current!.snapshot().layers.map((l) => l.id);
    expect(ids).toContain('scene');
    expect(ids).not.toContain('scene-background-fill');
  });
});
