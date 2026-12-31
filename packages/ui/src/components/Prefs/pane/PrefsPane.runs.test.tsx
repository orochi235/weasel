import { cleanup, render, screen } from '@testing-library/react';
import { createValuesSource, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsPane } from './PrefsPane';
import type { WalkCtx } from '../row/PrefsRow';

afterEach(cleanup);

const flag = (name: string): PrefLeaf => ({ kind: 'boolean', name, description: '', default: false }) as PrefLeaf;
const section = (name: string): PrefGroup => ({ name, as: 'section', children: { x: flag(`${name} inner`) } });

function pane(children: PrefGroup['children']) {
  const group: PrefGroup = { name: 'Page', children };
  const onChange = () => {};
  const ctx: WalkCtx = { source: createValuesSource(group, () => ({}), onChange), values: {}, onChange };
  return <PrefsPane ctx={ctx} group={group} path="" pageKey="page" scrollRef={createRef()} />;
}

describe('a pane row keeps its identity', () => {
  it('when a group before its run comes or goes', () => {
    const { rerender } = render(pane({ a: flag('Alpha'), g: section('Gee'), b: flag('Beta'), c: flag('Gamma') }));
    const alpha = screen.getByText('Alpha');
    rerender(pane({ a: flag('Alpha'), b: flag('Beta'), c: flag('Gamma') }));
    expect(screen.getByText('Alpha')).toBe(alpha);
  });

  it('when the first leaf of its run comes or goes', () => {
    const { rerender } = render(pane({ a: flag('Alpha'), b: flag('Beta') }));
    const beta = screen.getByText('Beta');
    rerender(pane({ b: flag('Beta') }));
    expect(screen.getByText('Beta')).toBe(beta);
    rerender(pane({ a: flag('Alpha'), b: flag('Beta') }));
    expect(screen.getByText('Beta')).toBe(beta);
  });

  it('when an earlier group merges two runs ahead of it', () => {
    const { rerender } = render(pane({ a: flag('Alpha'), g: section('Gee'), b: flag('Beta'), h: section('Aitch'), c: flag('Gamma') }));
    const gamma = screen.getByText('Gamma');
    const aitch = screen.getByText('Aitch inner');
    rerender(pane({ a: flag('Alpha'), b: flag('Beta'), h: section('Aitch'), c: flag('Gamma') }));
    expect(screen.getByText('Gamma')).toBe(gamma);
    expect(screen.getByText('Aitch inner')).toBe(aitch);
  });
});

describe('a pane heading', () => {
  it('heads a top-level panel at the level of a top-level section', () => {
    render(pane({ s: section('Sect'), p: { name: 'Pan', as: 'panel', children: { y: flag('Why') } } }));
    expect(screen.getByRole('heading', { name: 'Sect' }).tagName).toBe('H4');
    expect(screen.getByRole('heading', { name: 'Pan', level: 4 })).toBeTruthy();
  });
});
