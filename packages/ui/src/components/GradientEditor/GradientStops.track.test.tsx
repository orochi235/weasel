import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import type { GradientPaint, Paint } from '@weasel-js/paint';
import { stubRect } from '../Slider/testing/stubRect';
import { arcShape } from '@weasel-js/geom';
import { Along } from '../Along';
import { GradientEditor } from './GradientEditor';
import { renderWithIcons } from '../../testing/withIcons';

const THREE: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 100, y: 0 },
  stops: [
    { offset: 0, color: '#ff0000ff' },
    { offset: 0.5, color: '#00ff00ff' },
    { offset: 1, color: '#0000ffff' },
  ],
  units: 'local',
};

const handle = (place: number) => screen.getByRole('slider', { name: `Gradient stop ${place}` });
const stopsOf = (fn: ReturnType<typeof vi.fn>) => (fn.mock.calls.at(-1)![0] as GradientPaint).stops;

function Live({ initial, commits }: { initial: GradientPaint; commits: (next: Paint) => void }) {
  const [value, setValue] = useState<Paint>(initial);
  return <GradientEditor value={value} onInput={setValue} onChange={(next) => { setValue(next); commits(next); }} />;
}

describe('GradientEditor stop track', () => {
  it('removes nothing on Delete while a handle is dragged', () => {
    const commits = vi.fn();
    renderWithIcons(<Live initial={THREE} commits={commits} />);
    const second = handle(2);
    stubRect(second.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(second, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.focus(second);
    fireEvent.pointerMove(document, { clientX: 120, clientY: 12, pointerId: 1 });
    fireEvent.keyDown(handle(2), { key: 'Delete' });
    expect(commits).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, { clientX: 120, clientY: 12, pointerId: 1 });
    expect(stopsOf(commits)).toHaveLength(3);
    fireEvent.keyDown(handle(2), { key: 'Delete' });
    expect(stopsOf(commits)).toHaveLength(2);
  });

  it('lays the transparency checker along a curved track rather than across its box', () => {
    const { container } = renderWithIcons(
      <Along shape={arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 })}>
        <GradientEditor value={THREE} onChange={() => {}} />
      </Along>,
    );
    expect(container.querySelector('path[data-checker]')).not.toBeNull();
    expect(container.querySelector('div[data-checker]')).toBeNull();
  });
});
