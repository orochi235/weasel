import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AxisDefs, ThemeDefinition, Varying } from '@weasel-js/theme';
import type { SemanticRule } from '@weasel-js/theme/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { ruleSearch, type Where } from '../theme/ruleSearch';
import type { SemanticRowView } from '../theme/semantics';
import { SemanticDrawer, type Shelved } from './SemanticDrawer';

const axes = {
  mode: { values: { dark: {}, light: {} }, default: 'dark' },
  density: { values: { comfortable: {}, compact: {} }, default: 'comfortable' },
} as unknown as AxisDefs;
const row: SemanticRowView = { name: 'x', summary: '', pinned: false, ownPin: false, cells: [], worst: null };

type Ramps = Readonly<Record<string, Varying<readonly string[]>>>;
/** The search the layer hands the drawer, over a theme of these ramps whose one semantic is `rule`. */
const searchOf = (rule: Varying<SemanticRule>, ramps: Ramps = {}) => (where: Where) => {
  const entries = Object.entries(ramps).map(([name, steps]) => [name, { kind: 'lightness', steps, hue: 0, lightness: [0.95, 0.15] }]);
  const draft = { name: 't', axes, ramps: Object.fromEntries(entries), semantics: { x: rule } } as unknown as ThemeDefinition;
  return ruleSearch({ draft, lookup: () => undefined, chain: draft, name: 'x', rule, where });
};

const type = (text: string) => {
  const field = screen.getByRole('textbox', { name: 'Value' });
  fireEvent.change(field, { target: { value: text } });
  fireEvent.blur(field);
};

function renderDrawer(rule: Varying<SemanticRule>, ramps: Ramps = {}) {
  const onRule = vi.fn();
  const props = { name: 'x', row, modes: ['dark'], axes, issues: [], onRule, onRevert: vi.fn(), onClose: vi.fn() };
  const drawer = (shown: Varying<SemanticRule>) => {
    const shelf = (onRule.mock.calls.at(-1)?.[2] ?? []) as readonly Shelved[];
    return <SemanticDrawer {...props} search={searchOf(shown, ramps)} shelf={shelf} rule={shown} />;
  };
  const view = renderWithIcons(drawer(rule));
  const rerender = (next: Varying<SemanticRule>) => view.rerender(drawer(next));
  return { onRule, rerender };
}

