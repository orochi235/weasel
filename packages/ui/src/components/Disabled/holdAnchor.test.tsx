import type { ReactElement } from 'react';
import { act, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { BarPopover } from '../Bar';
import type { HoldProps } from '../Disabled';
import { NumberField } from '../NumberField';
import { PaintField } from '../PaintField';

// Each draws something after its control: a popover's anchor, with no theme host around to draw it elsewhere, or the
// input a form submits.
const CONTROLS: [string, 'button' | 'textbox', (own: HoldProps) => ReactElement][] = [
  ['BarPopover', 'button', (own) => <BarPopover label="Size" {...own}>body</BarPopover>],
  ['PaintField', 'button', (own) => <PaintField value={{ color: '#ff0000' }} onChange={() => {}} aria-label="Size" {...own} />],
  ['NumberField with a form name', 'textbox', (own) => <NumberField aria-label="Size" name="size" defaultValue={3} {...own} />],
];

it.each(CONTROLS)('%s shows its reason from the control itself, which a hold leaves mounted', (_, role, draw) => {
  const { rerender } = renderWithIcons(draw({}));
  const control = screen.getByRole(role, { name: /Size/ });
  rerender(draw({ disabled: true, disabledReason: 'Locked' }));
  expect(screen.getByRole(role, { name: /Size/ })).toBe(control);
  act(() => control.focus());
  expect(screen.getByRole('tooltip')).toHaveTextContent('Locked');
  rerender(draw({}));
  expect(screen.getByRole(role, { name: /Size/ })).toBe(control);
  expect(screen.queryByRole('tooltip')).toBeNull();
});

it('still submits a named number field', () => {
  const { container } = renderWithIcons(<form><NumberField aria-label="Size" name="size" defaultValue={3} /></form>);
  expect(new FormData(container.querySelector('form')!).get('size')).toBe('3');
});
