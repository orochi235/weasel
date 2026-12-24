import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

/** The keys the headings named `names` fold under, in order. */
function keysOf(schema: ReturnType<typeof f.schema>, names: readonly string[]) {
  const onCollapse = vi.fn();
  render(
    <ControlPanel
      schema={resolveConfigSchema(schema, [])}
      config={schema.defaults() as Record<string, unknown>}
      setConfig={() => {}}
      onCollapse={onCollapse}
    />,
  );
  for (const name of names) fireEvent.click(screen.getByRole('button', { name }));
  return onCollapse.mock.calls.map(([key]) => key);
}

describe('<ControlPanel> fold keys of names holding a `#`', () => {
  it('keeps two sections apart whose path and label join alike', () => {
    const keys = keysOf(
      f.schema({
        'Advanced#Layout': f.group({ a: f.number(1).section('Grid') }).label('One'),
        Advanced: f.group({ b: f.number(1).section('Layout#Grid') }).label('Two'),
      }),
      ['Grid', 'Layout#Grid'],
    );
    expect(keys).toEqual(['Advanced%23Layout#Grid', 'Advanced#Layout%23Grid']);
  });

  it('keeps a group apart from a section of another group', () => {
    const keys = keysOf(
      f.schema({
        'a#b': f.group({ x: f.number(1) }).label('Group'),
        a: f.group({ y: f.number(1).section('b') }).label('Holder'),
      }),
      ['Group', 'b'],
    );
    expect(keys).toEqual(['a%23b', 'a#b']);
  });

  it('keeps a name that spells the escape apart from the one it escapes', () => {
    const keys = keysOf(
      f.schema({
        'a%23b': f.group({ x: f.number(1) }).label('One'),
        'a#b': f.group({ y: f.number(1) }).label('Two'),
      }),
      ['One', 'Two'],
    );
    expect(new Set(keys).size).toBe(2);
  });
});
