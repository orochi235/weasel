import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OpenMenu } from '@weasel-js/routing';
import type { MenuEntry } from '@weasel-js/menu';
import { createMenuWidget } from './menuWidget';
import type { HudKeyEvent } from '../widget';
import { measureBy } from './menu.fixture';

const keydown = (key: string): HudKeyEvent => ({
  type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, native: null,
});

afterEach(() => { vi.useRealTimers(); });

describe('createMenuWidget dispose', () => {
  it('stops the menu and its timers when the row being typed into throws on commit', () => {
    vi.useFakeTimers();
    const entries: MenuEntry[] = [
      { kind: 'text', key: 'name', label: 'Name', value: 'abc', set: () => { throw new Error('rejected'); } },
      { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'item', key: 'x', label: 'X', run: () => {} }] },
    ];
    const open: OpenMenu = { seq: 1, source: 'keyboard', client: { x: 100, y: 100 }, entries };
    const onChange = vi.fn();
    const w = createMenuWidget({
      open, close: () => {}, toCanvas: (p) => p, canvasSize: () => ({ width: 800, height: 600 }),
      measure: measureBy((t) => t.length * 7), onChange,
    });
    w.onKey!(keydown('Enter'));
    w.onKey!(keydown('x'));
    const b = w.bounds;
    w.onPointer({ type: 'hovermove', x: b.x + 20, y: b.y + b.height * 0.75, native: null });
    expect(() => w.dispose()).toThrow('rejected');
    expect(w.disposed).toBe(true);
    onChange.mockClear();
    vi.advanceTimersByTime(1000);
    expect(onChange).not.toHaveBeenCalled();
  });
});
