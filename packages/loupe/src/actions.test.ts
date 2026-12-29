import { type Action, BETWEEN_GESTURES, heldKeySpec } from '@weasel-js/routing';
import { describe, expect, it } from 'vitest';
import {
  createLoupeActions,
  createLoupeCopyAction,
  createLoupePickAction,
  createLoupeToggleAction,
  LOUPE_AIM_ID,
  LOUPE_COPY_ID,
  LOUPE_LEAVE_ID,
  LOUPE_PEEK_ID,
  LOUPE_PICK_ID,
  LOUPE_TOGGLE_ID,
} from './actions';

const input = {
  shown: () => false,
  setPeeking: () => {},
  magnifyBy: () => {},
  aimAt: () => {},
  leave: () => {},
  dropping: () => false,
  pickAtPointer: () => {},
};

const ANY_MODS = { alt: 'optional', ctrl: 'optional', meta: 'optional', shift: 'optional' };

function specOf(id: string, peekKey: string | null = 'Alt'): unknown {
  const action = createLoupeActions(input, peekKey).find((a) => a.id === id)!;
  return (action.defaultBinding as { spec: unknown }[])[0]!.spec;
}

function peekSpec(peekKey: string): unknown {
  const peek = createLoupeActions(input, peekKey).find((a) => a.id === LOUPE_PEEK_ID)!;
  return (peek.defaultBinding as { spec: unknown }[])[0]!.spec;
}

describe('the loupe peek binding', () => {
  it('lets a modifier peek key match whatever modifiers are down', () => {
    expect(peekSpec('Alt')).toEqual({
      kind: 'keyHeld',
      key: 'Alt',
      mods: { alt: 'optional', ctrl: 'optional', meta: 'optional', shift: 'optional' },
    });
  });

  it('holds any other peek key to the rule every held key follows', () => {
    expect(peekSpec('z')).toEqual({
      kind: 'keyHeld',
      key: 'z',
      mods: { alt: 'optional', shift: 'optional' },
    });
    expect(peekSpec('z')).toEqual(heldKeySpec('z'));
  });

  it('registers no peek action without a key', () => {
    expect(createLoupeActions(input, null).map((a) => a.id)).not.toContain(LOUPE_PEEK_ID);
  });
});

describe('the loupe aim bindings', () => {
  it('follow the pointer pressed or not, under any modifiers', () => {
    expect(specOf(LOUPE_AIM_ID)).toEqual({ kind: 'hover', held: 'optional', mods: ANY_MODS });
    expect(specOf(LOUPE_AIM_ID, null)).toEqual({ kind: 'hover', held: 'optional', mods: ANY_MODS });
  });

  it('learn when the pointer leaves the host', () => {
    expect(specOf(LOUPE_LEAVE_ID)).toEqual({ kind: 'hover', motion: 'leave', mods: ANY_MODS });
  });

  it('hand the aim its client point, and whether a button is held', () => {
    const seen: [number, number, boolean][] = [];
    const aim = createLoupeActions({ ...input, aimAt: (x, y, held) => seen.push([x, y, held]) }, null).find(
      (a) => a.id === LOUPE_AIM_ID,
    )!;
    if (aim.invoker?.timing !== 'immediate') throw new Error('aim is not immediate');
    aim.invoker.run({} as never, { clientX: 7, clientY: 9 });
    aim.invoker.run({} as never, { clientX: 8, clientY: 9, held: true });
    expect(seen).toEqual([[7, 9, false], [8, 9, true]]);
  });

});

describe('the eyedropper click', () => {
  it('picks at the pointer while the eyedropper is on, and declines while it is off', () => {
    let on = false;
    let picks = 0;
    const pick = createLoupeActions(
      {
        ...input,
        dropping: () => on,
        pickAtPointer: () => {
          picks++;
        },
      },
      null,
    ).find((a) => a.id === LOUPE_PICK_ID)!;
    expect(specOf(LOUPE_PICK_ID)).toEqual({ kind: 'click', mods: ANY_MODS });
    expect(pick.enabled?.({} as never)).toBe('not-applicable');
    on = true;
    expect(pick.enabled?.({} as never)).toBe(true);
    if (pick.invoker?.timing !== 'immediate') throw new Error('pick is not immediate');
    pick.invoker.run({} as never, {});
    expect(picks).toBe(1);
  });

  it('asks the loupe it was given whether the eyedropper is on, by the method it has now', () => {
    class Loupe {
      on = true;
      shown() { return false; }
      setPeeking() {}
      magnifyBy() {}
      aimAt() {}
      leave() {}
      dropping() { return this.on; }
      pickAtPointer() {}
    }
    const loupe = new Loupe();
    const pick = createLoupeActions(loupe, null).find((a) => a.id === LOUPE_PICK_ID)!;
    expect(pick.enabled?.({} as never)).toBe(true);
    loupe.dropping = () => false;
    expect(pick.enabled?.({} as never)).toBe('not-applicable');
  });

  it('hands its own pick the click’s client point, or null when the click carries none', () => {
    const at: ({ x: number; y: number } | null)[] = [];
    const pick = createLoupePickAction({ dropping: () => true, pick: (client) => at.push(client) });
    if (pick.invoker?.timing !== 'immediate') throw new Error('pick is not immediate');
    pick.invoker.run({} as never, { clientX: 12, clientY: 34 });
    pick.invoker.run({} as never, {});
    expect(at).toEqual([{ x: 12, y: 34 }, null]);
  });

  it('hands a loupe’s pickAtPointer the click’s client point', () => {
    const at: unknown[] = [];
    const pick = createLoupeActions(
      { ...input, dropping: () => true, pickAtPointer: (client) => at.push(client) },
      null,
    ).find((a) => a.id === LOUPE_PICK_ID)!;
    if (pick.invoker?.timing !== 'immediate') throw new Error('pick is not immediate');
    pick.invoker.run({} as never, { clientX: 12, clientY: 34 });
    expect(at).toEqual([{ x: 12, y: 34 }]);
  });
});

