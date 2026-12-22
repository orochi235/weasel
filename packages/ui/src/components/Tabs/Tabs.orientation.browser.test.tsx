import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along } from '@weasel-js/ui/components/Along';
import { Tabs, TabList, Tab, TabPanel } from '@weasel-js/ui/components/Tabs';
import styles from './Tabs.module.css';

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
  const bevel = tab.querySelector(`.${styles.bevel}`)!;
  expect(getComputedStyle(bevel).clipPath).toBe('inset(0px)');
  const face = getComputedStyle(bevel, '::before');
  expect(face.left).toBe('-8px');
  expect(face.right).toBe('0px');
});
