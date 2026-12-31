import { act, renderHook } from '@testing-library/react';
import { asNodeId, type InsertedNode } from '@weasel-js/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMarkStore } from '../records/store';
import type { AnnotationData } from '../types';
import { typedMark, useMarkTextEdit, withoutGlyphs } from './markTextEdit';
import { useMarkTools } from './markTools';

const TARGET = { id: 't', content: { width: 200, height: 100 } };

function setup(
  title?: string,
  view: { x: number; y: number; scale: { x: number; y: number } } | null = null,
) {
  const store = createMarkStore({ targets: () => [TARGET] });
  const id = store.add({
    target: 't',
    kind: 'text',
    frac: { x: 0.1, y: 0.2, width: 0.5, height: 0.2 },
    ...(title === undefined ? {} : { title }),
  });
  const node = id.slice(id.lastIndexOf('/') + 1);
  const scene = store.openScene('t');
  const host = document.createElement('div');
  document.body.append(host);
  const hook = renderHook(() =>
    useMarkTextEdit(scene, host, { view: () => view, colorOf: () => '#00ff00' }),
  );
  return { store, id, node, scene, host, hook };
}

const overlayOf = (host: HTMLElement) =>
  host.querySelector<HTMLElement>('div[contenteditable="true"]');

function type(host: HTMLElement, text: string): void {
  const overlay = overlayOf(host);
  if (!overlay?.lastChild) throw new Error('no overlay open');
  overlay.lastChild.textContent += text;
  act(() => {
    overlay.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

beforeEach(() => {
  document.body.replaceChildren();
});

describe("a text mark's editor", () => {
  it('opens a text mark on its title and writes what is typed back to the title alone', () => {
    const { store, id, node, host, hook } = setup('Check');
    expect(hook.result.current.isTextNode(node)).toBe(true);
    act(() => hook.result.current.startEdit(node, { caret: 'end' }));
    expect(overlayOf(host)?.textContent).toBe('Check');
    type(host, ' this');
    act(() => hook.result.current.commitEdit());
    const mark = store.get(id);
    expect(mark?.title).toBe('Check this');
    expect(mark).not.toHaveProperty('text');
    expect(mark).not.toHaveProperty('runs');
  });

  it('places the overlay through the pane camera, at the size the mark is drawn', () => {
    const { node, host, hook } = setup('Check', { x: 10, y: 0, scale: { x: 2, y: 2 } });
    act(() => hook.result.current.startEdit(node));
    const el = overlayOf(host);
    // The mark's box is at world (20, 20): (20 - 10) * 2 = 20, (20 - 0) * 2 = 40.
    expect(el?.style.left).toBe('20px');
    expect(el?.style.top).toBe('40px');
    expect(el?.style.fontSize).toBe('14px');
  });

  it('takes one undo to take back an edit', () => {
    const { store, id, node, scene, host, hook } = setup('Check');
    act(() => hook.result.current.startEdit(node, { caret: 'end' }));
    type(host, '!');
    act(() => hook.result.current.commitEdit());
    scene.undo();
    expect(store.get(id)?.title).toBe('Check');
  });

  it('opens no other kind of mark, and no locked text mark', () => {
    const { store, node, scene, hook } = setup('Check');
    const rect = store.add({
      target: 't',
      kind: 'rect',
      frac: { x: 0, y: 0, width: 0.1, height: 0.1 },
    });
    expect(hook.result.current.isTextNode(rect.slice(rect.lastIndexOf('/') + 1))).toBe(false);
    scene.setLocked(asNodeId(node), true);
    expect(hook.result.current.isTextNode(node)).toBe(false);
  });
});

describe('a new text mark', () => {
  const data = (title?: string): AnnotationData => ({
    target: 't',
    kind: 'text',
    ...(title ? { title } : {}),
  });

  it('opens an empty one for typing, joining its first edit to its insert', () => {
    const made = typedMark(data()) as Required<InsertedNode>;
    expect(made.batch('n1')).toEqual({ coalesceKey: 'textEdit:n1' });
    const startEdit = vi.fn();
    made.inserted('n1', { get: (() => ({ startEdit })) as never });
    expect(startEdit).toHaveBeenCalledWith('n1', { caret: 0 });
  });

  it('opens nothing for one arriving with words, or for another kind', () => {
    expect(typedMark(data('pasted'))).toEqual({ data: data('pasted') });
    const rect: AnnotationData = { target: 't', kind: 'rect' };
    expect(typedMark(rect)).toEqual({ data: rect });
  });

  it('leaves a text mark its box, less its glyphs, while it is edited', () => {
    const glyphs = { kind: 'text' } as never;
    const box = { kind: 'path' } as never;
    expect(withoutGlyphs([glyphs, box])).toEqual([box]);
  });
});

describe('a pasted string', () => {
  const insert = (tool: string | null, extras: Record<string, unknown>) => {
    const { result } = renderHook(() =>
      useMarkTools({ ...TARGET, ref: { current: null } }, tool, {}),
    );
    const factory = result.current.insertNodeFactories.text as unknown as (
      b: unknown,
      e: unknown,
    ) => InsertedNode | null;
    return factory({ x: 0, y: 0, width: 10, height: 10 }, extras);
  };

  it('makes a text mark carrying its words, whichever tool is held', () => {
    for (const tool of ['text', 'rect', 'select', null]) {
      const made = insert(tool, { kind: 'text', text: 'Check this edge' });
      expect(made?.data).toMatchObject({ kind: 'text', title: 'Check this edge' });
      expect(made?.inserted).toBeUndefined();
    }
  });

  it("makes the text tool's own empty label untitled, open for typing", () => {
    const made = insert('text', { kind: 'text' });
    expect(made?.data).toMatchObject({ kind: 'text' });
    expect(made?.data).not.toHaveProperty('title');
    expect(made?.inserted).toBeTypeOf('function');
  });
});
