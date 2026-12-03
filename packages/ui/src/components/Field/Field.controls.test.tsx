import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { cloneElement, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { Checkbox } from '../Checkbox/Checkbox';
import { ComboBox } from '../ComboBox/ComboBox';
import { InlineRange } from '../InlineRange/InlineRange';
import { Input } from '../Input/Input';
import { NumberField } from '../NumberField/NumberField';
import { UnitField } from '../NumberField/UnitField';
import { SegmentedBar } from '../Segmented/SegmentedBar';
import { Select } from '../Select/Select';
import { Slider } from '../Slider';
import { Switch } from '../Switch/Switch';
import { TextArea } from '../TextArea/TextArea';
import { renderWithIcons } from '../../testing/withIcons';
import { Field } from './Field';

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
];
const none = (): void => {};

// Each control written with no name of its own: the field's one label names it.
const controls: Array<[string, () => ReactElement, () => HTMLElement]> = [
  ['Input', () => <Input />, () => screen.getByRole('textbox')],
  ['TextArea', () => <TextArea />, () => screen.getByRole('textbox')],
  ['NumberField', () => <NumberField />, () => screen.getByRole('textbox')],
  ['UnitField', () => <UnitField value={1} onChange={none} />, () => screen.getByRole('spinbutton')],
  ['ComboBox', () => <ComboBox options={OPTIONS} />, () => screen.getByRole('combobox')],
  ['Select', () => <Select options={OPTIONS} />, () => screen.getAllByRole('button')[0]!],
  ['Slider', () => <Slider min={0} max={10} thumbs={[{ value: 3 }]} onInput={none} />, () => screen.getByRole('slider')],
  ['Switch', () => <Switch />, () => screen.getByRole('switch')],
  ['Checkbox', () => <Checkbox />, () => screen.getByRole('checkbox')],
  ['InlineRange', () => <InlineRange value={3} onChange={none} />, () => screen.getByRole('slider')],
  ['SegmentedBar', () => <SegmentedBar items={OPTIONS} value="a" onChange={none} />, () => screen.getByRole('radiogroup')],
];

describe.each(controls)('%s in a Field', (_, make, control) => {
  it('is named by the field label, written once', () => {
    renderWithIcons(<Field label="Amount">{make()}</Field>);
    expect(control()).toHaveAccessibleName(expect.stringContaining('Amount'));
    expect(screen.getAllByText('Amount')).toHaveLength(1);
  });

  it('is described by the field description and error', () => {
    renderWithIcons(<Field label="Amount" description="Per item." error="Too many.">{make()}</Field>);
    expect(control()).toHaveAccessibleDescription(expect.stringContaining('Per item. Too many.'));
  });

  it('carries the id the field label points at', () => {
    renderWithIcons(<Field label="Amount">{make()}</Field>);
    const target = screen.getByText('Amount').getAttribute('for');
    expect(target).not.toBeNull();
    expect(document.getElementById(target!)).toBe(control());
  });
});

// The boxed controls taking `invalid`, each told it is valid by a binding that knows only its own error.
const boxed: Array<[string, () => ReactElement]> = [
  ['Input', () => <Input invalid={false} />],
  ['TextArea', () => <TextArea invalid={false} />],
  ['NumberField', () => <NumberField invalid={false} />],
  ['UnitField', () => <UnitField invalid={false} value={1} onChange={none} />],
  ['ComboBox', () => <ComboBox invalid={false} options={OPTIONS} />],
  ['Select', () => <Select invalid={false} options={OPTIONS} />],
];

describe.each(boxed)('%s with invalid={false} in a Field showing an error', (_, make) => {
  it('reads as invalid, as the field shows', () => {
    const { container } = renderWithIcons(<Field label="Amount" error="Too many.">{make()}</Field>);
    const root = container.firstElementChild!;
    expect([...root.querySelectorAll('[data-invalid]')].length).toBeGreaterThan(0);
  });
});

describe.each(boxed)('%s with invalid={false} and no field around it', (_, make) => {
  it('reads as valid over its own validation', () => {
    const { container } = renderWithIcons(cloneElement(make() as ReactElement<{ validate?: unknown; validationBehavior?: unknown }>, { validate: () => 'Never.', validationBehavior: 'aria' }));
    expect(container.querySelector('[data-invalid]')).toBeNull();
  });
});

