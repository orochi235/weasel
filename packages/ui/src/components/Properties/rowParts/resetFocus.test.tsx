import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { type PrefLeaf, prefIsAtReset } from '@weasel-js/prefs';
import { StrictMode, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../../testing/withIcons';
import { LabeledRow } from '../../PanelCells/LabeledRow';
import { PropertyField } from '../PropertyField';
import { PropertyPanel } from '../panel/PropertyPanel';
import { RowScope } from './rowScope';

const WIDTH = { kind: 'number', name: 'Width', description: '', default: 8 } as PrefLeaf;

/** A panel over one number whose owner offers a reset while it differs from its default, an undo, and a way to drop
 *  the row whole. The row can be auto, so its label is a button too. */
function Panel({ start = 20 }: { start?: number }) {
  const [width, setWidth] = useState(start);
  const [row, setRow] = useState(true);
  const atReset = prefIsAtReset(WIDTH, { auto: undefined, value: width });
  return (
    <>
      <PropertyPanel title="Shape">
        {row && (
          <RowScope onReset={atReset ? undefined : () => setWidth(8)} onAutoChange={() => {}}>
            <PropertyField kind="number" label="Width" value={width} onChange={setWidth} />
          </RowScope>
        )}
        <PropertyField kind="string" label="Name" value="box" onChange={() => {}} />
      </PropertyPanel>
      <button type="button" onClick={() => setWidth(8)}>Undo</button>
      <button type="button" onClick={() => setRow(false)}>Drop</button>
    </>
  );
}

const reset = () => screen.queryByRole('button', { name: 'Reset Width' });
const width = () => screen.getByRole('spinbutton', { name: 'Width' });
/** Long enough for a focus move, which waits out the commit in a microtask. */
const settled = () => act(async () => {});

describe('a PropertyPanel row whose reset goes away', () => {
  it('offers none once the value is typed back to its default, or an undo puts it back', () => {
    renderWithIcons(<Panel />);
    const type = (text: string) => {
      fireEvent.change(width(), { target: { value: text } });
      fireEvent.blur(width());
    };
    expect(reset()).not.toBeNull();
    type('8');
    expect(reset()).toBeNull();
    type('9');
    expect(reset()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(reset()).toBeNull();
  });

  it.each([
    ['its own press', () => fireEvent.click(reset()!)],
    ['its own key', () => fireEvent.keyDown(reset()!, { key: 'Enter' })],
    ['an undo', () => fireEvent.click(screen.getByRole('button', { name: 'Undo' }))],
  ])('leaves focus on the control, not the auto toggle, when %s takes it away', async (_, take) => {
    renderWithIcons(<StrictMode><Panel /></StrictMode>);
    act(() => reset()!.focus());
    take();
    expect(reset()).toBeNull();
    await waitFor(() => expect(width()).toHaveFocus());
  });

  it('leaves focus alone when something else holds it', async () => {
    renderWithIcons(<Panel />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    act(() => name.focus());
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await settled();
    expect(name).toHaveFocus();
  });

  it('moves focus into no other row when its own goes whole', async () => {
    renderWithIcons(<Panel />);
    act(() => reset()!.focus());
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));
    await settled();
    expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveFocus();
  });

  it('does the same in a selection panel row', async () => {
    const row = (onReset?: () => void) => (
      <RowScope onReset={onReset}>
        <LabeledRow label="Fill" marked={false} attrs={{}}><input aria-label="Fill" /></LabeledRow>
      </RowScope>
    );
    const { rerender } = renderWithIcons(row(() => {}));
    act(() => screen.getByRole('button', { name: 'Reset Fill' }).focus());
    rerender(row());
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Fill' })).toHaveFocus());
  });
});
