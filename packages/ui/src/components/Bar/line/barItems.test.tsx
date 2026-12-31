import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { dividedItems, lineItems as readLineItems } from './barItems';
import { BarGroup, BarItem } from './barParts';
import { Bar } from '../Bar';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const lineItems = (children: React.ReactNode, mark: boolean) => readLineItems(children, mark).items;

const keys = (children: React.ReactNode, mark = false) => lineItems(children, mark).map((item) => item.key);

describe('lineItems', () => {
  it('refuses children beside a rule, which draws in their place', () => {
    // @ts-expect-error: a rule holds nothing.
    const both = <BarItem id="x" rule><b /></BarItem>;
    const rule = <BarItem id="y" rule />;
    const cell = <BarItem id="z" rule={false}><b /></BarItem>;
    expect([both, rule, cell]).toHaveLength(3);
  });

  it('keys a keyless child by its slot, so a conditional child before it does not move its key', () => {
    expect(keys([false, <b />, <u />])).toEqual(keys([<i />, <b />, <u />]).slice(1));
  });

  it('gives an empty string no cell, as React draws nothing for it, and leaves the keys after it as they were', () => {
    expect(keys(['', <b />, <u />])).toEqual(keys([<i />, <b />, <u />]).slice(1));
    expect(keys(['', <b />])).toHaveLength(1);
  });

  it('keys a keyless child inside a fragment or array by its scope, apart from its siblings elsewhere', () => {
    const k = keys(
      <>
        {[<b key="x" />]}
        <>{false}<i /></>
      </>,
    );
    expect(new Set(k).size).toBe(k.length);
  });

  it('keeps a key one child holds, and gives a second child holding it a key of its own, naming it repeated', () => {
    const { items, repeated } = readLineItems([[<b key="x" />], [<i key="x" />]], true);
    expect(items[0]!.key).toBe('x');
    expect(items[1]!.key).not.toBe('x');
    expect(items[1]!.in).toBeUndefined();
    expect(repeated).toEqual(['x']);
  });

  it('warns of a repeated key once, not on every render of the bar', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bar = (n: number) => <Bar>{[[<b key="x">{n}</b>], [<i key="x" />]]}</Bar>;
    const { rerender } = render(bar(0));
    rerender(bar(1));
    rerender(bar(2));
    expect(warn).toHaveBeenCalledOnce();
  });

  it('leaves a Bar.Item whose id an earlier child holds out of the reorder units', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const items = lineItems([<BarItem key="a" id="zoom" in=""><b /></BarItem>, <BarItem key="b" id="zoom" in=""><i /></BarItem>], true);
    expect(items.map((item) => item.in)).toEqual(['', undefined]);
  });

  it('leaves a Bar.Item with no `in` out of the reorder units', () => {
    const items = lineItems([<BarItem key="a" id="zoom"><b /></BarItem>], true);
    expect(items[0]!.in).toBeUndefined();
  });

  it('marks a keyed group as a unit of the top level', () => {
    const items = lineItems([<BarGroup key="history"><b /></BarGroup>, <i key="save" />], true);
    expect(items.filter((item) => !item.divider).map((item) => [item.key, item.in])).toEqual([['history', ''], ['save', '']]);
  });

  it("keeps a plain child's dotted key whole as its unit key, and a Bar.Item's id to its last segment", () => {
    const { container } = render(
      <Bar onReorder={() => {}}>
        <button key="view.fit">a</button>
        <button key="file.fit">b</button>
        <BarItem id="tools.zoom" in="tools"><i /></BarItem>
      </Bar>,
    );
    const units = Array.from(container.querySelectorAll('[data-bar-unit]'), (el) => el.getAttribute('data-bar-unit'));
    expect(units).toEqual(['view.fit', 'file.fit', 'zoom']);
  });

  it('keys a divider by its neighbors, so a child joining ahead of it leaves its key as it was', () => {
    const line = [<i key="x" />, <BarGroup key="g"><b /></BarGroup>, <u key="y" />];
    const dividers = (children: React.ReactNode[]) => lineItems(children, false).filter((item) => item.divider).map((item) => item.key);
    expect(dividers([<s key="new" />, ...line])).toEqual(dividers(line));
  });
});

it('flattens iterable children into individual cells', () => {
  expect(keys(new Set([<b key="a" />, <i key="b" />]))).toEqual(['a', 'b']);
});

it('keeps caller keys, duplicate slots, spacers, and divider identities distinct', () => {
  const items = lineItems([
    <BarItem id=".1"><b /></BarItem>, <i />,
    <b key="x" />, <i key="x" />, <u key="x" />,
    <BarGroup key="g" end><b /></BarGroup>, <b key="g:end" />,
    ...['a', 'b:c', 'a:b', 'c', '$bar:', 'data-bar-lead', 'data-bar-more'].map((key) => <b key={key} />),
  ], false);
  const all = dividedItems(items).map((item) => item.key);
  expect(new Set(all).size).toBe(all.length);
});
