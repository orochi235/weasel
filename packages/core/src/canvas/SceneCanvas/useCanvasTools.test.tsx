import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render } from '@testing-library/react';
import { SceneCanvas } from './SceneCanvas';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { createScene } from 'core/scene/scene';
import { type Tool, type ToolsApi, useTools } from '../../tools/overlayBinding';
import type { FeaturePreset } from './features';
import { WeaselProvider } from '../../WeaselProvider';

beforeAll(() => {
  (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).getContext = vi.fn(() => null);
});

describe('useCanvasTools', () => {
  it("starts without a defaultActiveTool naming a preset's tool the canvas left out, and says so", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const widget = {
      id: 'widget', eligibility: {},
      bindings: [{ spec: { kind: 'drag' }, actionId: 'insert', opts: { params: { kind: 'widget' } } }],
    } as unknown as Tool;
    const preset: FeaturePreset = { id: 'widgets', tools: [widget] };
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    let tools: ToolsApi | null = null;
    expect(() => render(
      <WeaselProvider>
        <SceneCanvas
          scene={scene} layers={{}} width={400} height={300} features={[preset]}
          defaultActiveTool="widget" onToolsCreated={(t) => { tools = t; }}
        />
      </WeaselProvider>,
    )).not.toThrow();
    expect(tools!.active).not.toBe('widget');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('defaultActiveTool "widget"'));
    warn.mockRestore();
  });

  it('starts without a defaultActiveTool naming a built-in the tools patch leaves out, and says so', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    let tools: ToolsApi | null = null;
    expect(() => render(
      <WeaselProvider>
        <SceneCanvas
          scene={scene} layers={{}} width={400} height={300} defaultTools={['hand']} tools={{ hand: false }}
          defaultActiveTool="hand" onToolsCreated={(t) => { tools = t; }}
        />
      </WeaselProvider>,
    )).not.toThrow();
    expect(tools!.active).not.toBe('hand');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('defaultActiveTool "hand"'));
    warn.mockRestore();
  });

  it("does not say a takeover's canvas starts without a defaultActiveTool it ignores", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const widget = {
      id: 'widget', eligibility: {},
      bindings: [{ spec: { kind: 'drag' }, actionId: 'insert', opts: { params: { kind: 'widget' } } }],
    } as unknown as Tool;
    const preset: FeaturePreset = { id: 'widgets', tools: [widget] };
    function Takeover() {
      const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
      const tools = useTools({ active: null, registry: {} });
      return <SceneCanvas scene={scene} layers={{}} width={400} height={300} tools={tools} features={[preset]} defaultActiveTool="widget" />;
    }
    render(<WeaselProvider><Takeover /></WeaselProvider>);
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('starting without it'));
    warn.mockRestore();
  });
});
