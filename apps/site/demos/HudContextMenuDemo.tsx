import { useEffect } from 'react';
import { useIconRegistry } from '@weasel-js/icons/react';
import { solid, type Fill } from '@weasel-js/paint';
import { SceneCanvas, useScene } from '@weasel-js/core';
import { ActionsProvider, useMenuHost, useMenus } from '@weasel-js/routing/react';
import { rectPath, type Path } from '@weasel-js/geom';
import type { MenuDef, NodeId } from '@weasel-js/routing';
import { attachMenuHost } from '@weasel-js/hud';
import { pref } from '@weasel-js/prefs';
import { useHud, useHudContribution } from '@weasel-js/hud/react';
import { DemoStage } from './DemoStage';
import { useSelection } from '@weasel-js/editing';
import { arrange, edit, move, pick } from '@weasel-js/editing/presets';

interface NodeData { path: Path; fill: Fill }
interface Pose { x: number; y: number; width: number; height: number }

const W = 400, H = 260;

const rect = (id: string, pose: Pose, color: string) => ({
  id: id as NodeId, kind: 'mark' as const, layer: 'default' as const, pose,
  data: { path: rectPath(0, 0, pose.width, pose.height), fill: { paint: solid(color) } },
});

const MENUS: MenuDef[] = [
  {
    id: 'demo.selection', when: { bodyTarget: 'selected-body' }, menu: pref.group('', {
      edit: pref.group('', { duplicate: pref.action('duplicate'), delete: pref.action('delete') }),
      order: pref.group('', { forward: pref.action('reorder.forward'), backward: pref.action('reorder.backward') }),
    }),
  },
  {
    id: 'demo.canvas', when: { bodyTarget: 'empty' }, menu: pref.group('', {
      selectAll: pref.action('selectAll'), undo: pref.action('undo'), redo: pref.action('redo'),
    }),
  },
];

function Demo() {
  const scene = useScene<NodeData, 'default', Pose>({
    systemLayers: [{ id: 'default' }],
    initial: [
      rect('Green', { x: 30, y: 50, width: 90, height: 70 }, '#7fb069'),
      rect('Tan', { x: 160, y: 110, width: 80, height: 80 }, '#d4a574'),
      rect('Violet', { x: 270, y: 40, width: 90, height: 60 }, '#a48bd4'),
    ],
  });
  const selection = useSelection({ scene, mode: 'single' });
  useMenus(MENUS);

  const hud = useHud();
  const hudEntry = useHudContribution(hud, { font: 'sans-serif' });
  const host = useMenuHost();
  const icons = useIconRegistry();
  useEffect(() => {
    if (!host) return;
    return attachMenuHost(hud, host, icons ? { icons } : {});
  }, [hud, host, icons]);

  return (
    <DemoStage width={W} height={H}>
      <SceneCanvas
        features={[pick, move, edit, arrange]}
        claimKeys
        className="ckd-canvas"
        scene={scene}
        selection={selection}
        ambient={[hudEntry]}
      />
    </DemoStage>
  );
}

export function HudContextMenuDemo() {
  return (
    <div className="ckd-demo">
      <ActionsProvider><Demo /></ActionsProvider>
    </div>
  );
}