describe('<SemanticDrawer>', () => {
  afterEach(cleanup);

  it('keeps a numeric literal a number when it is edited', () => {
    const { onRule } = renderDrawer({ value: 0.5, type: 'number' } as SemanticRule);
    type('0.6');
    expect(onRule.mock.calls.at(-1)![0]).toEqual({ value: 0.6, type: 'number' });
  });

  it('keeps an untyped number literal a number when its field is cleared', () => {
    const { onRule, rerender } = renderDrawer({ value: 4 } as SemanticRule);
    type('');
    const cleared = onRule.mock.calls.at(-1)?.[0] ?? { value: 4 };
    expect(cleared).toEqual({ value: 4 });
    rerender(cleared);
    type('8');
    expect(onRule.mock.calls.at(-1)![0]).toEqual({ value: 8 });
  });

  it('shows a cubic-bezier literal as CSS writes it and keeps it four numbers when edited', () => {
    const { onRule } = renderDrawer({ value: [0.32, 0, 0.67, 0], type: 'cubicBezier' } as SemanticRule);
    const field = screen.getByRole('textbox', { name: 'Value' });
    expect(field).toHaveValue('cubic-bezier(0.32, 0, 0.67, 0)');
    type('cubic-bezier(0.32, 0, 0.67, 0.1)');
    expect(onRule.mock.calls.at(-1)![0]).toEqual({ value: [0.32, 0, 0.67, 0.1], type: 'cubicBezier' });
  });

  it('turns Varies by off while editing a branch the rule lacks, keeping a branch it has', async () => {
    const dark = { value: 'a' } as SemanticRule;
    const { onRule } = renderDrawer({ by: 'mode', dark } as Varying<SemanticRule>);
    await userEvent.click(screen.getByRole('radio', { name: 'light' }));
    expect(screen.getByText(/has no light branch/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Varies by mode' }));
    expect(onRule.mock.calls.at(-1)?.[0]).toEqual(dark);
  });

  it('restores the variation, axis and other branches alike, when Varies by is turned off and on again', async () => {
    const comfortable = { value: 'a' } as SemanticRule;
    const compact = { value: 'b' } as SemanticRule;
    const { onRule, rerender } = renderDrawer({ by: 'density', comfortable, compact } as Varying<SemanticRule>);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Varies by density' }));
    expect(onRule.mock.calls.at(-1)![0]).toEqual(comfortable);
    rerender({ value: 'c' } as SemanticRule);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Varies by density' }));
    expect(onRule.mock.calls.at(-1)![0]).toEqual({ by: 'density', comfortable: { value: 'c' }, compact });
  });

  it('turns off and on again a variation whose branch itself varies, losing nothing', async () => {
    const density = { by: 'density', comfortable: { value: 'a' }, compact: { value: 'b' } } as Varying<SemanticRule>;
    const original = { by: 'mode', light: { value: 'l' }, dark: density } as Varying<SemanticRule>;
    const { onRule, rerender } = renderDrawer(original);
    const toggle = async (label: string) => {
      await userEvent.click(screen.getByRole('checkbox', { name: label }));
      const next = onRule.mock.calls.at(-1)![0] as Varying<SemanticRule>;
      rerender(next);
      return next;
    };
    expect(await toggle('Varies by mode')).toEqual(density);
    expect(screen.getByRole('checkbox', { name: 'Varies by density' })).toBeChecked();
    expect(await toggle('Varies by density')).toEqual({ value: 'a' });
    expect(await toggle('Varies by density')).toEqual(density);
    expect(await toggle('Varies by mode')).toEqual(original);
  });

  it('edits a branch of the rule again after Varies by is turned off and on', () => {
    const comfortable = { value: 'a' } as SemanticRule;
    const { onRule, rerender } = renderDrawer({ by: 'density', comfortable, compact: { value: 'b' } } as Varying<SemanticRule>);
    rerender(comfortable);
    rerender({ by: 'mode', dark: comfortable, light: comfortable } as Varying<SemanticRule>);
    expect(screen.queryByText(/has no comfortable branch/)).not.toBeInTheDocument();
    type('c');
    expect(onRule.mock.calls.at(-1)![0]).toEqual({ by: 'mode', dark: { value: 'c' }, light: comfortable });
  });

  it('keeps a step that varies by axis when the ramp changes, moving only a step the new ramp lacks', async () => {
    const ramps = { gray: ['100', '200', '300'], tint: ['200', '400'] };
    const { onRule } = renderDrawer({ ramp: 'gray', step: { by: 'density', comfortable: '200', compact: '300' } } as SemanticRule, ramps);
    await userEvent.click(screen.getByRole('button', { name: /Ramp$/ }));
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'tint' }));
    expect(onRule.mock.calls.at(-1)![0]).toEqual({ ramp: 'tint', step: { by: 'density', comfortable: '200', compact: '200' } });
  });

  it('writes a whole offset for a fraction typed, and keeps the field', () => {
    const { onRule, rerender } = renderDrawer({ from: 'gray-100', offset: 1, dir: 'away' } as SemanticRule, { gray: ['100', '200', '300'] });
    const field = screen.getByRole('spinbutton', { name: 'Offset' });
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: '1.5' } });
    fireEvent.blur(field);
    const next = onRule.mock.calls.at(-1)![0] as SemanticRule;
    expect(next).toMatchObject({ offset: 2 });
    rerender(next);
    expect(screen.getByRole('spinbutton', { name: 'Offset' })).toHaveValue('2');
  });

  it('disables a ramp the rule lands on no step of, wherever it applies', async () => {
    const split = { by: 'mode', light: ['a'], dark: ['b'] } as Varying<readonly string[]>;
    renderDrawer({ ramp: 'gray', step: '100' } as SemanticRule, { gray: ['100'], split });
    await userEvent.click(screen.getByRole('button', { name: /Ramp$/ }));
    expect(within(screen.getByRole('listbox')).getByRole('option', { name: /^split/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('disables a rule kind with nothing to point at, rather than writing another', async () => {
    renderDrawer({ ramp: 'gray', step: '100' } as SemanticRule, { gray: ['100'] });
    await userEvent.click(screen.getByRole('button', { name: /Rule$/ }));
    const list = within(screen.getByRole('listbox'));
    for (const kind of ['Offset', 'Contrast']) expect(list.getByRole('option', { name: kind })).toHaveAttribute('aria-disabled', 'true');
    expect(list.getByRole('option', { name: 'Reference' })).not.toHaveAttribute('aria-disabled');
  });

  it('keeps a plain step the new ramp also has', async () => {
    const { onRule } = renderDrawer({ ramp: 'gray', step: '400' } as SemanticRule, { gray: ['100', '400'], tint: ['200', '400'] });
    await userEvent.click(screen.getByRole('button', { name: /Ramp$/ }));
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'tint' }));
    expect(onRule.mock.calls.at(-1)![0]).toEqual({ ramp: 'tint', step: '400' });
  });

  it('offers the steps the ramp declares in the branch being edited, and the step the rule holds', async () => {
    const onRule = vi.fn();
    const ramps = { gray: { by: 'mode', light: ['500', '700'], dark: ['500', '300'] } } as Ramps;
    const light = { ramp: 'gray', step: '900' } as SemanticRule;
    const rule = { by: 'mode', light, dark: { ramp: 'gray', step: '500' } } as Varying<SemanticRule>;
    const props = { name: 'x', row, modes: ['dark'], axes, search: searchOf(rule, ramps), issues: [], shelf: [], onRule, onRevert: vi.fn(), onClose: vi.fn() };
    renderWithIcons(<SemanticDrawer {...props} rule={rule} />);
    await userEvent.click(screen.getByRole('radio', { name: 'light' }));
    await userEvent.click(screen.getByRole('button', { name: /Step$/ }));
    const names = within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent);
    expect(names).toEqual(['500', '700', '900']);
  });

  it('shows a dash for what the rule produced under a pin with no rule beneath it', () => {
    const cell = { mode: 'dark', hex: '#ffffff', step: undefined, produced: undefined, pin: '#ffffff', checks: [] };
    const props = { name: 'x', modes: ['dark'], axes, search: searchOf({ value: '#ffffff' }), issues: [], shelf: [], onRule: vi.fn(), onRevert: vi.fn(), onClose: vi.fn() };
    renderWithIcons(<SemanticDrawer {...props} rule={{ value: '#ffffff' } as SemanticRule} row={{ ...row, cells: [cell] }} />);
    const cells = within(screen.getByRole('row', { name: /^dark/ })).getAllByRole('cell');
    expect(cells[0]).toHaveTextContent('—');
  });
});
