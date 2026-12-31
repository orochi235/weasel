import { useEffect } from 'react';
import { SceneCanvas, useScene } from '@weasel-js/core';
import { arrange, edit, move, pick } from '@weasel-js/editing/presets';
import { attachMenuHost } from '@weasel-js/hud';
import { useHud, useHudContribution } from '@weasel-js/hud/react';
import { useIconRegistry } from '@weasel-js/icons/react';
import { solid } from '@weasel-js/paint';
import { pref } from '@weasel-js/prefs';
import type { MenuDef } from '@weasel-js/routing';
import { ActionsProvider, useMenuHost, useMenus } from '@weasel-js/routing/react';
import { DemoStage } from './DemoStage';

const SHAPES = [
  { id: 'Green', x: 30, y: 50, width: 90, height: 70, fill: { paint: solid('#7fb069') } },
  { id: 'Tan', x: 160, y: 110, width: 80, height: 80, fill: { paint: solid('#d4a574') } },
  { id: 'Violet', x: 270, y: 40, width: 90, height: 60, fill: { paint: solid('#a48bd4') } },
];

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
  const scene = useScene({ items: SHAPES });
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
    <DemoStage width={400} height={260}>
      <SceneCanvas
        className="ckd-canvas"
        features={[pick, move, edit, arrange]}
        claimKeys
        scene={scene}
        ambient={[hudEntry]}
      />
    </DemoStage>
  );
}

export function HudContextMenuDemo() {
  return <ActionsProvider><Demo /></ActionsProvider>;
}
