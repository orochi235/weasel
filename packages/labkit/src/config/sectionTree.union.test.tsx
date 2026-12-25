import { cleanup, render, screen } from '@testing-library/react';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';
import { afterEach, describe, expect, it } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { sectionTree } from './sectionTree';
import type { ResolvedConfig } from './types';

afterEach(cleanup);

/** `PrefsForm` over the rail `sectionTree` makes of `resolved` and `config`, every section drawn at once. */
function form(resolved: ResolvedConfig, config: Record<string, unknown>) {
  const tree = sectionTree(resolved, config);
  render(
    <PrefsForm
      schema={tree.group}
      values={tree.values}
      layout="list"
      disabledPaths={tree.disabledPaths}
      onChange={() => {}}
    />,
  );
}

describe('a field in a list of unions, conditioned in one variant only', () => {
  const resolved = resolveConfigSchema(
    f.schema({
      flag: f.boolean(false).label('Flag').section('Main'),
      items: f
        .list(
          [],
          f.union('type', {
            a: f.object({ amount: f.number(1).label('Amount').enableIf({ path: 'flag' }) }),
            b: f.object({ amount: f.number(1).label('Amount') }),
          }),
        )
        .section('Items'),
    }),
  );
  const items = [
    { type: 'a', amount: 1 },
    { type: 'b', amount: 2 },
  ];

  it('is disabled in the entries holding that variant while its condition fails, and only there', () => {
    form(resolved, { flag: false, items });
    const [a, b] = screen.getAllByRole('spinbutton', { name: /Amount/ });
    expect(a).toBeDisabled();
    expect(b).toBeEnabled();
  });

  it('is enabled in every entry while it holds', () => {
    form(resolved, { flag: true, items });
    for (const amount of screen.getAllByRole('spinbutton', { name: /Amount/ }))
      expect(amount).toBeEnabled();
  });
});

const gatedUnion = () =>
  f.union('type', {
    linear: f.object({ angle: f.number(0).label('Angle') }).enableIf({ path: 'editing' }),
    radial: f.object({ radius: f.number(1).label('Radius') }).showIf({ path: 'editing', is: true }),
  });

describe('a variant’s own condition, read across the section its flag was renested under', () => {
  const resolved = resolveConfigSchema(
    f.schema({
      editing: f.boolean(false).label('Editing').section('Editing'),
      fill: gatedUnion().section('Fill'),
      fills: f.list([], gatedUnion()).section('Fill'),
    }),
  );
  const radial = { type: 'radial', radius: 1 };
  const linear = { type: 'linear', angle: 0 };

  it('shows a variant’s fields while its showIf holds, at the top level and in a list’s entry', () => {
    form(resolved, { editing: true, fill: radial, fills: [radial] });
    expect(screen.getAllByRole('spinbutton', { name: /Radius/ })).toHaveLength(2);
  });

  it('hides them while it fails', () => {
    form(resolved, { editing: false, fill: radial, fills: [radial] });
    expect(screen.queryAllByRole('spinbutton', { name: /Radius/ })).toHaveLength(0);
  });

  it('enables a variant’s fields while its enableIf holds, and disables them while it fails', () => {
    form(resolved, { editing: true, fill: linear, fills: [linear] });
    for (const angle of screen.getAllByRole('spinbutton', { name: /Angle/ }))
      expect(angle).toBeEnabled();
    cleanup();
    form(resolved, { editing: false, fill: linear, fills: [linear] });
    const angles = screen.getAllByRole('spinbutton', { name: /Angle/ });
    expect(angles).toHaveLength(2);
    for (const angle of angles) expect(angle).toBeDisabled();
  });
});

describe('a variant whose enableIf reads its own field', () => {
  const resolved = resolveConfigSchema(
    f.schema({
      shape: f
        .union('type', {
          lit: f
            .object({ on: f.boolean(false).label('On'), size: f.number(1).label('Size') })
            .enableIf({ path: 'shape.on' }),
        })
        .section('Shape'),
      shapes: f
        .list(
          [],
          f.union('type', {
            lit: f
              .object({ on: f.boolean(false).label('On'), size: f.number(1).label('Size') })
              .enableIf({ from: 'item', path: 'on' }),
          }),
        )
        .section('Shape'),
    }),
  );

  it('leaves that field live while it disables the rest, at the top level and in a list’s entry', () => {
    const off = { type: 'lit', on: false, size: 1 };
    form(resolved, { shape: off, shapes: [off] });
    const sizes = screen.getAllByRole('spinbutton', { name: /Size/ });
    expect(sizes).toHaveLength(2);
    for (const size of sizes) expect(size).toBeDisabled();
    for (const on of screen.getAllByRole('checkbox', { name: /On/ })) expect(on).toBeEnabled();
  });
});
