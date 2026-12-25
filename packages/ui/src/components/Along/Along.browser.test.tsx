import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along } from '@weasel-js/ui/components/Along';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Slider } from '@weasel-js/ui/components/Slider';

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));
const SIZE = 240;

test('a plain button in an Along takes a press', async () => {
  render(
    <div style={{ position: 'relative', width: SIZE, height: SIZE }}>
      <Along>
        <button type="button" style={{ position: 'absolute', left: 100, top: 100, width: 40, height: 40 }}>plain</button>
      </Along>
    </div>,
  );
  await frame();
  const r = screen.getByRole('button', { name: 'plain' }).getBoundingClientRect();
  expect(document.elementFromPoint(r.left + 20, r.top + 20)).toBe(screen.getByRole('button', { name: 'plain' }));
});

test('a press on the empty middle of an Along holding a curved Slider and Bar reaches what lies beneath', async () => {
  render(
    <div style={{ position: 'relative', width: SIZE, height: SIZE }}>
      <button type="button" style={{ position: 'absolute', inset: 0 }}>under</button>
      <Along arc={{ start: 240, end: 120, direction: 'ccw', inset: 16 }}>
        <Slider min={0} max={10} thumbs={[{ value: 4 }]} onInput={() => {}} />
      </Along>
      <Along arc={{ start: 300, end: 60, inset: 16 }}>
        <Bar label="Tools">{['a', 'b'].map((k) => <button key={k} type="button">{k}</button>)}</Bar>
      </Along>
    </div>,
  );
  await document.fonts.ready;
  await frame();
  await frame();
  const box = screen.getByRole('button', { name: 'under' }).getBoundingClientRect();
  expect(document.elementFromPoint(box.left + SIZE / 2, box.top + SIZE / 2)).toBe(screen.getByRole('button', { name: 'under' }));
});
