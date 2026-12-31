/**
 * Canvases under one provider share one menu store, so a def every canvas declares, from a preset, an ambient entry
 * or a tool, counts once: its rows appear once, rather than throwing on a key declared twice.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { pref } from '@weasel-js/prefs-schema';
import { render } from '@testing-library/react';
import { useEffect } from 'react';
import { useMenuHost } from '@weasel-js/routing/react';
import type { MenuDef, MenuHost } from '@weasel-js/routing';
import { SceneCanvas } from './SceneCanvas';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { createScene } from 'core/scene/scene';
import type { SurfaceContribution } from '../extension/surfaceContribution';
import type { Tool } from '../../tools/overlayBinding';
import type { FeaturePreset } from './features';
import { WeaselProvider } from '../../WeaselProvider';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

let host: MenuHost | null = null;
function Probe() {
  const h = useMenuHost();
  useEffect(() => { host = h; });
  return null;
}

const action = (id: string) => ({ id, label: id, invoker: { timing: 'immediate' as const, run: () => {} } });
const menu = (id: string, item: string): MenuDef => ({ id, menu: pref.group('', { [item]: pref.action(item) }) });

const ambientMenu = menu('test.canvas', 'cut');
const entry: SurfaceContribution = { id: 'menus', eligibility: { always: true }, actions: [action('cut')], menus: [ambientMenu] };
const presetMenu = menu('test.canvas', 'paste');
const preset: FeaturePreset = {
  id: 'test:menus', contributions: [{ id: 'preset-menus', eligibility: { always: true }, actions: [action('paste')], menus: [presetMenu] }],
};
const pen = { id: 'pen', eligibility: { focus: true }, actions: [action('nib')], menus: [menu('test.canvas', 'nib')] } as unknown as Tool;
const penPreset: FeaturePreset = { id: 'test:pen', tools: [pen] };

function Canvas() {
  const scene = createScene<unknown, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  return (
    <SceneCanvas
      scene={scene} layers={{}} width={100} height={100} ambient={[entry]} features={[preset, penPreset]}
      defaultActiveTool="pen"
    >
      <Probe />
    </SceneCanvas>
  );
}

function labels(id: string): string[] {
  host!.open({ menu: id, client: { x: 0, y: 0 } });
  const items = host!.current()?.entries.flatMap((e) => (e.kind === 'item' ? [e.label] : [])) ?? [];
  host!.close();
  return items;
}

describe('menus on two canvases under one provider', () => {
  it("count each def once, the preset's, the ambient entry's and the active tool's", () => {
    render(<WeaselProvider><Canvas /><Canvas /></WeaselProvider>);
    expect(labels('test.canvas')).toEqual(['paste', 'cut', 'nib']);
  });
});
