import { describe, expect, it } from 'vitest';
import { matchSpec, type GestureSpec, type InputEvent, type ModSpec } from '@weasel-js/gestures';
import { takesPlainEscape, withoutPlainEscape } from './reservedEscape';

const KEYS: (string | string[])[] = [[], 'Escape', 'Esc', 'q', ['Escape', 'q']];
const CODES: (string | string[] | undefined)[] = [undefined, 'Escape', 'KeyQ', ['Escape', 'KeyQ']];
const MOD_VALUES: (boolean | 'optional' | undefined)[] = [undefined, true, 'optional'];
// Keystrokes as keyboards send them: Escape's key and code go together, a letter's may not on another layout.
const STROKES: { key: string; code: string }[] = [
  { key: 'Escape', code: 'Escape' }, { key: 'q', code: 'KeyQ' }, { key: 'w', code: 'KeyW' }, { key: 'q', code: 'KeyW' },
];

function* specs(): Generator<GestureSpec> {
  for (const kind of ['key', 'keyHeld'] as const) {
    for (const key of KEYS) {
      for (const code of CODES) {
        for (const shift of MOD_VALUES) {
          for (const alt of MOD_VALUES) {
            const mods: ModSpec = { ...(shift !== undefined ? { shift } : {}), ...(alt !== undefined ? { alt } : {}) };
            yield { kind, key, ...(code !== undefined ? { code } : {}), ...(Object.keys(mods).length > 0 ? { mods } : {}) } as GestureSpec;
          }
        }
      }
    }
  }
}

function* strokes(kind: 'key' | 'keyHeld'): Generator<InputEvent> {
  for (const s of STROKES) {
    for (const shiftKey of [false, true]) {
      for (const altKey of [false, true]) {
        const e = { ...s, shiftKey, altKey, ctrlKey: false, metaKey: false };
        yield (kind === 'key' ? { kind, ...e } : { kind, phase: 'down', ...e }) as InputEvent;
      }
    }
  }
}

const isPlainEscape = (e: InputEvent): boolean =>
  (e.kind === 'key' || e.kind === 'keyHeld') && e.key === 'Escape' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey;

describe('withoutPlainEscape', () => {
  it('leaves every keystroke a spec matches but the plain Escape, and never that', () => {
    for (const spec of specs()) {
      if (spec.kind !== 'key' && spec.kind !== 'keyHeld') continue;
      const left = withoutPlainEscape(spec);
      for (const e of strokes(spec.kind)) {
        const before = matchSpec(e, spec, false);
        const after = left.some((s) => matchSpec(e, s, false));
        expect(after, `${JSON.stringify(spec)} on ${JSON.stringify(e)}`).toBe(before && !isPlainEscape(e));
      }
      for (const s of left) expect(takesPlainEscape(s)).toBe(false);
    }
  });

  it('keeps a key named by code beside an Escape key, and drops an Escape named by code', () => {
    expect(withoutPlainEscape({ kind: 'key', key: 'Escape', code: 'KeyQ' })).toEqual([{ kind: 'key', key: [], code: ['KeyQ'] }]);
    expect(withoutPlainEscape({ kind: 'key', key: 'q', code: 'Escape' })).toEqual([{ kind: 'key', key: ['q'] }]);
  });

  it('keeps Escape with a modifier it marks optional, that modifier required', () => {
    expect(withoutPlainEscape({ kind: 'key', key: 'Escape', mods: { shift: 'optional' } }))
      .toEqual([{ kind: 'key', key: 'Escape', mods: { shift: true } }]);
  });
});
