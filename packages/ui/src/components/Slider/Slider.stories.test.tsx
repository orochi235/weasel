import { Profiler, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

// The Playground writes its thumb count back through `useArgs`; a host component stands in for forge.
let updateArgs: (patch: { thumbCount: number }) => void = () => {};
vi.mock('@weasel-js/forge/preview-api', () => ({ useArgs: () => [{}, (patch: { thumbCount: number }) => updateArgs(patch)] }));

const { default: meta, ActiveRangeHatch, EndlessEnd, Pair, Playground, RegionsOnALogScale, Single } = await import('./Slider.stories');

/** The Playground with its thumb count held as forge would hold the arg, and other args as its controls set them. */
function PlaygroundHost(controls: Record<string, unknown> = {}) {
  const [thumbCount, setThumbCount] = useState(3);
  updateArgs = (patch) => setThumbCount(patch.thumbCount);
  const args = { ...meta.args, ...Playground.args, ...controls, thumbCount } as never;
  return Playground.render!(args, {} as never);
}

const values = () => screen.getAllByRole('slider').map((el) => Number(el.getAttribute('aria-valuenow')));

/** `story` drawn with its own args and `controls` over them. */
const drawn = (story: typeof Single, controls: Record<string, unknown> = {}) => <>{story.render!({ ...meta.args, ...story.args, ...controls } as never, {} as never)}</>;

describe('Slider stories, their controls edited', () => {
  it('keeps a thumb inside a range shrunk under it', () => {
    const { rerender } = render(drawn(Single));
    rerender(drawn(Single, { max: 0.2 }));
    expect(values()).toEqual([0.2]);
  });

  it.each([['Pair', Pair], ['ActiveRangeHatch', ActiveRangeHatch]] as const)('puts the thumbs of %s that crossed while free in value order when switched to ordered', (_, story) => {
    const { rerender } = render(drawn(story, { constraint: 'free' }));
    fireEvent.keyDown(screen.getAllByRole('slider')[0]!, { key: 'End' });
    expect(values()).toEqual([1, 0.75]);
    rerender(drawn(story, { constraint: 'ordered' }));
    expect(values()).toEqual([0.75, 1]);
  });

  it('leaves a thumb at the endless end at infinity', () => {
    const { rerender } = render(drawn(EndlessEnd));
    rerender(drawn(EndlessEnd, { max: 1000 }));
    expect(screen.getByText('never')).toBeTruthy();
  });
});

describe('Slider Playground story', () => {
  it('never commits a thumb count the slider has not caught up with', () => {
    let count = 3;
    const seen: [number, number][] = [];
    function Host() {
      const [thumbCount, setThumbCount] = useState(3);
      updateArgs = (patch) => setThumbCount(patch.thumbCount);
      count = thumbCount;
      const args = { ...meta.args, ...Playground.args, thumbCount } as never;
      return <>{Playground.render!(args, {} as never)}</>;
    }
    render(
      <Profiler id="playground" onRender={() => { seen.push([count, screen.queryAllByRole('slider').length]); }}>
        <Host />
      </Profiler>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Add/ }));
    fireEvent.click(screen.getByRole('button', { name: /Remove/ }));
    fireEvent.click(screen.getByRole('button', { name: /Remove/ }));
    expect(screen.getAllByRole('slider')).toHaveLength(2);
    expect(seen.filter(([want, got]) => want !== got)).toEqual([]);
  });

  it('adds each thumb at its own place, keeping the values in order', () => {
    render(<PlaygroundHost />);
    fireEvent.click(screen.getByRole('button', { name: /Add/ }));
    fireEvent.click(screen.getByRole('button', { name: /Add/ }));
    const values = screen.getAllByRole('slider').map((el) => Number(el.getAttribute('aria-valuenow')));
    expect(values).toHaveLength(5);
    expect(new Set(values).size).toBe(5);
    expect(values).toEqual([...values].sort((a, b) => a - b));
  });
});

describe('Slider Playground story, its range edited', () => {
  it('keeps its thumbs, and any it adds, inside a range shrunk under them', () => {
    const { rerender } = render(<PlaygroundHost />);
    rerender(<PlaygroundHost max={0.2} />);
    expect(values().every((v) => v >= 0 && v <= 0.2)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Add/ }));
    expect(values()).toHaveLength(4);
    expect(values().every((v) => v >= 0 && v <= 0.2)).toBe(true);
  });
});

describe('Slider Playground story, its constraint switched', () => {
  it('puts thumbs that crossed while free in value order when switched to ordered', () => {
    const { rerender } = render(<PlaygroundHost constraint="free" />);
    fireEvent.keyDown(screen.getAllByRole('slider')[0]!, { key: 'End' });
    rerender(<PlaygroundHost constraint="ordered" />);
    expect(screen.getAllByRole('slider').map((el) => Number(el.getAttribute('aria-valuenow')))).toEqual([0.5, 1, 1]);
  });
});

describe('Slider RegionsOnALogScale story', () => {
  it.each([
    [{ min: 1, max: 1000 }, ['1–10', '10–100', '100–1000']],
    [{ min: 0.01, max: 0.1 }, ['0.01–0.0215', '0.0215–0.0464', '0.0464–0.1']],
  ])('labels each region with its own edges on %o', (domain, labels) => {
    render(drawn(RegionsOnALogScale, domain));
    expect(screen.getAllByText(/^[\d.]+–[\d.]+$/).map((el) => el.textContent)).toEqual(labels);
  });

  it('keeps a domain its log scale can take when Min is set to 0', () => {
    const args = { ...meta.args, ...RegionsOnALogScale.args, min: 0 } as never;
    expect(() => render(<>{RegionsOnALogScale.render!(args, {} as never)}</>)).not.toThrow();
    expect(screen.getAllByRole('slider')).toHaveLength(2);
  });

  it('keeps both thumbs inside an edited domain, with a middle region between them', () => {
    const args = (min: number) => ({ ...meta.args, ...RegionsOnALogScale.args, min }) as never;
    const { rerender } = render(<>{RegionsOnALogScale.render!(args(1), {} as never)}</>);
    const values = () => screen.getAllByRole('slider').map((el) => Number(el.getAttribute('aria-valuenow')));
    expect(values()).toEqual([10, 100]);
    rerender(<>{RegionsOnALogScale.render!(args(200), {} as never)}</>);
    const [a, b] = values();
    expect(a).toBeGreaterThan(200);
    expect(b).toBeGreaterThan(a!);
    expect(b).toBeLessThan(1000);
  });
});