/** Runs an immediate action's invoker, as the dispatcher does. */
function run(action: Action): void {
  void (action.invoker as unknown as { run: () => void }).run();
}

describe('the loupe toggle', () => {
  it('flips the lens and reports whether it is up', () => {
    let shown = false;
    const toggle = createLoupeToggleAction({ shown: () => shown, setShown: (v) => { shown = v; } });
    expect(toggle.id).toBe(LOUPE_TOGGLE_ID);
    expect(toggle.active?.()).toBe(false);
    run(toggle);
    expect(shown).toBe(true);
    expect(toggle.active?.()).toBe(true);
  });

  it('binds F2 between gestures by default, the given key, or none', () => {
    const keyOf = (key?: string | null) => {
      const action = createLoupeToggleAction({ shown: () => false, setShown: () => {} }, key);
      return (action.defaultBinding as { spec: { key: string; phase: unknown } }[] | undefined)?.[0]?.spec;
    };
    expect(keyOf()).toEqual({ kind: 'key', key: 'F2', phase: BETWEEN_GESTURES });
    expect(keyOf('l')?.key).toBe('l');
    expect(keyOf(null)).toBeUndefined();
  });
});

describe('the loupe copy', () => {
  it('declines while the lens reads no color', () => {
    const copy = createLoupeCopyAction({ color: () => null, write: () => true });
    expect(copy.id).toBe(LOUPE_COPY_ID);
    expect(copy.enabled?.()).toBe('not-applicable');
  });

  it('writes the color under the lens, and reports a refusal', async () => {
    const written: string[] = [];
    const refused: string[] = [];
    const copy = createLoupeCopyAction({
      color: () => '#336699',
      write: (hex) => { written.push(hex); return Promise.resolve(false); },
      refused: (hex) => refused.push(hex),
    });
    expect(copy.enabled?.()).toBe(true);
    run(copy);
    await Promise.resolve();
    await Promise.resolve();
    expect(written).toEqual(['#336699']);
    expect(refused).toEqual(['#336699']);
  });

  it.each([
    ['answers false', () => false],
    ['rejects', () => Promise.reject(new Error('denied'))],
    ['throws', () => { throw new Error('no clipboard'); }],
  ])('reports one refusal when the write %s', async (_, write) => {
    const refused: string[] = [];
    run(createLoupeCopyAction({ color: () => '#336699', write, refused: (hex) => refused.push(hex) }));
    await new Promise((done) => setTimeout(done, 0));
    expect(refused).toEqual(['#336699']);
  });

  it('reports nothing when the clipboard takes the color', async () => {
    const refused: string[] = [];
    run(createLoupeCopyAction({ color: () => '#fff', write: () => true, refused: (hex) => refused.push(hex) }));
    await Promise.resolve();
    await Promise.resolve();
    expect(refused).toEqual([]);
  });
});

it('peeks until both physical keys bound to Shift have ended', () => {
  const states: boolean[] = [];
  const peek = createLoupeActions({ ...input, setPeeking: (value) => states.push(value) }, 'Shift')
    .find((action) => action.id === LOUPE_PEEK_ID);
  if (peek?.invoker?.timing !== 'ongoing') throw new Error('peek is not ongoing');
  const left = peek.invoker.start({} as never, {});
  const right = peek.invoker.start({} as never, {});
  left?.onEnd?.({} as never, 'commit');
  expect(states.at(-1)).toBe(true);
  right?.onEnd?.({} as never, 'commit');
  expect(states).toEqual([true, false]);
});
