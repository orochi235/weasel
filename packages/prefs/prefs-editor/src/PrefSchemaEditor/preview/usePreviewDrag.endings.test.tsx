/** Every way a press on what the live preview draws ends, and what each tells the editor. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import type { PrefGroup } from '@weasel-js/prefs';
import type { SchemaTarget } from '@weasel-js/prefs/edit';
import type { DropOutside } from '../structure/StructurePane';
import { usePreviewDrag } from './usePreviewDrag';

afterEach(cleanup);

const leaf = (name: string) => ({ kind: 'boolean' as const, name, description: '', default: true });
const SCHEMA: PrefGroup = { name: 'Prefs', children: { view: { name: 'View', children: { grid: leaf('Grid'), dots: leaf('Dots') } } } };
const TARGET: SchemaTarget = { parentPath: 'view', index: 2 } as unknown as SchemaTarget;

function setup({ selected = [] as readonly string[] } = {}) {
  const heard: unknown[][] = [];
  const place: DropOutside = { over: () => { heard.push(['over']); return true; }, target: () => TARGET, end: () => { heard.push(['end']); } };
  const tell = (what: string) => (...args: unknown[]) => { heard.push([what, ...args]); };
  function Stage({ shown = true }: { shown?: boolean }) {
    const stage = useRef<HTMLDivElement | null>(null);
    const drag = usePreviewDrag({
      stage, schema: () => SCHEMA, place, selected: () => selected, onPick: tell('pick'), onMove: tell('move'), onCopy: tell('copy'), onAlias: tell('alias'),
    });
    return (
      <div ref={stage} data-testid="stage" data-ghost={drag.ghost ? '' : undefined} onPointerDown={drag.onPointerDown}>
        {shown && <div data-pref-path="view.grid">Grid</div>}
        <div data-pref-path="view.dots">Dots</div>
        <button type="button" data-pref-rail="view" onClick={tell('rail')}>View</button>
      </div>
    );
  }
  const view = render(<Stage />);
  return { heard, stage: screen.getByTestId('stage'), unmount: view.unmount, show: (shown: boolean) => { view.rerender(<Stage shown={shown} />); } };
}

const at = (x: number, buttons = 1) => ({ pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientX: x, clientY: 5 });
const move = (x: number) => fireEvent.pointerMove(document, at(x));
const release = (x: number) => fireEvent.pointerUp(document, at(x, 0));
const grid = () => screen.getByText('Grid');

describe('a press on what the preview draws', () => {
  it('let go after a drag moves the node once, and its click reaches nothing', () => {
    const { heard, stage } = setup();
    fireEvent.pointerDown(grid(), at(5));
    move(60);
    expect(stage.dataset.ghost).toBe('');
    release(60);
    const click = vi.fn();
    grid().addEventListener('click', click);
    fireEvent.click(grid());
    expect(click).not.toHaveBeenCalled();
    expect(heard.filter(([what]) => what !== 'over')).toEqual([['end'], ['move', ['view/grid'], TARGET]]);
    expect(stage.dataset.ghost).toBeUndefined();
  });

  it('let go in place picks one of several selected nodes, and presses a rail entry once', () => {
    const { heard } = setup({ selected: ['view/grid', 'view/dots'] });
    fireEvent.pointerDown(grid(), at(5));
    release(7);
    expect(heard).toEqual([['end'], ['pick', 'view/grid']]);
    heard.length = 0;
    fireEvent.pointerDown(screen.getByText('View'), at(5));
    release(5);
    expect(heard.map(([what]) => what)).toEqual(['end', 'rail']);
  });

  it.each<[string, () => void]>([
    ['Escape', () => { fireEvent.keyDown(document.body, { key: 'Escape' }); }],
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
    ['a new press of the same pointer', () => { fireEvent.pointerDown(document.body, at(0)); }],
  ])('dragged and then interrupted by %s drops nothing, then or later', (_, interrupt) => {
    const { heard, stage } = setup({ selected: ['view/grid', 'view/dots'] });
    fireEvent.pointerDown(grid(), at(5));
    move(60);
    heard.length = 0;
    interrupt();
    expect(heard).toEqual([['end']]);
    expect(stage.dataset.ghost).toBeUndefined();
    move(80);
    release(80);
    expect(heard).toEqual([['end']]);
  });

  it('neither drags nor picks for a release the page never saw short of the threshold, wherever the pointer comes back', () => {
    const { heard } = setup({ selected: ['view/grid', 'view/dots'] });
    fireEvent.pointerDown(grid(), at(5));
    fireEvent.pointerMove(document, at(60, 0));
    expect(heard).toEqual([['end']]);
  });

  it('drops where the pointer comes back for a release the page never saw during a drag', () => {
    const { heard } = setup();
    fireEvent.pointerDown(grid(), at(5));
    move(60);
    fireEvent.pointerMove(document, at(90, 0));
    expect(heard.at(-1)).toEqual(['move', ['view/grid'], TARGET]);
  });

  it('ends with the preview, dropping nothing', () => {
    const { heard, unmount } = setup();
    fireEvent.pointerDown(grid(), at(5));
    move(60);
    heard.length = 0;
    unmount();
    release(60);
    expect(heard).toEqual([['end']]);
  });

  it('belongs to the finger that began it', () => {
    const { heard } = setup();
    fireEvent.pointerDown(grid(), at(5));
    move(60);
    fireEvent.pointerDown(screen.getByText('Dots'), { ...at(5), pointerId: 2 });
    fireEvent.pointerMove(document, { ...at(90), pointerId: 2 });
    fireEvent.pointerUp(document, { ...at(90, 0), pointerId: 2 });
    expect(heard.filter(([what]) => what !== 'over')).toEqual([]);
    release(60);
    expect(heard.at(-1)).toEqual(['move', ['view/grid'], TARGET]);
  });

  it('outlives the element it began on', () => {
    const { heard, show } = setup();
    fireEvent.pointerDown(grid(), at(5));
    move(60);
    show(false);
    move(70);
    release(70);
    expect(heard.at(-1)).toEqual(['move', ['view/grid'], TARGET]);
  });

  it('goes by the keys held at the release', () => {
    const { heard } = setup();
    fireEvent.pointerDown(grid(), at(5));
    move(60);
    fireEvent.pointerUp(document, { ...at(60, 0), altKey: true });
    expect(heard.at(-1)).toEqual(['copy', ['view/grid'], TARGET]);
  });

  // PROXY: jsdom's capture has no consequence. In a browser it takes the click of what was pressed, which the hook sends itself.
  it('captures the pointer from the press, and lets it go however it ends', () => {
    const { stage } = setup();
    const capture = stage.setPointerCapture = vi.fn();
    const letGo = stage.releasePointerCapture = vi.fn();
    fireEvent.pointerDown(grid(), at(5));
    expect(capture).toHaveBeenCalledWith(1);
    fireEvent.blur(window);
    expect(letGo).toHaveBeenCalledWith(1);
  });
});
