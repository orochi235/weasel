import { describe, it, expect, vi } from 'vitest';
import { createHud } from './hud';
import type { Widget } from './widget';

function widget(id: string, extra: Partial<Widget> = {}): Widget {
  return {
    id, bounds: { x: 0, y: 0, width: 10, height: 10 }, hidden: false,
    draw: () => [], hitTest: () => false, onPointer: () => {}, dispose: () => {},
    focusable: true,
    ...extra,
  };
}

describe('Hud focus', () => {
  it('keeps a widget out of the HUD while its removal is being announced', () => {
    const hud = createHud();
    const dispose = vi.fn();
    const w = widget('removed', {
      dispose,
      onFocusChange(focused) {
        if (!focused) {
          hud.add(w);
          hud.focus(w);
        }
      },
    });
    hud.add(w);
    hud.focus(w);
    hud.remove(w);
    expect(hud.widgets()).toEqual([]);
    expect(hud.focused).toBeNull();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it('notifies the next widget and focus subscribers even when blur throws', () => {
    const hud = createHud();
    const failed = new Error('blur failed');
    const a = widget('a', { onFocusChange: (holds) => { if (!holds) throw failed; } });
    const gained = vi.fn();
    const b = widget('b', { onFocusChange: gained });
    hud.add(a);
    hud.add(b);
    hud.focus(a);
    const heard = vi.fn();
    hud.subscribeFocus(heard);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(hud.focus(b)).toBe(true);
      expect(gained).toHaveBeenCalledWith(true);
      expect(heard).toHaveBeenCalledWith(b);
      expect(log).toHaveBeenCalledWith('weasel-hud: widget.onFocusChange threw', failed);
    } finally {
      log.mockRestore();
    }
  });

  it('starts with nothing focused', () => {
    const hud = createHud();
    expect(hud.focused).toBeNull();
    expect(hud.focusVisible).toBe(false);
  });

  it('focuses a focusable widget and blurs with null', () => {
    const hud = createHud();
    const a = widget('a');
    hud.add(a);
    expect(hud.focus(a)).toBe(true);
    expect(hud.focused).toBe(a);
    hud.focus(null);
    expect(hud.focused).toBeNull();
  });

  it('refuses a widget that is not focusable, hidden, or not in the HUD', () => {
    const hud = createHud();
    const plain = widget('plain', { focusable: undefined });
    const hidden = widget('hidden', { hidden: true });
    const stranger = widget('stranger');
    hud.add(plain);
    hud.add(hidden);
    for (const w of [plain, hidden, stranger]) {
      expect(hud.focus(w)).toBe(false);
      expect(hud.focused).toBeNull();
    }
  });

  it('tells the widgets that gain and lose focus', () => {
    const hud = createHud();
    const a = widget('a', { onFocusChange: vi.fn() });
    const b = widget('b', { onFocusChange: vi.fn() });
    hud.add(a);
    hud.add(b);
    hud.focus(a);
    hud.focus(b);
    expect(a.onFocusChange).toHaveBeenNthCalledWith(1, true);
    expect(a.onFocusChange).toHaveBeenNthCalledWith(2, false);
    expect(b.onFocusChange).toHaveBeenCalledWith(true);
  });

  it('tells a widget Tab reaches which way Tab moved, and nothing of it for a focus given', () => {
    const hud = createHud();
    const a = widget('a', { onFocusChange: vi.fn() });
    hud.add(a);
    hud.moveFocus('prev');
    expect(a.onFocusChange).toHaveBeenLastCalledWith(true, { step: 'prev' });
    hud.focus(null);
    hud.focus(a);
    expect(a.onFocusChange).toHaveBeenLastCalledWith(true);
  });

  it('notifies subscribers once per change, not on a repeat', () => {
    const hud = createHud();
    const a = widget('a');
    hud.add(a);
    const seen: (string | null)[] = [];
    const off = hud.subscribeFocus((w) => seen.push(w?.id ?? null));
    hud.focus(a);
    hud.focus(a);
    hud.focus(null);
    off();
    hud.focus(a);
    expect(seen).toEqual(['a', null]);
  });

  it('records whether focus should show a ring', () => {
    const hud = createHud();
    const a = widget('a');
    hud.add(a);
    hud.focus(a, { visible: true });
    expect(hud.focusVisible).toBe(true);
    hud.focus(a, { visible: false });
    expect(hud.focusVisible).toBe(false);
    hud.focus(null);
    expect(hud.focusVisible).toBe(false);
  });

  it('redraws when focus changes', () => {
    const hud = createHud();
    const host = { requestRedraw: vi.fn(), subscribeFrame: () => () => {} };
    const a = widget('a');
    hud.add(a);
    hud.bind(host);
    host.requestRedraw.mockClear();
    hud.focus(a);
    expect(host.requestRedraw).toHaveBeenCalled();
  });

  it('blurs a focused widget that is removed or disposed', () => {
    const hud = createHud();
    const a = widget('a');
    hud.add(a);
    hud.focus(a);
    hud.remove(a);
    expect(hud.focused).toBeNull();

    const btn = hud.button({ id: 'b', x: 0, y: 0, width: 10, height: 10, label: 'b' });
    hud.focus(btn);
    btn.dispose();
    expect(hud.focused).toBeNull();
  });
});

describe('Hud focus moved again by what hears it move', () => {
  /** A widget recording each focus change it is told of, and running `on` as it hears one. */
  function listening(id: string, log: string[], on: (focused: boolean) => void = () => {}): Widget {
    return widget(id, { onFocusChange: (f) => { log.push(`${id} ${f ? 'gained' : 'lost'}`); on(f); } });
  }

  it('drops a change a losing widget overtakes: the widget it was for hears nothing, and focus says so', () => {
    const hud = createHud();
    const log: string[] = [];
    const c = listening('c', log);
    const a = listening('a', log, (f) => { if (!f) hud.focus(c); });
    const b = listening('b', log);
    for (const w of [a, b, c]) hud.add(w);
    hud.focus(a);
    const reports: (string | undefined)[] = [];
    hud.subscribeFocus((w) => { reports.push(w?.id); });
    log.length = 0;
    expect(hud.focus(b)).toBe(false);
    expect(hud.focused).toBe(c);
    expect(log).toEqual(['a lost', 'c gained']);
    expect(reports).toEqual(['c']);
  });

  it('tells a widget once when an overtaking change ends on it too', () => {
    const hud = createHud();
    const log: string[] = [];
    const c = listening('c', log);
    const b = listening('b', log);
    const a = listening('a', log, (f) => { if (!f) { hud.focus(c); hud.focus(b); } });
    for (const w of [a, b, c]) hud.add(w);
    hud.focus(a);
    const reports: (string | undefined)[] = [];
    hud.subscribeFocus((w) => { reports.push(w?.id); });
    log.length = 0;
    expect(hud.focus(b)).toBe(true);
    expect(log).toEqual(['a lost', 'c gained', 'c lost', 'b gained']);
    expect(reports).toEqual(['c', 'b']);
  });

  it('answers with what holds focus once a listener that declines it is done', () => {
    const hud = createHud();
    const b = widget('b');
    hud.add(b);
    hud.subscribeFocus((w) => { if (w === b) hud.focus(null); });
    expect(hud.focus(b)).toBe(false);
    expect(hud.moveFocus('next')).toBeNull();
    expect(hud.focused).toBeNull();
  });
});

describe('Hud tab order', () => {
  it('falls back to document order, skipping what cannot take focus', () => {
    const hud = createHud();
    const a = widget('a');
    const deco = widget('deco', { focusable: false });
    const b = widget('b');
    const gone = widget('gone', { hidden: true });
    for (const w of [a, deco, b, gone]) hud.add(w);
    expect(hud.tabOrder().map((w) => w.id)).toEqual(['a', 'b']);
  });

  it('puts a declared order first, ascending, ties in document order', () => {
    const hud = createHud();
    for (const w of [
      widget('plain1'),
      widget('second', { tabOrder: 2 }),
      widget('firstA', { tabOrder: 1 }),
      widget('plain2'),
      widget('firstB', { tabOrder: 1 }),
    ]) hud.add(w);
    expect(hud.tabOrder().map((w) => w.id))
      .toEqual(['firstA', 'firstB', 'second', 'plain1', 'plain2']);
  });

  it('moves forward from nothing to the first, and off the end to nothing', () => {
    const hud = createHud();
    const a = widget('a');
    const b = widget('b');
    hud.add(a);
    hud.add(b);
    expect(hud.moveFocus('next')).toBe(a);
    expect(hud.moveFocus('next')).toBe(b);
    expect(hud.moveFocus('next')).toBeNull();
    expect(hud.focused).toBeNull();
  });

  it('moves backward from nothing to the last, and off the start to nothing', () => {
    const hud = createHud();
    const a = widget('a');
    const b = widget('b');
    hud.add(a);
    hud.add(b);
    expect(hud.moveFocus('prev')).toBe(b);
    expect(hud.moveFocus('prev')).toBe(a);
    expect(hud.moveFocus('prev')).toBeNull();
  });

  it('shows the ring for keyboard moves by default', () => {
    const hud = createHud();
    hud.add(widget('a'));
    hud.moveFocus('next');
    expect(hud.focusVisible).toBe(true);
  });

  it('continues from a focused widget that has since been hidden', () => {
    const hud = createHud();
    const a = widget('a');
    let hidden = false;
    const b = { ...widget('b'), get hidden() { return hidden; } };
    const c = widget('c');
    for (const w of [a, b, c]) hud.add(w);
    hud.focus(b);
    hidden = true;
    expect(hud.moveFocus('next')).toBe(c);
  });

  it('continues from a hidden widget by its declared place in the tab order', () => {
    const hud = createHud();
    const late = widget('late', { tabOrder: 2 });
    let hidden = false;
    const early = { ...widget('early', { tabOrder: 1 }), get hidden() { return hidden; } };
    const plain = widget('plain');
    for (const w of [late, plain, early]) hud.add(w);
    hud.focus(early);
    hidden = true;
    expect(hud.moveFocus('next')).toBe(late);
  });
});
