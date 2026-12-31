import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PropertyList, PropertyPanel } from '@weasel-js/ui/components/Properties';

// Which panel's `selectable` reaches a nested one is the cascade's answer, which jsdom does not compute.

afterEach(cleanup);

const selectOf = (name: string) => getComputedStyle(document.querySelector(`.${name}`)!).userSelect;

test('a panel set to false inside a debug panel turns selection off for its own contents', () => {
  render(
    <PropertyPanel stance="debug" title="Outer">
      <PropertyList className="outer-list">a</PropertyList>
      <PropertyPanel selectable={false} title="Inner">
        <PropertyList className="inner-list">b</PropertyList>
      </PropertyPanel>
    </PropertyPanel>,
  );
  expect(selectOf('outer-list')).toBe('text');
  expect(selectOf('inner-list')).toBe('none');
});

test('the nearest panel that says wins: true inside false inside debug', () => {
  render(
    <PropertyPanel stance="debug" title="Outer">
      <PropertyPanel selectable={false} title="Middle">
        <PropertyList className="middle-list">a</PropertyList>
        <PropertyPanel selectable title="Inner">
          <PropertyList className="inner-list">b</PropertyList>
        </PropertyPanel>
      </PropertyPanel>
    </PropertyPanel>,
  );
  expect(selectOf('middle-list')).toBe('none');
  expect(selectOf('inner-list')).toBe('text');
});

test('an unset panel inherits from the one around it', () => {
  render(
    <PropertyPanel stance="debug" title="Outer">
      <PropertyPanel title="Inner">
        <PropertyList className="inner-list">b</PropertyList>
      </PropertyPanel>
    </PropertyPanel>,
  );
  expect(selectOf('inner-list')).toBe('text');
});
