import { describe, it, expect, beforeAll } from 'vitest';
import { render } from '@testing-library/react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import { useTools } from '../../tools/overlayBinding';
import { defineTool } from '@weasel-js/routing';
import { WeaselProvider } from '../../WeaselProvider';
import type { RenderLayer } from 'core/layers/render';
import type { CanvasDebugSink } from '../../debug/types';
import { waitForFrame } from '../testing/stubCanvasContext';
import { stubPaintingContext } from '../testing/stubPaintingContext';

beforeAll(stubPaintingContext);

describe('Canvas decorationLayer prop', () => {
  it('stacks the decoration layer above the scene and below the tool overlay', async () => {
    const decorationLayer: RenderLayer<unknown> = {
      id: 'mode-decorations', label: 'Mode decorations', space: 'world', draw: () => [],
    };
    const toolOverlay: RenderLayer<unknown> = {
      id: 'tool-ov', label: 'tool overlay', space: 'screen', draw: () => [],
    };
    const sinkRef: { current: CanvasDebugSink | null } = { current: null };

    function Test() {
      const tools = useTools({
        active: 't',
        registry: { t: defineTool({ id: 't', overlay: toolOverlay }) },
      });
      return (
        <Canvas
          width={200}
          height={100}
          layers={{ decorationLayer: null, annotation: { layer: { ...decorationLayer, id: 'annotation' } } }}
          sceneLayers={{ layers: [{ key: 'scene', layer: { id: 'scene', label: 'Scene', draw: () => [] } }] }}
          decorationLayer={decorationLayer}
          tools={tools}
          debug={{ layers: true }}
          debugSinkRef={sinkRef}
        />
      );
    }

    render(<WeaselProvider><Test /></WeaselProvider>);
    await waitForFrame();
    // The recorded stack is a proxy for paint order: the recording context has no pixels to read.
    const ids = sinkRef.current!.snapshot().layers.map((l) => l.id);
    expect(ids).toEqual(expect.arrayContaining(['scene', 'mode-decorations', 'tool-ov']));
    expect(ids.indexOf('mode-decorations')).toBeGreaterThan(ids.indexOf('annotation'));
    expect(ids.indexOf('mode-decorations')).toBeLessThan(ids.indexOf('tool-ov'));
  });
});
