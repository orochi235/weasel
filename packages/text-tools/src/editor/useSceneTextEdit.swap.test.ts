/** A host that swaps its scene under an open edit: the edit belongs to the scene it opened on, so it closes unwritten. */
import { describe, expect, it, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { useSceneTextEdit } from './useSceneTextEdit';
import { withTextPainter } from '../testing/textPainter';

withTextPainter();

const T = asNodeId('t');

const sceneWith = (text: string) => createScene<{ text: string }, 'main', RectPose>({
  systemLayers: [{ id: 'main' }],
  initial: [{ id: T, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 200, height: 40 }, data: { text } }],
});

beforeEach(() => { document.body.innerHTML = ''; });

describe('useSceneTextEdit — scene swap', () => {
  it('closes an open edit unwritten when the scene is replaced', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const first = sceneWith('old');
    const second = sceneWith('new');
    const hook = renderHook(({ scene }) => useSceneTextEdit(scene, container), { initialProps: { scene: first } });
    act(() => hook.result.current.startEdit('t'));
    const overlay = container.querySelector<HTMLElement>('div[contenteditable="true"]')!;
    overlay.lastChild!.textContent += '!';
    act(() => { overlay.dispatchEvent(new Event('input', { bubbles: true })); });
    hook.rerender({ scene: second });
    expect(hook.result.current.editingId).toBeNull();
    act(() => hook.result.current.commitEdit());
    expect(second.get(T)!.data.text).toBe('new');
    expect(second.overrides.ids()).toEqual([]);
    expect(first.overrides.ids()).toEqual([]);
  });

  it('drops an empty node from the scene it was edited in, not its namesake in the replacement', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const first = sceneWith('');
    const second = sceneWith('');
    const hook = renderHook(({ scene }) => useSceneTextEdit(scene, container, { dropEmpty: true }), { initialProps: { scene: first } });
    act(() => hook.result.current.startEdit('t'));
    const entries = second.historyEntries().length;
    hook.rerender({ scene: second });
    expect(hook.result.current.editingId).toBeNull();
    expect(second.get(T)).toBeDefined();
    expect(second.historyEntries()).toHaveLength(entries);
    expect(first.get(T)).toBeUndefined();
    act(() => hook.result.current.startEdit('t'));
    act(() => hook.result.current.commitEdit());
    expect(second.get(T)).toBeUndefined();
  });
});
