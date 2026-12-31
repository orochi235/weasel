import { asNodeId, SceneCanvas, useScene, type RectPose } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { arrange, edit, move, pick } from '@weasel-js/editing/presets';
import { solid, type Fill } from '@weasel-js/paint';
import { pref } from '@weasel-js/prefs';
import type { MenuDef } from '@weasel-js/routing';
import { ActionsProvider, useMenus } from '@weasel-js/routing/react';
import { ContextMenuHost, useContextMenu } from '@weasel-js/ui/components/Menu';
import { DemoStage } from './DemoStage';

const rect = (id: string, pose: RectPose, color: string) => ({
  id: asNodeId(id), kind: 'mark' as const, layer: 'default' as const, pose, data: { fill: { paint: solid(color) } },
});

const SELECTION = pref.group('', {
  edit: pref.group('', { duplicate: pref.action('duplicate'), delete: pref.action('delete') }),
  order: pref.group('', { forward: pref.action('reorder.forward'), backward: pref.action('reorder.backward') }),
});

const CANVAS = pref.group('', {
  selectAll: pref.action('selectAll'), undo: pref.action('undo'), redo: pref.action('redo'),
});

const MENUS: MenuDef[] = [
  { id: 'demo.selection', when: { bodyTarget: 'selected-body' }, menu: SELECTION },
  { id: 'demo.canvas', when: { bodyTarget: 'empty' }, menu: CANVAS },
  { id: 'demo.row', menu: SELECTION },
];

function Demo() {
  const scene = useScene<{ fill: Fill }, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: [
      rect('Green', { x: 30, y: 50, width: 90, height: 70 }, '#7fb069'),
      rect('Tan', { x: 160, y: 110, width: 80, height: 80 }, '#d4a574'),
      rect('Violet', { x: 270, y: 40, width: 90, height: 60 }, '#a48bd4'),
    ],
  });
  const selection = useSelection({ scene });
  useMenus(MENUS);
  const row = useContextMenu('demo.row');

  return (
    <div className="ckd-demo">
      <ContextMenuHost />
      <DemoStage width={400} height={260}>
        <SceneCanvas
          features={[pick, move, edit, arrange]}
          claimKeys
          className="ckd-canvas"
          scene={scene}
          selection={selection}
        />
      </DemoStage>
      <ul ref={row.ref}>
        {[...scene.nodes.keys()].map((id) => (
          <li key={id} onContextMenu={(e) => { selection.set([id]); row.onContextMenu(e); }}>{id}</li>
        ))}
      </ul>
    </div>
  );
}

export function ContextMenuDemo() {
  return <ActionsProvider><Demo /></ActionsProvider>;
}
