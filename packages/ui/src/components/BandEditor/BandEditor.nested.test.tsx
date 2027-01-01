import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import type { Band } from '@weasel-js/quantity';
import { BandEditor } from './BandEditor';

const BANDS: Band<string>[] = [{ from: 0, data: 'a' }, { from: 20, data: 'b' }, { from: 60, data: 'c' }];

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 40, width: 400, height: 40, toJSON: () => {} } as DOMRect;
  };
});
afterEach(cleanup);

type Told = (next: Band<string>[]) => void;

/** An editor of three bands whose label holds another of the same three, ahead of its own bands in the document. */
function Nested({ outer, inner }: { outer: Told; inner: Told }) {
  const [outerBands, setOuter] = useState(BANDS);
  const [innerBands, setInner] = useState(BANDS);
  const own = { min: 0, max: 100, scale: 'linear' as const };
  return (
    <BandEditor
      {...own} value={outerBands} onChange={(next) => { setOuter(next); outer(next); }} bandLabel={(b) => `outer ${b.data}`}
      label={<BandEditor {...own} value={innerBands} onChange={(next) => { setInner(next); inner(next); }} bandLabel={(b) => `inner ${b.data}`} />}
    />
  );
}

const band = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}\\b`) });
const froms = (tell: ReturnType<typeof vi.fn<Told>>) => tell.mock.calls.map(([next]) => next.map((b) => b.from));

describe('a band editor in another’s label, with as many bands', () => {
  it('hands the focus of a merged outer band to the outer band that took it in', () => {
    const [outer, inner] = [vi.fn<Told>(), vi.fn<Told>()];
    render(<Nested outer={outer} inner={inner} />);
    act(() => band('outer c').focus());
    fireEvent.keyDown(band('outer c'), { key: 'x' });
    expect(froms(outer)).toEqual([[0, 20]]);
    expect(band('outer b')).toHaveFocus();
    expect(inner).not.toHaveBeenCalled();
  });

  it('keeps focus on an outer band a split shifts along', () => {
    const [outer, inner] = [vi.fn<Told>(), vi.fn<Told>()];
    render(<Nested outer={outer} inner={inner} />);
    act(() => band('outer b').focus());
    // A click on the outer ruler at 10 splits the first band, so `b` is the third.
    const ruler = [...document.querySelectorAll('[data-band-ruler]')].at(-1)!;
    fireEvent.pointerDown(ruler, { button: 0, clientX: 40, clientY: 5 });
    fireEvent.pointerUp(ruler, { button: 0, clientX: 40, clientY: 5 });
    expect(froms(outer)).toEqual([[0, 10, 20, 60]]);
    expect(band('outer b')).toHaveFocus();
    expect(inner).not.toHaveBeenCalled();
  });

  it('leaves a key pressed in the inner editor to the inner editor', () => {
    const [outer, inner] = [vi.fn<Told>(), vi.fn<Told>()];
    render(<Nested outer={outer} inner={inner} />);
    fireEvent.click(band('outer b'));
    act(() => band('inner c').focus());
    fireEvent.keyDown(band('inner c'), { key: 'x' });
    expect(froms(inner)).toEqual([[0, 20]]);
    expect(outer).not.toHaveBeenCalled();
  });
});
