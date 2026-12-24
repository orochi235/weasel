import type { ReactElement } from 'react';
import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { arcShape } from '@weasel-js/geom';
import { Along } from '../Along';
import { BarPopover } from '../Bar';
import { ComboBox } from '../ComboBox';
import type { HoldProps } from '../Disabled';
import { Input } from '../Input';
import { NumberField } from '../NumberField';
import { PaintField } from '../PaintField';
import { Radio, RadioGroup } from '../RadioGroup';
import { Select } from '../Select';
import { Switch } from '../Switch';
import { TextArea } from '../TextArea';

const ARC = arcShape({ center: { x: 200, y: 200 }, radius: 100, start: 270, end: 90 });
const OPTIONS = [{ value: 'a', label: 'A' }];
const NAME = { 'aria-label': 'Size' };
const radios = (own: HoldProps) => <RadioGroup {...NAME} {...own}><Radio value="a">A</Radio></RadioGroup>;

/** Each React Aria wrapper, by the role of what says how it is held. */
const WRAPPERS: [string, string, (own: HoldProps) => ReactElement][] = [
  ['Input', 'textbox', (own) => <Input {...NAME} {...own} />],
  ['TextArea', 'textbox', (own) => <TextArea {...NAME} {...own} />],
  ['NumberField', 'textbox', (own) => <NumberField {...NAME} {...own} />],
  ['ComboBox', 'combobox', (own) => <ComboBox {...NAME} options={OPTIONS} {...own} />],
  ['Switch', 'switch', (own) => <Switch {...NAME} {...own} />],
  ['RadioGroup', 'radiogroup', radios],
  ['RadioGroup on a curve', 'radiogroup', (own) => <Along shape={ARC}>{radios(own)}</Along>],
  ['Select', 'button', (own) => <Select {...NAME} options={OPTIONS} {...own} />],
  ['PaintField', 'button', (own) => <PaintField {...NAME} value={{ color: '#ff0000' }} onChange={() => {}} {...own} />],
  ['BarPopover', 'button', (own) => <BarPopover label="Size" {...own}>body</BarPopover>],
];

it.each(WRAPPERS)('%s says it is disabled when held for a reason, and not when read-only', (_, role, draw) => {
  const reason = { disabled: true, disabledReason: 'Locked' };
  const { rerender } = renderWithIcons(draw(reason));
  const held = () => screen.getByRole(role, { name: /Size/ });
  expect(held()).toHaveAttribute('aria-disabled', 'true');
  expect(held()).not.toBeDisabled();
  rerender(draw({ readOnly: true, readOnlyReason: 'Shared' }));
  expect(held()).not.toHaveAttribute('aria-disabled');
  rerender(draw(reason));
  rerender(draw({ disabled: true }));
  const isDisabled = () => held().matches(':disabled') || held().getAttribute('aria-disabled') === 'true';
  expect(isDisabled()).toBe(true);
  rerender(draw(reason));
  expect(held()).toHaveAttribute('aria-disabled', 'true');
  rerender(draw({}));
  expect(isDisabled()).toBe(false);
});
