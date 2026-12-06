import { beforeAll, describe, expect, it } from 'vitest';
import type { Track } from '@weasel-js/animator';
import { renderWithIcons } from '../../testing/withIcons';
import { Timeline } from './Timeline';

// Tall enough for the plot to space value ticks along it.
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 500, bottom: 200, width: 500, height: 200, toJSON: () => {} } as DOMRect;
  };
});

const tracks = [
  { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 400, value: 5 }, { t: 800, value: 10 }], onTick: () => {} },
] as unknown as Track[];
const graph = <Timeline tracks={tracks} duration={1000} playhead={0} mode="graph" onChange={() => {}} onSeek={() => {}} />;
const placements = () => [...document.querySelectorAll('[data-plot-element="tick-label"][data-axis="y"]')]
  .map((l) => l.getAttribute('data-placement'));

describe('Timeline graph value labels', () => {
  it('hang into the label column left to right', () => {
    renderWithIcons(graph);
    expect(placements().length).toBeGreaterThan(0);
    expect(new Set(placements())).toEqual(new Set(['outside']));
  });

  it('sit inside the plot right to left, where its physical left meets the scrollport', () => {
    renderWithIcons(<div dir="rtl">{graph}</div>);
    expect(placements().length).toBeGreaterThan(0);
    expect(new Set(placements())).toEqual(new Set(['inside']));
  });
});
