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

describe('mirrorFocusedTree beside a host that writes the canvas\'s ARIA while it is up', () => {
  it('takes only its own id out of an aria-owns the host rewrote with other whitespace', () => {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    const hud = createHud();
    const w = menu();
    hud.add(w);
    const detach = mirrorFocusedTree(canvas, hud);
    hud.focus(w);
    canvas.setAttribute('aria-owns', `own-list\n${canvas.getAttribute('aria-owns')}`);
    detach();
    expect(canvas.getAttribute('aria-owns')).toBe('own-list');
    canvas.remove();
  });

  it('puts back the active descendant the host set last, though the highlight moved after', () => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-activedescendant', 'first');
    document.body.appendChild(canvas);
    const hud = createHud();
    let active = 'a';
    let changed = () => {};
    const w: Widget = {
      ...menu(),
      accessibleTree: {
        read: () => ({ role: 'menu', key: 'root', children: ['a', 'b'].map((key) => ({ role: 'menuitem', key, label: key, active: key === active })) }),
        subscribe: (fn) => { changed = fn; return () => {}; },
      },
    };
    hud.add(w);
    const detach = mirrorFocusedTree(canvas, hud);
    hud.focus(w);
    canvas.setAttribute('aria-activedescendant', 'second');
    active = 'b';
    changed();
    expect(document.getElementById(canvas.getAttribute('aria-activedescendant')!)?.textContent).toBe('b');
    detach();
    expect(canvas.getAttribute('aria-activedescendant')).toBe('second');
    canvas.remove();
  });
});

describe('mirrorFocusedTree of a leaf whose role is not named by its text', () => {
  it('names a separator with aria-label', () => {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    const hud = createHud();
    const tree: HudAccessibleNode = {
      role: 'list', key: 'root', children: [
        { role: 'separator', key: 'cut', label: 'Pinned', range: { now: 1, min: 0, max: 3 } },
        { role: 'listitem', key: 'row', label: 'Row' },
      ],
    };
    const w: Widget = { ...menu(), accessibleTree: { read: () => tree, subscribe: () => () => {} } };
    hud.add(w);
    const detach = mirrorFocusedTree(canvas, hud);
    hud.focus(w);
    const [cut, row] = document.getElementById(canvas.getAttribute('aria-owns')!)!.children;
    expect([cut!.getAttribute('aria-label'), cut!.textContent]).toEqual(['Pinned', '']);
    expect([row!.getAttribute('aria-label'), row!.textContent]).toEqual([null, 'Row']);
    detach();
    canvas.remove();
  });
});

it('uses the listbox as the active option owner and names author-named leaves', () => {
  const canvas = document.body.appendChild(document.createElement('canvas'));
  const hud = createHud();
  const tree: HudAccessibleNode = {
    key: 'list', role: 'listbox', children: [
      { key: 'group', role: 'group', children: [{ key: 'item', role: 'option', active: true }] },
      { key: 'alert', role: 'alertdialog', label: 'Delete selection?' },
    ],
  };
  const w: Widget = { ...menu(), accessibleTree: { read: () => tree, subscribe: () => () => {} } };
  hud.add(w);
  const detach = mirrorFocusedTree(canvas, hud);
  try {
    hud.focus(w);
    const list = document.getElementById(canvas.getAttribute('aria-owns')!)!;
    const [group, alert] = list.children;
    expect(list.getAttribute('aria-activedescendant')).toBe(group!.firstElementChild!.id);
    expect(group!.hasAttribute('aria-activedescendant')).toBe(false);
    expect(alert!.getAttribute('aria-label')).toBe('Delete selection?');
  } finally {
    detach();
    canvas.remove();
  }
});

describe('mirrorFocusedTree of a canvas in a shadow root', () => {
  it('moves an existing mirror when the disconnected canvas joins a shadow root', () => {
    const canvas = document.createElement('canvas');
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const hud = createHud();
    let notify = () => {};
    const w: Widget = {
      ...menu(),
      accessibleTree: {
        read: () => node,
        subscribe: (fn) => { notify = fn; return () => {}; },
      },
    };
    hud.add(w);
    hud.focus(w);
    const detach = mirrorFocusedTree(canvas, hud);
    try {
      const id = canvas.getAttribute('aria-owns')!;
      const mirror = document.getElementById(id);
      expect(mirror).not.toBeNull();
      shadow.appendChild(canvas);
      notify();
      expect(shadow.getElementById(id)).toBe(mirror);
    } finally {
      detach();
      host.remove();
    }
  });

  it('puts the mirror in that root, where the canvas and the nested menu can refer to it', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const canvas = document.createElement('canvas');
    shadow.appendChild(canvas);
    const hud = createHud();
    const tree: HudAccessibleNode = {
      role: 'menu', key: 'root', children: [
        { role: 'menu', key: 'sub', children: [{ role: 'menuitem', key: 'a', label: 'A', active: true }] },
      ],
    };
    const w: Widget = { ...menu(), accessibleTree: { read: () => tree, subscribe: () => () => {} } };
    hud.add(w);
    const detach = mirrorFocusedTree(canvas, hud);
    hud.focus(w);
    const root = shadow.getElementById(canvas.getAttribute('aria-owns')!)!;
    const item = shadow.getElementById(canvas.getAttribute('aria-activedescendant')!)!;
    expect(item.textContent).toBe('A');
    expect(item.parentElement!.getAttribute('aria-activedescendant')).toBe(item.id);
    expect(root.contains(item)).toBe(true);
    detach();
    expect([...shadow.children]).toEqual([canvas]);
    host.remove();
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
