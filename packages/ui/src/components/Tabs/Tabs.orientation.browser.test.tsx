import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along } from '@weasel-js/ui/components/Along';
import { Tabs, TabList, Tab, TabPanel } from '@weasel-js/ui/components/Tabs';

afterEach(cleanup);

const boxStyle = document.createElement('style');
boxStyle.textContent = '.orientation-box { position: relative; width: 320px; height: 320px; }';
document.head.append(boxStyle);

const listNamed = (name: string) => screen.getByRole('tablist', { name });

test('a horizontal tab set in a vertical one\'s panel keeps its own row, border, and marker', () => {
  render(
    <Tabs orientation="vertical">
      <TabList aria-label="Outer">
        <Tab id="o1">O1</Tab>
      </TabList>
      <TabPanel id="o1">
        <Tabs>
          <TabList aria-label="Inner">
            <Tab id="i1">I1</Tab>
            <Tab id="i2">I2</Tab>
          </TabList>
          <TabPanel id="i1">panel-i1</TabPanel>
          <TabPanel id="i2">panel-i2</TabPanel>
        </Tabs>
      </TabPanel>
    </Tabs>,
  );
  const inner = getComputedStyle(listNamed('Inner'));
  expect(inner.flexDirection).toBe('row');
  expect(inner.borderInlineEndWidth).toBe('0px');
  expect(inner.paddingInlineEnd).toBe('0px');
  expect(inner.borderBottomWidth).toBe('1px');
  const chosen = screen.getByRole('tab', { name: 'I1' });
  expect(getComputedStyle(chosen, '::after').height).toBe('2px');
  expect(getComputedStyle(listNamed('Outer')).flexDirection).toBe('column');
});

test('a vertical tab list along a curve draws no straight border beside its rule', () => {
  render(
    <div className="orientation-box">
      <Along arc={{ start: 300, end: 60 }}>
        <Tabs orientation="vertical">
          <TabList aria-label="Curved">
            <Tab id="a">A</Tab>
            <Tab id="b">B</Tab>
          </TabList>
          <TabPanel id="a">panel-a</TabPanel>
          <TabPanel id="b">panel-b</TabPanel>
        </Tabs>
      </Along>
    </div>,
  );
  const list = getComputedStyle(listNamed('Curved'));
  expect(list.borderInlineEndWidth).toBe('0px');
  expect(list.paddingInlineEnd).toBe('0px');
  expect(document.querySelector('[data-tab-rule]')).not.toBeNull();
});

test('a vertical tab bevel opens toward the panel when CSS sets RTL', () => {
  render(
    <div dir="ltr" style={{ direction: 'rtl' }}>
      <Tabs orientation="vertical">
        <TabList aria-label="Directions">
          <Tab id="a">A</Tab>
        </TabList>
        <TabPanel id="a">Panel</TabPanel>
      </Tabs>
    </div>,
  );
  const tab = screen.getByRole('tab', { name: 'A' });
  const face = getComputedStyle(tab, '::before');
  expect(face.left).toBe('-8px');
  expect(face.right).toBe('0px');
  expect(face.clipPath).toBe('content-box');
  expect(face.paddingLeft).toBe('8px');
  expect(face.paddingRight).toBe('0px');
});


test.each([
  { writingMode: 'vertical-rl', orientation: 'horizontal', aria: 'vertical', key: 'ArrowDown' },
  { writingMode: 'vertical-lr', orientation: 'horizontal', aria: 'vertical', key: 'ArrowDown' },
  { writingMode: 'vertical-rl', orientation: 'vertical', aria: 'horizontal', key: 'ArrowLeft' },
  { writingMode: 'vertical-lr', orientation: 'vertical', aria: 'horizontal', key: 'ArrowRight' },
] as const)('follows $writingMode in a $orientation tab set', ({ writingMode, orientation, aria, key }) => {
  render(
    <div style={{ writingMode }}>
      <Tabs orientation={orientation}>
        <TabList aria-label="Flow">
          <Tab id="a">A</Tab>
          <Tab id="b">B</Tab>
          <Tab id="c">C</Tab>
        </TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
        <TabPanel id="c">panel-c</TabPanel>
      </Tabs>
    </div>,
  );
  const list = listNamed('Flow');
  expect(list).toHaveAttribute('aria-orientation', aria);
  const style = getComputedStyle(list);
  const face = getComputedStyle(screen.getByRole('tab', { name: 'A' }), '::before');
  if (orientation === 'horizontal') {
    expect(style.borderBlockEndWidth).toBe('1px');
    expect(face.paddingBlockEnd).toBe('8px');
  } else {
    expect(style.borderInlineEndWidth).toBe('1px');
    expect(face.paddingInlineEnd).toBe('8px');
  }
  const first = screen.getByRole('tab', { name: 'A' });
  first.focus();
  fireEvent.keyDown(first, { key });
  expect(screen.getByRole('tab', { name: 'B' })).toHaveFocus();
  expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true');
});

test.each(['inside', 'outside'])('lays the whole tab set out horizontally with the curve %s it', (where) => {
  const list = <TabList aria-label="Curve"><Tab id="a">A</Tab><Tab id="b">B</Tab></TabList>;
  const tabs = <Tabs orientation="vertical" data-testid="tabs">
    {where === 'inside' ? <Along arc={{ start: 300, end: 60 }}>{list}</Along> : list}
    <TabPanel id="a">panel-a</TabPanel>
    <TabPanel id="b">panel-b</TabPanel>
  </Tabs>;
  render(
    <div className="orientation-box">
      {where === 'outside' ? <Along arc={{ start: 300, end: 60 }}>{tabs}</Along> : tabs}
    </div>,
  );
  expect(listNamed('Curve')).toHaveAttribute('aria-orientation', 'horizontal');
  expect(getComputedStyle(screen.getByTestId('tabs')).flexDirection).toBe('column');
});

test('updates the list axis when CSS changes the writing mode without a render', async () => {
  const { container } = render(
    <div>
      <Tabs>
        <TabList aria-label="Flow"><Tab id="a">A</Tab><Tab id="b">B</Tab></TabList>
        <TabPanel id="a">panel-a</TabPanel>
        <TabPanel id="b">panel-b</TabPanel>
      </Tabs>
    </div>,
  );
  const list = listNamed('Flow');
  expect(list).toHaveAttribute('aria-orientation', 'horizontal');
  await new Promise(requestAnimationFrame);
  (container.firstElementChild as HTMLElement).style.writingMode = 'vertical-rl';
  await expect.poll(() => list.getAttribute('aria-orientation')).toBe('vertical');
});
