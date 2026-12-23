import '@weasel-js/theme/tokens.css';
import { cleanup, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it } from 'vitest';
import { ActionsProvider } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import { pref } from '@weasel-js/prefs';
import { Bar, BarPopover } from '@weasel-js/ui/components/Bar';
import { PrefsBar } from '@weasel-js/ui/components/PrefsBar';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// Which way a part is drawn is layout and computed style, which jsdom does not do.

afterEach(cleanup);

const ACTIONS: Action[] = ['front', 'back'].map((id): Action => ({ id, label: id, group: 'arrange', invoker: { timing: 'immediate', run: () => {} } }));
const arrange = pref.group('', { order: pref.actions('arrange') });

const draw = (node: ReactNode) => renderWithIcons(<ActionsProvider><RegisterActions actions={ACTIONS} />{node}</ActionsProvider>);
const box = (bar: string, name: string) => within(screen.getByRole('toolbar', { name: bar })).getByRole('button', { name }).getBoundingClientRect();

it('draws a bar across inside a bar down by its own orientation, and the parts beside it by the outer one', () => {
  draw(
    <Bar label="Outer" orientation="vertical">
      <BarPopover label="Line spacing">x</BarPopover>
      <Bar label="Inner" orientation="horizontal">
        <BarPopover label="Type size">x</BarPopover>
        <BarPopover label="Color" icon={<i />}>x</BarPopover>
      </Bar>
      <PrefsBar label="Arrange" orientation="horizontal" schema={arrange} values={{}} />
      <PrefsBar label="Side" schema={arrange} values={{}} />
    </Bar>,
  );
  const across = box('Inner', 'Type size');
  expect(across.width).toBeGreaterThan(across.height);
  expect(screen.getByText('Color').getBoundingClientRect().width).toBeGreaterThan(1);
  const down = box('Outer', 'Line spacing');
  expect(down.height).toBeGreaterThan(down.width);
  expect(box('Arrange', 'back').top).toBe(box('Arrange', 'front').top);
  expect(box('Side', 'back').top).toBeGreaterThan(box('Side', 'front').top);
});

it("marks a drop by the orientation and direction of the bar the unit is in", () => {
  draw(
    <Bar label="Outer" orientation="vertical" rootAttrs={{ dir: 'rtl' }}>
      <PrefsBar label="Inner" orientation="horizontal" schema={arrange} values={{}} onReorder={() => {}} rootAttrs={{ dir: 'ltr' }} />
      <PrefsBar label="Side" schema={arrange} values={{}} onReorder={() => {}} />
    </Bar>,
  );
  const shadow = (bar: string, selector: string) => {
    const el = screen.getByRole('toolbar', { name: bar }).querySelector<HTMLElement>(selector)!;
    el.setAttribute('data-bar-drop', 'before');
    return getComputedStyle(el).boxShadow.replace(/^.*\) /, '');
  };
  const cell = '[data-bar-item]';
  const unit = '[data-bar-unit="front"]';
  expect(shadow('Inner', cell)).toBe('-2px 0px 0px 0px');
  expect(shadow('Inner', unit)).toBe('-2px 0px 0px 0px');
  expect(shadow('Side', cell)).toBe('0px -2px 0px 0px');
  expect(shadow('Side', unit)).toBe('0px -2px 0px 0px');
});

it('stacks actions opened from an overflow menu, and not those of a bar across in it', async () => {
  draw(
    <div style={{ width: 40 }}>
      <Bar label="Tools" overflow="menu">
        <button type="button" style={{ width: 200 }}>wide</button>
        <Bar label="Inner"><PrefsBar label="Row" schema={arrange} values={{}} /></Bar>
      </Bar>
    </div>,
  );
  const more = await screen.findByRole('button', { name: 'More' });
  more.click();
  const row = await screen.findByRole('toolbar', { name: 'Row' });
  const [front, back] = within(row).getAllByRole('button').map((b) => b.getBoundingClientRect());
  expect(back!.top).toBe(front!.top);
});

it('stacks a group a vertical bar folded as it does one on its line', async () => {
  const button = { width: 20, height: 20, padding: 0, border: 0 };
  const { container } = draw(
    <div style={{ height: 60 }}>
      <Bar label="Tools" orientation="vertical" overflow="menu">
        <button type="button" style={button}>a</button>
        <Bar.Group aria-label="Pair"><button type="button" style={button}>b</button><button type="button" style={button}>c</button></Bar.Group>
      </Bar>
    </div>,
  );
  await expect.poll(() => container.querySelector('[data-bar-lane] [role="group"]')?.getBoundingClientRect().height).toBeGreaterThan(40);
});
