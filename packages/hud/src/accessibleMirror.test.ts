import { describe, expect, it } from 'vitest';
import { mirrorFocusedTree } from './accessibleMirror';
import { createHud } from './hud';
import type { HudAccessibleNode, Widget } from './widget';

const node: HudAccessibleNode = {
  role: 'menu', key: 'root', children: [{ role: 'menuitem', key: 'a', label: 'A', active: true }],
};

function menu(): Widget {
  return {
    id: 'w', bounds: { x: 0, y: 0, width: 1, height: 1 }, hidden: false, focusable: true,
    draw: () => [], hitTest: () => false, onPointer: () => {}, dispose: () => {},
    accessibleTree: { read: () => node, subscribe: () => () => {} },
  };
}

describe('mirrorFocusedTree on a canvas with ARIA of its own', () => {
  it("keeps the canvas's aria-owns beside the mirror's and puts both attributes back when focus leaves", () => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-owns', 'own-list');
    canvas.setAttribute('aria-activedescendant', 'own-item');
    document.body.appendChild(canvas);
    const hud = createHud();
    const w = menu();
    hud.add(w);
    const detach = mirrorFocusedTree(canvas, hud);
    expect(canvas.getAttribute('aria-owns')).toBe('own-list');
    expect(canvas.getAttribute('aria-activedescendant')).toBe('own-item');
    hud.focus(w);
    const owns = canvas.getAttribute('aria-owns')!.split(' ');
    expect(owns[0]).toBe('own-list');
    expect(document.getElementById(owns[1]!)?.getAttribute('role')).toBe('menu');
    hud.focus(null);
    expect(canvas.getAttribute('aria-owns')).toBe('own-list');
    expect(canvas.getAttribute('aria-activedescendant')).toBe('own-item');
    detach();
    expect(canvas.getAttribute('aria-owns')).toBe('own-list');
    canvas.remove();
  });
});

describe('mirrorFocusedTree of a menu with a current page', () => {
  it('writes aria-current="page" on that row only', () => {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    const hud = createHud();
    const tree: HudAccessibleNode = {
      role: 'menu', key: 'root', children: [
        { role: 'menuitem', key: 'home', label: 'Home', current: 'page' },
        { role: 'menuitem', key: 'about', label: 'About' },
      ],
    };
    const w: Widget = { ...menu(), accessibleTree: { read: () => tree, subscribe: () => () => {} } };
    hud.add(w);
    const detach = mirrorFocusedTree(canvas, hud);
    hud.focus(w);
    const root = document.getElementById(canvas.getAttribute('aria-owns')!)!;
    expect([...root.children].map((el) => el.getAttribute('aria-current'))).toEqual(['page', null]);
    detach();
    canvas.remove();
  });
});
