/** A gradient's hue direction and easings through every edit, and its ramp on the track. */
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { colorSampler, rgbaToHex, sampleColorRamp, type GradientPaint, type Paint } from '@weasel-js/paint';
import { seedMeshPatch, type MeshGradientPaint } from '@weasel-js/renderer/mesh';
import { asPaint } from '@weasel-js/paint-kinds';
import '@weasel-js/paint-kinds/mesh';
import { renderWithIcons } from '../../testing/withIcons';
import { PaintInput } from '../PaintInput';
import { stubRect } from '../Slider/testing/stubRect';
import { GradientEditor } from './GradientEditor';

const RAMP: GradientPaint = {
  kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, units: 'local', interpolate: 'oklch', hue: 'longer',
  stops: [
    { offset: 0, color: '#ff0000' },
    { offset: 0.5, color: '#00ff00', ease: { steps: 3 } },
    { offset: 1, color: '#0000ff', ease: 'ease-in' },
  ],
};
const [FIRST, SECOND, THIRD] = RAMP.stops as [GradientPaint['stops'][number], GradientPaint['stops'][number], GradientPaint['stops'][number]];

function Live({ initial = RAMP, commits, whole }: { initial?: Paint; commits: (next: Paint | null) => void; whole?: boolean }) {
  const [value, setValue] = useState<Paint | null>(initial);
  const edits = { onInput: setValue, onChange: (next: Paint | null) => { setValue(next); commits(next); } };
  return whole ? <PaintInput value={value} {...edits} /> : <GradientEditor value={value!} {...edits} />;
}

