/** `dropEmpty`: a node whose edit ends with no text is removed, in the edit's undo run. */
import { act, renderHook } from '@testing-library/react';
import { createScene, type Scene } from '@weasel-js/core';
import type { StyledRun } from '@weasel-js/text';
import { afterEach, describe, expect, it } from 'vitest';
import { isBlankText } from './dropEmpty';
import { textEditJoin } from './sceneTextDrafts';
import { useSceneTextEdit, type UseSceneTextEditOptions } from './useSceneTextEdit';

interface Data { text?: string; runs?: readonly StyledRun[]; background?: string }
type Sc = Scene<Data, 'main', { x: number; y: number; width: number; height: number }>;

const POSE = { x: 0, y: 0, width: 100, height: 20 };

function setup(options: UseSceneTextEditOptions<Data>) {
  const scene: Sc = createScene({ systemLayers: [{ id: 'main' }] });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const hook = renderHook(() => useSceneTextEdit(scene, container, options));
  /** Add node `id` as a text tool does, in a batch the edit's commit joins, and open an edit on it. */
  const draw = (id: string, data: Data = { text: '' }) => {
    scene.batch('Add text', () => scene.add({ id: id as never, kind: 'mark', layer: 'main', pose: POSE, data }), textEditJoin(id));
    act(() => hook.result.current.startEdit(id));
  };
  const type = (text: string) => {
    const overlay = container.querySelector<HTMLElement>('div[contenteditable="true"]')!;
    overlay.textContent = text;
    act(() => { overlay.dispatchEvent(new Event('input', { bubbles: true })); });
  };
  const commit = () => act(() => hook.result.current.commitEdit());
  return { scene, hook, draw, type, commit, entries: scene.historyEntries().length };
}

const node = (scene: Sc, id = 't') => scene.get(id as never);

afterEach(() => { document.body.innerHTML = ''; });

describe('isBlankText', () => {
  it('is true for no text, whitespace, and runs of only whitespace', () => {
    expect(isBlankText('')).toBe(true);
    expect(isBlankText(' \n\t')).toBe(true);
    expect(isBlankText(' ', [{ text: ' ' }, { text: '' }])).toBe(true);
  });

  it('is false when the text or any run has a character', () => {
    expect(isBlankText(' a ')).toBe(false);
    expect(isBlankText('', [{ text: ' ' }, { text: 'b' }])).toBe(false);
  });
});

describe('useSceneTextEdit dropEmpty', () => {
  it('removes a node just drawn and ended empty, in the insert\'s entry', () => {
    const { scene, draw, commit, entries } = setup({ dropEmpty: true });
    draw('t');
    commit();
    expect(node(scene)).toBeUndefined();
    expect(scene.historyEntries()).toHaveLength(entries + 1);
    scene.undo();
    expect(node(scene)).toBeUndefined();
    scene.redo();
    expect(node(scene)).toBeUndefined();
  });

  it('removes a node whose text was typed and then cleared, in the same entry', () => {
    const { scene, draw, type, commit, entries } = setup({ dropEmpty: true });
    draw('t');
    type('w');
    type('');
    commit();
    expect(node(scene)).toBeUndefined();
    expect(scene.historyEntries()).toHaveLength(entries + 1);
  });

  it('removes a node left with only whitespace', () => {
    const { scene, draw, type, commit } = setup({ dropEmpty: true });
    draw('t');
    type('   ');
    commit();
    expect(node(scene)).toBeUndefined();
  });

  it('keeps a node with text', () => {
    const { scene, draw, type, commit } = setup({ dropEmpty: true });
    draw('t');
    type('hi');
    commit();
    expect(node(scene)?.data.text).toBe('hi');
  });

  it('removes an existing node an edit emptied, and one undo brings it back with its text', () => {
    const { scene, hook, type, commit } = setup({ dropEmpty: true });
    scene.add({ id: 't' as never, kind: 'mark', layer: 'main', pose: POSE, data: { text: 'old' } });
    const before = scene.historyEntries().length;
    act(() => hook.result.current.startEdit('t'));
    type('');
    commit();
    expect(node(scene)).toBeUndefined();
    expect(scene.historyEntries()).toHaveLength(before + 1);
    scene.undo();
    expect(node(scene)?.data.text).toBe('old');
  });

  it('keeps a node the predicate declines', () => {
    const { scene, draw, commit } = setup({ dropEmpty: (n) => !n.data.background });
    draw('t', { text: '', background: '#ffd' });
    commit();
    expect(node(scene)).toBeDefined();
    draw('u');
    commit();
    expect(node(scene, 'u')).toBeUndefined();
  });

  it('keeps an empty node when the option is off', () => {
    const { scene, draw, commit } = setup({});
    draw('t');
    commit();
    expect(node(scene)).toBeDefined();
  });

  it('runs before onEnd, so onEnd sees the node gone', () => {
    let seen: unknown = 'unset';
    const { scene, draw, commit } = setup({ dropEmpty: true, onEnd: (id) => { seen = scene.get(id as never); } });
    draw('t');
    commit();
    expect(seen).toBeUndefined();
  });
});
