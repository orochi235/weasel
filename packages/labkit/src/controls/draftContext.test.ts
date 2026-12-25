import { AUTO, type PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it, vi } from 'vitest';
import type { ResolvedConfig } from '../config/types';
import { type DialogDraft, draftLeafContext } from './draftContext';
import { type LabConfigInput, labRowContext } from './labSource';

const resolvedOf = (children: Record<string, unknown>): ResolvedConfig =>
  ({
    group: { name: '', children },
    sections: [],
    renderers: {},
    dialogs: {},
    showIf: new Map(),
  }) as unknown as ResolvedConfig;

/** A dialog's draft held in a plain object, its context rebuilt after each write as the dialog redraws. */
function opened(input: LabConfigInput, path: string, pref: PrefLeaf, value: unknown) {
  const live = labRowContext(
    input,
    path,
    pref,
    { value, changed: true, draft: undefined, error: undefined, disabled: false, fields: [] },
    undefined,
  );
  const startsAuto = input.auto?.has(path) ?? false;
  const state: { value: unknown; auto: boolean } = { value, auto: startsAuto };
  const draft = (): DialogDraft => ({
    value: state.value,
    setValue: (next) => {
      state.value = next;
    },
    update: (fn) => {
      state.value = fn(state.value);
    },
    auto: state.auto,
    setAuto: (next) => {
      state.auto = next;
    },
  });
  return { state, ctx: () => draftLeafContext(live, draft()) };
}

const width = { kind: 'number', name: 'Width', default: 10 } as unknown as PrefLeaf;
const gap = { kind: 'number', name: 'Gap', default: 4, auto: { on: true } } as unknown as PrefLeaf;
const italic = {
  kind: 'boolean',
  name: 'Italic',
  default: false,
  encoding: {
    read: (stored: unknown) => stored === 'italic',
    write: (on: boolean) => (on ? 'italic' : 'normal'),
  },
} as unknown as PrefLeaf;
const resolved = resolvedOf({
  box: { name: 'Box', children: { width, height: width, gap, italic } },
});

const input = (config: Record<string, unknown>, extra: Partial<LabConfigInput> = {}) => {
  const setConfig = vi.fn();
  const setRowAuto = vi.fn();
  return {
    setConfig,
    setRowAuto,
    input: {
      resolved,
      config,
      shown: config,
      setConfig,
      setRowAuto,
      auto: new Set<string>(),
      ...extra,
    },
  };
};

describe('a dialog body’s context', () => {
  it('resets into the draft, through ctx.reset and through its source', () => {
    const { setConfig, input: at } = input({ box: { width: 3 } });
    const { state, ctx } = opened(at, 'box.width', width, 3);
    expect(ctx().reset).toBeDefined();
    ctx().reset?.();
    expect(state.value).toBe(10);
    expect(ctx().reset).toBeUndefined();
    state.value = 3;
    ctx().source.reset(['box.width']);
    expect(state.value).toBe(10);
    expect(setConfig).not.toHaveBeenCalled();
  });

  it('writes, updates and pins through its source into the draft, and passes other paths through', () => {
    const { setConfig, setRowAuto, input: at } = input({ box: { width: 3, height: 7 } });
    const { state, ctx } = opened(at, 'box.width', width, 3);
    ctx().source.write('box.width', 5);
    expect(state.value).toBe(5);
    expect(ctx().source.valueAt('box.width').value).toBe(5);
    ctx().source.update('box.width', (_prev, siblings) => siblings?.height);
    expect(state.value).toBe(7);
    ctx().source.setAuto?.('box.width', true);
    expect(setConfig).not.toHaveBeenCalled();
    expect(setRowAuto).not.toHaveBeenCalled();
    ctx().source.write('box.height', 1);
    expect(setConfig).toHaveBeenCalledWith('box.height', 1);
  });

  it('hands update and drafts.update the values beside its own', () => {
    const { input: at } = input({ box: { width: 3, height: 7 } });
    const { state, ctx } = opened(at, 'box.width', width, 3);
    const copyHeight = (prev: unknown, siblings?: Record<string, unknown>) =>
      siblings?.height ?? prev;
    ctx().update(copyHeight);
    expect(state.value).toBe(7);
    state.value = 3;
    ctx().drafts?.update(copyHeight);
    expect(state.value).toBe(7);
  });

  it('drafts the auto choice of a leaf that starts auto, and a reset unpins or pins it in the draft', () => {
    const { setRowAuto, input: at } = input(
      { box: { gap: AUTO } },
      { shown: { box: { gap: 6 } }, auto: new Set(['box.gap']) },
    );
    const { state, ctx } = opened(at, 'box.gap', gap, 6);
    expect(ctx().source.autoAt('box.gap')).toBe(true);
    expect(ctx().reset).toBeUndefined();
    ctx().source.setAuto?.('box.gap', false);
    expect(state.auto).toBe(false);
    expect(ctx().source.autoAt('box.gap')).toBe(false);
    ctx().reset?.();
    expect(state.auto).toBe(true);
    ctx().source.write('box.gap', AUTO);
    expect(state.auto).toBe(true);
    expect(setRowAuto).not.toHaveBeenCalled();
  });

  it('pins a drafted unpinned leaf when a reset writes a value', () => {
    const autoOff = { ...gap, auto: {} } as unknown as PrefLeaf;
    const { input: at } = input(
      { box: { gap: AUTO } },
      {
        resolved: resolvedOf({ box: { name: 'Box', children: { gap: autoOff } } }),
        shown: { box: { gap: 6 } },
        auto: new Set(['box.gap']),
      },
    );
    const { state, ctx } = opened(at, 'box.gap', autoOff, 6);
    ctx().reset?.();
    expect(state.value).toBe(4);
    expect(state.auto).toBe(false);
  });

  it('reads an encoded leaf’s draft through its encoding, keeping it stored', () => {
    const { input: at } = input({ box: { italic: 'normal' } });
    const { state, ctx } = opened(at, 'box.italic', italic, 'normal');
    expect(ctx().source.valueAt('box.italic').value).toBe(false);
    state.value = 'italic';
    expect(ctx().value).toBe('italic');
    expect(ctx().source.valueAt('box.italic').value).toBe(true);
    ctx().reset?.();
    expect(state.value).toBeUndefined();
  });

  it('says unset as the draft reads, both ways', () => {
    const { input: at } = input({ box: {} });
    const loose = { kind: 'string', name: 'Note' } as unknown as PrefLeaf;
    const { state, ctx } = opened(at, 'box.note', loose, undefined);
    expect(ctx().unset).toBe(true);
    ctx().setValue('x');
    expect(ctx().unset).toBe(false);
    expect(state.value).toBe('x');
    ctx().setValue(undefined);
    expect(ctx().unset).toBe(true);
  });
});