/** The editor on `initial`, with what it last committed. */
function mount(initial?: Paint, whole = false) {
  const commits = vi.fn();
  renderWithIcons(<Live initial={initial} commits={commits} whole={whole} />);
  return () => commits.mock.calls.at(-1)?.[0] as GradientPaint;
}
const handle = (place: number) => screen.getByRole('slider', { name: `Gradient stop ${place}` });
const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
/** The color and place, 0 to 1, of each stop of the track's gradient. */
const trackStops = (): { color: string; at: number }[] => {
  const css = [...document.querySelectorAll<HTMLElement>('[style]')].map((el) => el.style.background).find((b) => b.startsWith('linear-gradient(to right'))!;
  return [...css.matchAll(/(#[0-9a-f]{6,8}|rgba?\([^)]*\)) calc\(var\([^)]*\) \+ ([\d.e-]+) \*/g)].map((m) => ({ color: m[1]!, at: Number(m[2]) }));
};

describe('GradientEditor keeps the hue direction and every easing', () => {
  it('moving a stop past its neighbor, where its easing goes with it', () => {
    const last = mount();
    const second = handle(2);
    stubRect(second.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(second, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 150, clientY: 12, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 150, clientY: 12, pointerId: 1 });
    expect(last()).toEqual({ ...RAMP, stops: [FIRST, { ...SECOND, offset: 0.75 }, THIRD] });

    const position = screen.getByLabelText('Stop 2 position');
    fireEvent.change(position, { target: { value: '0' } });
    fireEvent.blur(position);
    fireEvent.focus(handle(1));
    const first = screen.getByLabelText('Stop 1 position');
    fireEvent.change(first, { target: { value: '30' } });
    fireEvent.blur(first);
    expect(last()).toEqual({ ...RAMP, stops: [{ ...FIRST, offset: 0.3 }, { ...SECOND, offset: 0 }, THIRD] });
  });

  it('recoloring a stop', () => {
    const last = mount();
    fireEvent.focus(handle(2));
    const color = screen.getByLabelText('Stop 2');
    fireEvent.input(color, { target: { value: '#112233' } });
    fireEvent.blur(color);
    expect(last()).toMatchObject({ ...RAMP, stops: [FIRST, { offset: 0.5, ease: SECOND.ease }, THIRD] });
    expect(last().stops[1]!.color.slice(0, 7)).toBe('#112233');
  });

  it('adding a stop, in the color the ramp shows there', () => {
    const last = mount();
    fireEvent.focus(handle(3));
    fireEvent.click(screen.getByRole('button', { name: 'Add stop' }));
    expect(last()).toEqual({ ...RAMP, stops: [...RAMP.stops, { offset: 0.75, color: sampleColorRamp(RAMP, 0.75) }] });
    expect(sampleColorRamp(RAMP, 0.75)).not.toBe(sampleColorRamp({ ...RAMP, hue: 'shorter' }, 0.75));
  });

  it('removing a stop', () => {
    const last = mount();
    fireEvent.focus(handle(2));
    fireEvent.click(screen.getByRole('button', { name: 'Remove stop 2' }));
    expect(last()).toEqual({ ...RAMP, stops: [FIRST, THIRD] });
  });

  it('switching kind or space', () => {
    const last = mount();
    for (const kind of ['Radial', 'Conic', 'Linear']) {
      pick(kind);
      expect(last()).toMatchObject({ interpolate: 'oklch', hue: 'longer', stops: RAMP.stops });
    }
    for (const [name, interpolate] of [['sRGB', 'rgb'], ['Linear sRGB', 'srgb-linear'], ['HSL', 'hsl'], ['OKLab', 'oklab'], ['OKLCh', 'oklch']] as const) {
      pick(name);
      expect(last()).toMatchObject({ interpolate, hue: 'longer', stops: RAMP.stops });
    }
  });

  it('fading the whole paint, or switching away and back, in a PaintInput', () => {
    const last = mount(RAMP, true);
    const [opacity] = screen.getAllByRole('slider').filter((el) => el.getAttribute('type') === 'range').slice(-1);
    fireEvent.input(opacity!, { target: { value: '40' } });
    fireEvent.change(opacity!, { target: { value: '40' } });
    expect(last()).toEqual({ ...RAMP, opacity: 0.4 });
    pick('Radial');
    expect(last()).toMatchObject({ kind: 'radial-gradient', interpolate: 'oklch', hue: 'longer', stops: RAMP.stops });
    pick('Linear');
    expect(last()).toEqual({ ...RAMP, opacity: 0.4 });
  });
});

describe("GradientEditor's track", () => {
  const strays = (paint: GradientPaint): number => {
    const at = colorSampler(paint);
    const bytes = (color: string) => (color.startsWith('#')
      ? [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16)) : color.match(/[\d.]+/g)!.slice(0, 3).map(Number));
    return Math.max(...trackStops().map(({ color, at: t }) => {
      // A break's two colors sit at its place, so a stop there matches the ramp on either side of it.
      const near = [t, t - 1e-7, t + 1e-7].map((u) => bytes(rgbaToHex(at(u))));
      return Math.min(...near.map((want) => Math.max(...bytes(color).map((v, i) => Math.abs(v - want[i]!)))));
    }));
  };

  /** How far the track strays from the ramp between every two of its stops, at the most, in 8-bit levels. */
  const straysBetween = (paint: GradientPaint): number => {
    const at = colorSampler(paint), stops = trackStops();
    const read = (color: string) => (color.startsWith('#') ? [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16)) : color.match(/[\d.]+/g)!.slice(0, 3).map(Number));
    const off = stops.slice(1).flatMap((to, i) => {
      const from = stops[i]!, [a, b] = [read(from.color), read(to.color)];
      return to.at - from.at < 1e-5 ? [] : [0.1, 0.5, 0.9].map((f) => {
        const want = at(from.at + (to.at - from.at) * f);
        return Math.max(...a.map((v, c) => Math.abs(v + (b[c]! - v) * f - want[c]! * 255)));
      });
    });
    return Math.max(...off);
  };

  it('draws the ramp as the canvas does, its steps hard', () => {
    renderWithIcons(<GradientEditor value={RAMP} onChange={() => {}} />);
    expect(trackStops().length).toBeGreaterThan(32);
    expect(strays(RAMP)).toBeLessThanOrEqual(1);
    const third = trackStops().filter(({ at }) => Math.abs(at - 1 / 6) < 1e-5);
    expect(new Set(third.map(({ color }) => color)).size).toBe(2);
  });

  it('follows an easing across a span narrower than its even samples', () => {
    const narrow: GradientPaint = { ...RAMP, interpolate: 'rgb', stops: [{ offset: 0.5, color: '#000000' }, { offset: 0.53, color: '#ffffff', ease: 'ease-in-out' }] };
    renderWithIcons(<GradientEditor value={narrow} onChange={() => {}} />);
    expect(trackStops().filter(({ at }) => at > 0.5001 && at < 0.5299).length).toBeGreaterThanOrEqual(6);
    expect(strays(narrow)).toBeLessThanOrEqual(1);
  });

  it('draws the ramp between its samples too, where the easing overshoots', () => {
    const paint: GradientPaint = { ...RAMP, stops: [FIRST, { offset: 1, color: '#0000ff', ease: { linear: [0, [1.4, 0.3], [-0.4, 0.6], 1] } }] };
    renderWithIcons(<GradientEditor value={paint} onChange={() => {}} />);
    expect(straysBetween(paint)).toBeLessThanOrEqual(2);
  });

  it.each([[24, 'oklch', 'longer'], [40, 'oklch', 'shorter'], [40, 'oklab', 'shorter']] as const)('draws the ramp between its samples for %i stops in %s, %s', (count, interpolate, hue) => {
    const channel = (i: number) => [0, 255, 128, 255, 0, 64, 255][(i * 5 + (i >> 2)) % 7]!.toString(16).padStart(2, '0');
    const stops = Array.from({ length: count }, (_, i) => ({ offset: i / (count - 1), color: `#${channel(i)}${channel(i + 2)}${channel(3 * i + 1)}` }));
    const paint: GradientPaint = { ...RAMP, interpolate, hue, stops };
    renderWithIcons(<GradientEditor value={paint} onChange={() => {}} />);
    expect(straysBetween(paint)).toBeLessThanOrEqual(2);
  });

  it('holds the hue still between two shades of one, though it goes the longer way around', () => {
    for (const interpolate of ['hsl', 'oklch'] as const) for (const [from, to] of [['#ff0000', '#800000'], ['#0000ff', '#000080']] as const) {
      const paint: GradientPaint = { ...RAMP, interpolate, hue: 'longer', stops: [{ offset: 0, color: from }, { offset: 1, color: to }] };
      const { unmount } = renderWithIcons(<GradientEditor value={paint} onChange={() => {}} />);
      expect(straysBetween({ ...paint, hue: 'shorter' })).toBeLessThanOrEqual(2);
      unmount();
    }
  });

  it('draws stops far past its ends, and easings with the largest numbers there are', () => {
    const far = [[0, 1e4], [-1e4, 1e4], [-1e308, 1e308], [0, 1e308]].map(([from, to]) => [{ ...FIRST, offset: from! }, { ...THIRD, offset: to! }]);
    const huge = [{ bezier: [0.5, 1e308, 0.5, 1] as const }, { linear: [0, 1e308, -1e308, 1] }].map((ease) => [FIRST, { ...THIRD, ease }]);
    for (const stops of [...far, ...huge]) {
      const paint: GradientPaint = { ...RAMP, interpolate: 'oklab', stops };
      const { unmount } = renderWithIcons(<GradientEditor value={paint} onChange={() => {}} />);
      expect(trackStops().length).toBeGreaterThan(1);
      expect(trackStops().length).toBeLessThan(300);
      expect(straysBetween(paint)).toBeLessThanOrEqual(2);
      unmount();
    }
  });

  it('draws and edits a paint whose easing is held in a typed array or a Set, or has a jump there is none of', () => {
    for (const ease of [{ linear: new Float32Array([0, 0.2, 1]) }, { linear: new Set([0, 0.2, 1]) }, { linear: [0, new Set([0.2, 0.5]), 1] }, { steps: 2, jump: 2n }]) {
      const paint = { ...RAMP, stops: [FIRST, { offset: 1, color: '#0000ff', ease }] } as unknown as GradientPaint;
      const commits = vi.fn();
      const { unmount } = renderWithIcons(<Live initial={paint} commits={commits} />);
      expect(strays(paint)).toBeLessThanOrEqual(1);
      fireEvent.click(screen.getByRole('button', { name: 'Add stop' }));
      expect(commits).toHaveBeenCalledOnce();
      unmount();
    }
  });

  it('draws and edits a paint naming a space, a direction, or an easing there is none of', () => {
    const bad = { ...RAMP, interpolate: 'none such', hue: 'around', stops: [FIRST, { ...SECOND, ease: 'none such' }, { ...THIRD, ease: null }] } as unknown as GradientPaint;
    const last = mount(bad);
    expect(strays({ ...bad, interpolate: 'oklab' })).toBeLessThanOrEqual(1);
    expect(screen.getByRole('radio', { name: 'OKLab' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Add stop' }));
    expect(last().stops[3]).toEqual({ offset: 0.25, color: sampleColorRamp(bad, 0.25) });
  });
});

describe('the blend space switch', () => {
  const offered = () => within(screen.getByRole('radiogroup', { name: 'Blend space' })).getAllByRole('radio').map((r) => r.getAttribute('aria-label') ?? r.textContent);
  const ALL = ['sRGB', 'Linear sRGB', 'HSL', 'OKLab', 'OKLCh'];

  it('offers every space, for a gradient of stops and for a mesh', () => {
    const { unmount } = renderWithIcons(<GradientEditor value={RAMP} onChange={() => {}} />);
    expect(offered()).toEqual(ALL);
    unmount();
    const onChange = vi.fn();
    renderWithIcons(<GradientEditor value={asPaint(seedMeshPatch('#ff0000') as MeshGradientPaint & { kind: string })} onChange={onChange} />);
    expect(offered()).toEqual(ALL);
    pick('HSL');
    expect(onChange.mock.calls.at(-1)![0]).toMatchObject({ kind: 'mesh-gradient', interpolate: 'hsl' });
  });
});
