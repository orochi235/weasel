import { describe, it, expect } from 'vitest';
import { actionItems, actionItemTitle } from './actionItems';
import type { Action } from './action';

const run = () => {};

describe('actionItems', () => {
  it('is the action itself when it declares no variants', () => {
    const a: Action = { id: 'undo', label: 'Undo', invoker: { timing: 'immediate', run } };
    expect(actionItems(a).map((i) => [i.key, i.label, i.params])).toEqual([['undo', 'Undo', undefined]]);
  });

  it('is one entry per variant, keyed id:variant, carrying its params', () => {
    const a: Action = {
      id: 'flip',
      label: 'Flip',
      invoker: { timing: 'immediate', run },
      variants: [
        { key: 'x', label: 'Flip Horizontal', params: { axis: 'x' } },
        { key: 'y', label: 'Flip Vertical', params: { axis: 'y' } },
      ],
    };
    expect(actionItems(a).map((i) => [i.key, i.label, i.params])).toEqual([
      ['flip:x', 'Flip Horizontal', { axis: 'x' }],
      ['flip:y', 'Flip Vertical', { axis: 'y' }],
    ]);
  });

  it('keys apart every id and variant key, whichever of them hold a colon or an escape', () => {
    const one = (id: string, key: string): Action => ({ id, label: id, invoker: { timing: 'immediate', run }, variants: [{ key, label: key, params: {} }] });
    const keys = [one('a:b', 'c'), one('a', 'b:c'), one('a', 'b~1c'), one('a', 'b~c')].map((a) => actionItems(a)[0]!.key);
    expect(keys).toEqual(['a:b:c', 'a:b~1c', 'a:b~01c', 'a:b~0c']);
  });

  it('is nothing for an action a trigger cannot start', () => {
    const drag = {
      id: 'slice',
      label: 'Slice',
      invoker: { timing: 'ongoing', start: () => ({}) },
    } as unknown as Action;
    expect(actionItems(drag)).toEqual([]);
    expect(actionItems({ id: 'bare', label: 'Bare' })).toEqual([]);
  });

  it('is the action for an ongoing one carrying settings, whose form opens it', () => {
    const width = {
      id: 'width',
      label: 'Width',
      invoker: { timing: 'ongoing', start: () => ({}) },
      settings: { schema: { name: 'Width', children: {} }, read: () => ({ values: {} }) },
    } as unknown as Action;
    expect(actionItems(width).map((i) => i.key)).toEqual(['width']);
  });
});

describe('actionItemTitle', () => {
  const titles = (label: string, variants?: string[]) =>
    actionItems({
      id: 'a',
      label,
      invoker: { timing: 'immediate', run },
      variants: variants?.map((v) => ({ key: v, label: v, params: {} })),
    }).map(actionItemTitle);

  it('is the action label when there is no variant', () => {
    expect(titles('Undo')).toEqual(['Undo']);
  });

  it('names the action before a variant', () => {
    expect(titles('New', ['A4', 'Legal'])).toEqual(['New: A4', 'New: Legal']);
  });

  it('tells words apart by their combining marks', () => {
    expect(titles('का', ['की'])).toEqual(['का: की']);
  });

  it('reads a label in either Unicode normal form as the same words', () => {
    expect(titles('Café', ['Cafe\u0301 décaféiné'])).toEqual(['Cafe\u0301 décaféiné']);
  });

  it('leaves a variant that already opens with the action label, in any case', () => {
    expect(titles('Zoom', ['Zoom In', 'zoom out', 'Reset'])).toEqual(['Zoom In', 'zoom out', 'Zoom: Reset']);
    expect(titles('Zoom', ['Reset Zoom', 'Zoom'])).toEqual(['Reset Zoom', 'Zoom']);
    expect(titles('Flip', ['Flip Horizontal'])).toEqual(['Flip Horizontal']);
    expect(titles('Bring Forward', ['Bring Forward'])).toEqual(['Bring Forward']);
  });

  it('prefixes a variant that only shares the action label\'s letters', () => {
    expect(titles('Zoom', ['Zoomed out'])).toEqual(['Zoom: Zoomed out']);
    expect(titles('Zoom', ['Unzoom'])).toEqual(['Zoom: Unzoom']);
  });
});

describe('actionItems: description, grade and shortcut', () => {
  it('carries the action\'s on a plain entry, and leaves them out when unset', () => {
    const a: Action = {
      id: 'del', label: 'Delete', description: 'Remove the selection', grade: 'danger', shortcut: '⌫',
      invoker: { timing: 'immediate', run },
    };
    expect(actionItems(a)[0]).toMatchObject({ description: 'Remove the selection', grade: 'danger', shortcut: '⌫' });
    const bare = actionItems({ id: 'undo', label: 'Undo', invoker: { timing: 'immediate', run } })[0]!;
    expect('description' in bare || 'grade' in bare || 'shortcut' in bare).toBe(false);
  });

  it('gives each variant its own, falling back to the action\'s', () => {
    const a: Action = {
      id: 'clear', label: 'Clear', description: 'Clear', shortcut: '⌘K',
      invoker: { timing: 'immediate', run },
      variants: [
        { key: 'one', label: 'Clear One', params: { all: false } },
        { key: 'all', label: 'Clear All', description: 'Clear every one', grade: 'danger', shortcut: '⇧⌘K', params: { all: true } },
      ],
    };
    const [one, all] = actionItems(a);
    expect(one).toMatchObject({ description: 'Clear', shortcut: '⌘K' });
    expect(one!.grade).toBeUndefined();
    expect(all).toMatchObject({ description: 'Clear every one', grade: 'danger', shortcut: '⇧⌘K' });
  });
});

it.each([
  ['C++', 'C source', 'C++: C source'],
  ['C', 'C# source', 'C: C# source'],
  ['…', 'New', '…: New'],
  ['New…', 'New A4', 'New A4'],
  ['STRASSE', 'Straße verbreitern', 'Straße verbreitern'],
  ['ΟΣ', 'οσ test', 'οσ test'],
  ['ズーム', 'ズームイン', 'ズームイン'],
  ['缩放', '放大缩放', '放大缩放'],
  ['ズーム', 'リセット', 'ズーム: リセット'],
])('titles %s with the variant %s', (label, variant, title) => {
  const action: Action = { id: 'zoom', label };
  expect(actionItemTitle({ key: 'zoom:in', action, label: variant, tags: [] })).toBe(title);
});