describe('a control with a name of its own in a Field', () => {
  it('keeps it', () => {
    renderWithIcons(<Field label="Amount"><Input aria-label="Count" /></Field>);
    expect(screen.getByRole('textbox')).toHaveAccessibleName('Count');
  });

  it('keeps a SegmentedBar named by its own aria-label', () => {
    renderWithIcons(<Field label="Amount"><SegmentedBar aria-label="Policy" items={OPTIONS} value="a" onChange={none} /></Field>);
    expect(screen.getByRole('radiogroup')).toHaveAccessibleName('Policy');
  });

  it.each(boxed)('%s with an empty label of its own takes the field label', (name) => {
    const make = boxed.find(([n]) => n === name)![1];
    renderWithIcons(<Field label="Amount">{cloneElement(make() as ReactElement<{ label?: unknown; description?: unknown }>, { label: null, description: '' })}</Field>);
    expect(screen.getAllByText('Amount')).toHaveLength(1);
    const control = screen.queryByRole('textbox') ?? screen.queryByRole('spinbutton') ?? screen.queryByRole('combobox') ?? screen.getAllByRole('button')[0]!;
    expect(control).toHaveAccessibleName(expect.stringContaining('Amount'));
    expect(control).not.toHaveAttribute('aria-describedby');
  });

  it('keeps its own label', () => {
    renderWithIcons(<Field><NumberField label="Count" /></Field>);
    expect(screen.getByRole('textbox')).toHaveAccessibleName('Count');
  });
});

describe('a compound field', () => {
  it('names its group, and each member names itself', () => {
    renderWithIcons(
      <Field label="Size" group>
        <UnitField aria-label="Width" value={1} onChange={none} />
        <UnitField aria-label="Height" value={2} onChange={none} />
      </Field>,
    );
    expect(screen.getByRole('group', { name: 'Size' })).toBeInTheDocument();
    expect(screen.getAllByRole('spinbutton').map((el) => el.getAttribute('aria-label'))).toEqual(['Width', 'Height']);
  });

  it('reads as invalid itself, and marks its members invalid by neither name nor error', () => {
    renderWithIcons(
      <Field label="Size" error="Too wide." group>
        <UnitField aria-label="Width" value={1} onChange={none} />
      </Field>,
    );
    expect(screen.getByRole('group', { name: 'Size' })).toHaveAccessibleDescription('Too wide.');
    expect(screen.getByRole('group', { name: 'Size' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('spinbutton')).not.toHaveAttribute('aria-invalid');
  });
});

describe("a click on a Field's label", () => {
  it('focuses a control given an id of its own', async () => {
    renderWithIcons(<Field label="Amount"><Input id="amount" /></Field>);
    await userEvent.click(screen.getByText('Amount'));
    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  it.each([
    ['Slider', () => <Slider min={0} max={10} thumbs={[{ value: 3 }, { value: 6 }]} onInput={none} />],
    ['InlineRange', () => <InlineRange value={3} onChange={none} />],
  ])('focuses a %s, which is no labelable element', async (_, make) => {
    renderWithIcons(<Field label="Amount">{make()}</Field>);
    await userEvent.click(screen.getByText('Amount'));
    expect(screen.getAllByRole('slider')[0]).toHaveFocus();
  });

  it("focuses a Select's trigger without opening it", async () => {
    renderWithIcons(<Field label="Font"><Select options={OPTIONS} /></Field>);
    await userEvent.click(screen.getByText('Font'));
    expect(screen.getAllByRole('button')[0]).toHaveFocus();
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

describe('a control drawing its own label in a Field', () => {
  it("still takes the field's description and error", () => {
    renderWithIcons(<Field description="Required to continue." error="You must accept the terms."><Checkbox>Accept terms</Checkbox></Field>);
    const box = screen.getByRole('checkbox');
    expect(box).toHaveAccessibleName('Accept terms');
    expect(box).toHaveAccessibleDescription('Required to continue. You must accept the terms.');
    expect(box).toHaveAttribute('aria-invalid', 'true');
  });
});
