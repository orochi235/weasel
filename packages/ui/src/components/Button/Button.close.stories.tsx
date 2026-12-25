import type { Meta, StoryObj } from '@weasel-js/forge';
import { useRef, useState } from 'react';
import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { useRemovedRowFocus } from '../../useRemovedRowFocus';
import s from './Button.close.stories.module.css';

interface CloseArgs {
  'aria-label': string;
  tooltip?: string;
  disabled?: boolean;
  disabledReason?: string;
}

function ClosePreset(args: CloseArgs) {
  return <Button {...CLOSE_BUTTON_PROPS} {...args} />;
}

const meta: Meta<typeof ClosePreset> = {
  title: 'ui/Button',
  component: ClosePreset,
  args: { 'aria-label': 'Close' },
};
export default meta;

type Story = StoryObj<typeof ClosePreset>;

/** `<Button {...CLOSE_BUTTON_PROPS} aria-label="Close" />`. */
export const Close: Story = {};

export const CloseWithTooltip: Story = {
  args: { 'aria-label': 'Hide panel', tooltip: 'Hide panel' },
};

export const CloseDisabled: Story = {
  args: { disabled: true },
};

/** A disabled close button given a reason keeps its tooltip, which reads it. */
export const CloseDisabledWithReason: Story = {
  args: { disabled: true, disabledReason: 'A document needs one layer at least' },
};

/** Removing rows from a list, the way `ListEditor` and `LayerList` use it. Removing the focused row hands focus to the
 *  next row's remove button (`useRemovedRowFocus`), and the last one to the list itself. */
export const CloseRemovingRows: Story = {
  render: () => {
    function Wrap() {
      const [rows, setRows] = useState(['Glow', 'Drop shadow', 'Blur']);
      const list = useRef<HTMLUListElement>(null);
      const { rowRef } = useRemovedRowFocus<HTMLLIElement>(
        rows.map((id) => ({ id })),
        (id, els) => els.get(id)?.querySelector('button')?.focus(),
      );
      const remove = (r: string) => {
        const rest = rows.filter((x) => x !== r);
        // The heir is a row, and with none left the list keeps focus from dropping to the page.
        if (rest.length === 0 && list.current?.contains(document.activeElement)) list.current.focus();
        setRows(rest);
      };
      return (
        <ul ref={list} className={s.rows} tabIndex={-1} aria-label="Effects">
          {rows.map((r) => (
            <li key={r} ref={rowRef(r)}>
              <span>{r}</span>
              <Button {...CLOSE_BUTTON_PROPS} aria-label={`Remove ${r}`} onClick={() => remove(r)} />
            </li>
          ))}
        </ul>
      );
    }
    return <Wrap />;
  },
};
