import '@weasel-js/theme/tokens.css';
import '../styles.less';
import { cleanup, render } from '@testing-library/react';
import { f, resolveConfigSchema } from '@weasel-js/labkit/config';
import { ControlPanel } from '@weasel-js/labkit/controls';
import { afterEach, expect, test } from 'vitest';

// How many tracks the panel's grid makes at a width is a layout question.

afterEach(cleanup);

const schema = resolveConfigSchema(
  f.schema({ a: f.number(1).label('A'), b: f.number(2).label('B'), c: f.number(3).label('C') }),
  [],
);

function tracksAt(width: number): { tracks: number[]; panel: HTMLElement } {
  const { container } = render(
    <div style={{ width, fontSize: 16 }}>
      <ControlPanel schema={schema} config={{ a: 1, b: 2, c: 3 }} setConfig={() => {}} />
    </div>,
  );
  const panel = container.querySelector('.lk-control-panel') as HTMLElement;
  const tracks = getComputedStyle(panel)
    .gridTemplateColumns.split(' ')
    .map((t) => Number.parseFloat(t));
  return { tracks, panel };
}

test('a panel narrower than the column minimum keeps its one track inside itself', () => {
  const { tracks, panel } = tracksAt(88);
  expect(tracks).toHaveLength(1);
  expect(tracks[0]).toBeLessThanOrEqual(88);
  expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
});

test('wider panels keep the column counts they had', () => {
  expect(tracksAt(150).tracks).toHaveLength(1);
  cleanup();
  expect(tracksAt(400).tracks).toHaveLength(2);
});
