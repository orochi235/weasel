import { Profiler, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { stubRect } from './testing/stubRect';

// The Playground writes its thumb count back through `useArgs`; a host component stands in for forge.
let updateArgs: (patch: { thumbCount: number }) => void = () => {};
vi.mock('@weasel-js/forge/preview-api', () => ({ useArgs: () => [{}, (patch: { thumbCount: number }) => updateArgs(patch)] }));

const stories = await import('./Slider.stories');
const { default: meta, ActiveRangeHatch, EndlessEnd, EvenMagneticStops, EvenStrictStops, Pair, Playground, RegionsOnALogScale, Single, StrictStopsLinearSpacing, ThumbFit } = stories;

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
  it('keeps the comparison thumbs at both ends of a changed domain', () => {
    const { rerender } = render(drawn(ThumbFit));
    rerender(drawn(ThumbFit, { max: 2 }));
    expect(values()).toEqual([0, 1, 2, 0, 1, 2]);
  });

  it('keeps both ends reachable when Min crosses Max', () => {
    render(drawn(Single, { min: 2, max: 1 }));
    const thumb = screen.getByRole('slider');
    fireEvent.keyDown(thumb, { key: 'End' });
    const end = values()[0]!;
    fireEvent.keyDown(thumb, { key: 'Home' });
    expect(values()[0]).toBeLessThan(end);
  });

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

  it('puts the thumb on the stop nearest along the track when switched to strict', () => {
    const { rerender } = render(drawn(EvenMagneticStops));
    expect(values()).toEqual([1.3]);
    rerender(drawn(EvenMagneticStops, { snap: 'strict' }));
    expect(values()).toEqual([1]);
  });

  it('chooses the nearest strict stop by log-track distance', () => {
    const stops = [1, 25, 100, 1000].map((value) => ({ value }));
    const { rerender } = render(drawn(RegionsOnALogScale, { stops }));
    expect(values()).toEqual([10, 100]);
    rerender(drawn(RegionsOnALogScale, { stops, snap: 'strict' }));
    expect(values()).toEqual([25, 100]);
  });

  it('adds a thumb to a gap inside the effective stop span', () => {
    const stops = [0.4, 0.5, 0.6].map((value) => ({ value }));
    render(<PlaygroundHost stops={stops} spacing="even" />);
    fireEvent.click(screen.getByRole('button', { name: '+ Add' }));
    const next = values();
    expect(new Set(next).size).toBe(4);
    expect(Math.min(...next)).toBe(0.4);
    expect(Math.max(...next)).toBe(0.6);
  });

  it('keeps the thumb inside the even span when Min cuts off the stops below it', () => {
    const { rerender } = render(drawn(EvenMagneticStops));
    rerender(drawn(EvenMagneticStops, { min: 1.2 }));
    expect(values()).toEqual([2]);
  });

  it.each([
    ['EvenStrictStops', EvenStrictStops, { min: 1.5 }, 2],
    ['StrictStopsLinearSpacing', StrictStopsLinearSpacing, { max: 0.75 }, 0.5],
  ] as const)('moves the thumb of %s to a stop left inside bounds that cut off its own', (_, story, bounds, want) => {
    const { rerender } = render(drawn(story));
    expect(values()).toEqual([1]);
    rerender(drawn(story, bounds));
    expect(values()).toEqual([want]);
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

describe('Slider Playground story, endless', () => {
  it('adds a thumb in a finite gap, not on a thumb at the endless end', () => {
    render(<PlaygroundHost endless="max" />);
    fireEvent.keyDown(screen.getAllByRole('slider')[2]!, { key: 'End' });
    fireEvent.click(screen.getByRole('button', { name: /Add/ }));
    // 0 to 0.5 and 0.5 to 1 tie, and the first wins.
    const [a, b, c, d] = values();
    expect([a, b, c]).toEqual([0, 0.25, 0.5]);
    expect(d).toBeGreaterThan(1);
  });
});

describe('Slider Playground story, its constraint switched', () => {
  it('puts thumbs that crossed while free in value order when switched to ordered', () => {
    const { rerender } = render(<PlaygroundHost constraint="free" />);
    fireEvent.keyDown(screen.getAllByRole('slider')[0]!, { key: 'End' });
    rerender(<PlaygroundHost constraint="ordered" />);
    // The middle thumb is at 1 too, and announces the most it may reach below the last.
    expect(screen.getAllByRole('slider').map((el) => Number(el.getAttribute('aria-valuenow')))).toEqual([0.5, 0.99, 1]);
  });
});

describe('Slider Playground story, a thumb held or focused while its list changes', () => {
  /** Presses the thumb at `index` on a 100 px rail, and answers a move of the pointer to a fraction of it. */
  const press = (index: number) => {
    const thumb = screen.getAllByRole('slider')[index]!;
    stubRect(thumb.parentElement!, { left: 0, width: 100, right: 100 });
    fireEvent.pointerDown(thumb, { clientX: values()[index]! * 100, clientY: 12, pointerId: 1, button: 0 });
    return (to: number) => fireEvent.pointerMove(document, { clientX: to * 100, clientY: 12, pointerId: 1 });
  };

  it('keeps moving the held thumb after one is added before it', () => {
    render(<PlaygroundHost />);
    const moveTo = press(2);
    moveTo(0.9);
    fireEvent.click(screen.getByRole('button', { name: /Add/ }));
    moveTo(0.8);
    expect(values()).toEqual([0, 0.25, 0.5, 0.8]);
  });

  it('keeps moving the held thumb after a switch to ordered moves it in the list', () => {
    const { rerender } = render(<PlaygroundHost constraint="free" />);
    fireEvent.keyDown(screen.getAllByRole('slider')[0]!, { key: 'End' });
    const moveTo = press(0);
    moveTo(0.7);
    rerender(<PlaygroundHost constraint="ordered" />);
    expect(values()).toEqual([0.5, 0.7, 1]);
    moveTo(0.8);
    expect(values()).toEqual([0.5, 0.8, 1]);
  });

  it('keeps focus on the same thumb when one is added before it', () => {
    render(<PlaygroundHost />);
    screen.getAllByRole('slider')[1]!.focus();
    fireEvent.click(screen.getByRole('button', { name: /Add/ }));
    expect(values()).toEqual([0, 0.25, 0.5, 1]);
    expect(document.activeElement).toBe(screen.getAllByRole('slider')[2]);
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

  it('labels the region running to an endless end as running to infinity', () => {
    render(drawn(RegionsOnALogScale, { endless: 'max' }));
    expect(screen.getByText('100–∞')).toBeTruthy();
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

describe('Slider stories, the controls each shows', () => {
  const hidden = (story: { argTypes?: unknown }, name: string) =>
    (story.argTypes as Record<string, { table?: { disable?: boolean } }> | undefined)?.[name]?.table?.disable === true;

  it('shows range controls that can represent each story’s default', () => {
    type Control = { control?: { type?: string; min?: number; max?: number }; table?: { disable?: boolean } };
    for (const [name, story] of Object.entries(stories)) {
      if (name === 'default') continue;
      const args = new Map(Object.entries({ ...meta.args, ...story.args }));
      const controls = { ...meta.argTypes, ...story.argTypes } as Record<string, Control>;
      for (const [key, { control, table }] of Object.entries(controls)) {
        if (table?.disable || control?.type !== 'range') continue;
        const value = args.get(key);
        expect(typeof value, `${name}.${key}`).toBe('number');
        expect(value, `${name}.${key}`).toBeGreaterThanOrEqual(control.min!);
        expect(value, `${name}.${key}`).toBeLessThanOrEqual(control.max!);
      }
    }
  });

  it('gives the Thumb count control and its arg to the Playground alone', () => {
    expect(meta.args).not.toHaveProperty('thumbCount');
    expect(meta.argTypes).not.toHaveProperty('thumbCount');
    expect(Playground.args).toHaveProperty('thumbCount', 3);
    expect(Playground.argTypes).toHaveProperty('thumbCount');
  });

  it('hides Thumb fit in ThumbFit, which shows both settings', () => {
    expect(hidden(stories.ThumbFit, 'thumbFit')).toBe(true);
  });

  it.each(['HueGradientTrack', 'ActiveRangeHatch', 'NotchedThumbs'] as const)('hides Thumb shape in %s, whose thumbs each name a shape', (name) => {
    expect(hidden(stories[name], 'thumbShape')).toBe(true);
  });
});
