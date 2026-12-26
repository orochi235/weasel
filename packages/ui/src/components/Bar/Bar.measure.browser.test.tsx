import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { arcShape } from '@weasel-js/geom';
import { Along } from '@weasel-js/ui/components/Along';
import { Bar, BarField, BarPopover } from '@weasel-js/ui/components/Bar';
import { FitLabel } from '@weasel-js/ui/components/FitLabel';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// Fractions of a pixel and percentages resolve only where there is layout.

afterEach(cleanup);

it('shortens a curved bar whose cells overrun the run by less than their rounding', async () => {
  // Ten cells of 40.4 px take 404 px. The run and its slack hold 402, which whole-pixel widths, 400 in all, would fit.
  const shape = arcShape({ center: { x: 250, y: 250 }, radius: 200, start: 0, end: (394 / 200) * (180 / Math.PI) });
  const button = { width: 40.4, padding: 0, border: 0 };
  renderWithIcons(
    <div style={{ position: 'relative', width: 500, height: 500, ['--bar-gap' as string]: '0px' }}>
      <Along shape={shape}>
        <Bar label="Tools" fit>{Array.from({ length: 10 }, (_, i) => <button key={`b${i}`} type="button" style={button}><FitLabel forms={['Long', 'S']} /></button>)}</Bar>
      </Along>
    </div>,
  );
  await expect.poll(() => screen.getAllByRole('button').map((b) => b.textContent)).toEqual(Array(10).fill('S'));
});

it.each(['horizontal', 'vertical'] as const)('keeps every cell a %s line holds with its gap a percentage of the bar', async (orientation) => {
  const button = { width: 16, height: 16, padding: 0, border: 0 };
  renderWithIcons(
    <div style={{ width: 60, height: 60, ['--bar-gap' as string]: '10%' }}>
      <Bar label="Tools" overflow="menu" orientation={orientation}>{['a', 'b', 'c'].map((key) => <button key={key} type="button" style={button}>{key}</button>)}</Bar>
    </div>,
  );
  await expect.poll(() => screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['a', 'b', 'c']);
});

it('turns no field that fits a vertical bar capped at a percentage of its host', async () => {
  const { container } = renderWithIcons(
    <div style={{ width: 400 }}>
      <Bar label="Tools" orientation="vertical" className="half"><BarField kind="string" name="Name" value="a" onChange={() => {}} /></Bar>
      <style>{'.half.half[data-orientation] { max-inline-size: 40%; }'}</style>
    </div>,
  );
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  expect(container.querySelector('input')!.getBoundingClientRect().width).toBeGreaterThan(40);
  expect(container.querySelector('[data-turned]')).toBeNull();
});

it.each(['100%', 'calc(100% - 8px)'])('turns a field by a cap of %s as the host narrows and widens', async (cap) => {
  const { container } = renderWithIcons(
    <div data-testid="host" style={{ width: 300, display: 'flex', alignItems: 'flex-start' }}>
      <Bar label="Tools" orientation="vertical" className="capped"><BarField kind="string" name="Name" value="a" onChange={() => {}} /></Bar>
      <style>{`.capped.capped[data-orientation] { max-inline-size: ${cap}; } .capped input[type='text'] { inline-size: 150px !important; }`}</style>
    </div>,
  );
  const bar = screen.getByRole('toolbar');
  const style = bar.getAttribute('style');
  const turned = () => container.querySelector('[data-turned]') !== null;
  const settle = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  await settle();
  expect(turned()).toBe(false);
  screen.getByTestId('host').style.width = '80px';
  await expect.poll(turned).toBe(true);
  screen.getByTestId('host').style.width = '300px';
  await expect.poll(turned).toBe(false);
  expect(bar.getAttribute('style')).toBe(style);
});

it('keeps every cell a straight menu bar holds under an ancestor turned a quarter', async () => {
  const button = { width: 40, height: 20, padding: 0, border: 0 };
  renderWithIcons(
    <div style={{ width: 300, rotate: '90deg', ['--bar-gap' as string]: '4px' }}>
      <Bar label="Tools" overflow="menu">{['a', 'b', 'c', 'd'].map((key) => <button key={key} type="button" style={button}>{key}</button>)}</Bar>
    </div>,
  );
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['a', 'b', 'c', 'd']);
  // Four cells of 40 and three gaps of 4.
  expect(screen.getByRole('toolbar').style.getPropertyValue('--bar-natural')).toBe('172px');
});

it('asks for more length when an ancestor widens the gap between its cells', async () => {
  const button = { width: 40, height: 20, padding: 0, border: 0 };
  renderWithIcons(
    <div data-testid="host" style={{ width: 300 }}>
      <Bar label="Tools" overflow="menu">{['a', 'b', 'c'].map((key) => <button key={key} type="button" style={button}>{key}</button>)}</Bar>
      <style>{'[data-testid="host"] { --bar-gap: 4px; } [data-testid="host"][data-loose] { --bar-gap: 16px; }'}</style>
    </div>,
  );
  const bar = screen.getByRole('toolbar');
  await expect.poll(() => bar.style.getPropertyValue('--bar-natural')).toBe('128px');
  screen.getByTestId('host').setAttribute('data-loose', '');
  await expect.poll(() => bar.style.getPropertyValue('--bar-natural')).toBe('152px');
});

it("stands a curved bar's popover button at the height of the fields beside it, as a straight bar does", async () => {
  const shape = arcShape({ center: { x: 200, y: 200 }, radius: 160, start: 300, end: 60 });
  const { container } = renderWithIcons(
    <div style={{ position: 'relative', width: 400, height: 400 }}>
      <Along shape={shape}>
        <Bar label="Tools">
          <BarField kind="number" name="Size" value={1} onChange={() => {}} />
          <BarPopover label="Spacing">x</BarPopover>
        </Bar>
      </Along>
    </div>,
  );
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const box = container.querySelector('input')!.parentElement!;
  expect(screen.getByRole('button', { name: 'Spacing' }).offsetHeight).toBe(box.offsetHeight);
});
