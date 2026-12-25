import { render, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { stutters } from '../config/stutter';
import { ControlPanel } from './ControlPanel';

describe('stutters', () => {
  it.each([
    ['Chuck', 'Chuck'],
    ['Surface', 'surface'],
    ['Pumping', 'Pump'],
    ['Pump', 'Pumping'],
    ['Snap', 'Snapping'],
    ['Scale', 'Scaling'],
    ['Copies', 'Copy'],
    ['Copy', 'Copies'],
  ])('%s over %s', (heading, label) => expect(stutters(heading, label)).toBe(true));

  it.each([
    ['Rubber', 'Rubber width'],
    ['Cut', 'Passes'],
    ['Look', 'Lo'],
    ['Art', 'Article'],
    ['', ''],
  ])('not %s over %s', (heading, label) => expect(stutters(heading, label)).toBe(false));
});

describe('<ControlPanel> heading controls', () => {
  let warn: MockInstance<typeof console.warn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  const pump = () =>
    resolveConfigSchema(
      f.schema({
        on: f.boolean(false).label('Pump'),
        lobes: f
          .number(6)
          .label('Lobes')
          .showIf((c) => c.on === true),
      }),
    );

  it('draws a first row repeating the panel title in the title row, and warns once', () => {
    const schema = pump();
    const { rerender } = renderWithIcons(
      <ControlPanel
        schema={schema}
        title="pump"
        config={{ on: false, lobes: 6 }}
        setConfig={vi.fn()}
      />,
    );
    expect(screen.getByRole('checkbox', { name: 'pump' })).toBeInTheDocument();
    expect(screen.queryByText('Pump')).toBeNull();
    rerender(
      <ControlPanel
        schema={schema}
        title="pump"
        config={{ on: true, lobes: 6 }}
        setConfig={vi.fn()}
      />,
    );
    expect(screen.getByText('Lobes')).toBeInTheDocument();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(
      /"Pump" \(on\) repeats its heading "pump"\. It is drawn in the heading/,
    );
  });

  it.each([
    ['Pumping', 'Pump'],
    ['Corn', 'Corner'],
    ['Copies', 'Copy'],
  ])(
    'keeps a first row labelled only like its title (%s over %s) a row, and warns',
    (title, label) => {
      const schema = resolveConfigSchema(f.schema({ on: f.boolean(false).label(label) }));
      render(
        <ControlPanel schema={schema} title={title} config={{ on: false }} setConfig={vi.fn()} />,
      );
      expect(screen.getByRole('checkbox', { name: label })).toBeInTheDocument();
      expect(warn.mock.calls[0][0]).toMatch(/Give it a label of its own/);
    },
  );

  it('lifts a leaf marked .heading() without warning, whatever its label', () => {
    const schema = resolveConfigSchema(
      f.schema({
        kind: f.enum<string>('none', ['none', 'eccentric']).label('Kind').heading(),
        eccentricity: f.number(8).label('Eccentricity'),
      }),
    );
    render(
      <ControlPanel
        schema={schema}
        title="Chuck"
        config={{ kind: 'none', eccentricity: 8 }}
        setConfig={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'none Chuck' })).toBeInTheDocument();
    expect(screen.queryByText('Kind')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('lifts the first marked leaf that fits a heading, past one that does not', () => {
    const schema = resolveConfigSchema(
      f.schema({
        size: f.number(8).label('Size').heading(),
        on: f.boolean(true).label('On').heading(),
      }),
    );
    render(
      <ControlPanel
        schema={schema}
        title="Pump"
        config={{ size: 8, on: true }}
        setConfig={vi.fn()}
      />,
    );
    expect(screen.getByRole('checkbox', { name: 'Pump' })).toBeInTheDocument();
    expect(screen.getByText('Size')).toBeInTheDocument();
  });

  it('keeps a leaf that can go auto in its row, where its Auto toggle is', () => {
    const schema = resolveConfigSchema(
      f.schema({
        mode: f
          .enum<string>('a', ['a', 'b'])
          .label('Mode')
          .auto(() => 'a')
          .heading(),
      }),
    );
    render(
      <ControlPanel schema={schema} title="Look" config={{ mode: 'a' }} setConfig={vi.fn()} />,
    );
    expect(screen.getByText('Mode')).toBeInTheDocument();
    expect(warn.mock.calls[0][0]).toMatch(/mode is marked \.heading\(\)/);
  });

  it('lifts into a section heading and a group heading', () => {
    const schema = resolveConfigSchema(
      f.schema({
        surface: f.enum<string>('flat', ['flat', 'dome']).label('Surface').section('Surface'),
        radius: f.number(10).label('Radius').section('Surface'),
        grid: f.group({ show: f.boolean(true).label('Grid'), size: f.number(8) }).label('Grid'),
      }),
    );
    render(
      <ControlPanel
        schema={schema}
        config={{ surface: 'flat', radius: 10, grid: { show: true, size: 8 } }}
        setConfig={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'flat Surface' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Grid' })).toBeInTheDocument();
    expect(screen.getAllByText('Surface')).toHaveLength(1);
    expect(screen.getAllByText('Grid')).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('warns but keeps the row when the stuttering control is too big for a heading', () => {
    const schema = resolveConfigSchema(
      f.schema({ rubber: f.number(8).range(0, 20).label('Rubber') }),
    );
    render(
      <ControlPanel schema={schema} title="Rubber" config={{ rubber: 8 }} setConfig={vi.fn()} />,
    );
    expect(screen.getByRole('slider')).toBeInTheDocument();
    expect(warn.mock.calls[0][0]).toMatch(/Give it a label of its own/);
  });

  it('leaves a label that only starts with the heading alone', () => {
    const schema = resolveConfigSchema(f.schema({ width: f.number(8).label('Rubber width') }));
    render(
      <ControlPanel schema={schema} title="Rubber" config={{ width: 8 }} setConfig={vi.fn()} />,
    );
    expect(screen.getByText('Rubber width')).toBeInTheDocument();
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('<ControlPanel> a lifted heading control', () => {
  it("keeps its row's error and changed mark", () => {
    const schema = resolveConfigSchema(
      f.schema({
        look: f
          .group({
            kind: f.enum<string>('flat', ['flat', 'soft']).label('Kind').heading(),
            size: f.number(4).label('Size'),
          })
          .label('Look'),
      }),
    );
    render(
      <ControlPanel
        schema={schema}
        config={{ look: { kind: 'soft', size: 4 } }}
        setConfig={vi.fn()}
        errors={{ 'look.kind': 'Soft needs a size over 8' }}
        changed={new Set(['look.kind'])}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Soft needs a size over 8');
    expect(screen.getByRole('alert').closest('.lk-heading-control')).toHaveAttribute(
      'data-changed',
    );
  });
});
