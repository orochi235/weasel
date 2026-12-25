import type { Meta, StoryObj } from '@weasel-js/forge';
import { useId, useState, type KeyboardEvent } from 'react';
import { Button } from '@weasel-js/ui/components/Button';
import { rovingTarget } from '@weasel-js/ui';
import s from './Button.native.stories.module.css';

const meta: Meta<typeof Button> = {
  title: 'ui/Button',
  component: Button,
};
export default meta;

type Story = StoryObj<typeof Button>;

/** A custom disclosure: `aria-expanded` and `aria-controls` pass through to the `<button>`. */
export const DisclosureTrigger: Story = {
  render: () => {
    function Section() {
      const [open, setOpen] = useState(false);
      const details = useId();
      return (
        <div className={s.stack}>
          <Button variant="ghost" aria-expanded={open} aria-controls={details} onClick={() => setOpen(!open)}>
            {open ? 'Hide details' : 'Show details'}
          </Button>
          <div id={details} hidden={!open}>The panel the button controls.</div>
        </div>
      );
    }
    return <Section />;
  },
};

const ALIGN = ['Left', 'Center', 'Right'];

/** Members of a toolbar with a roving tab stop, which follows focus: `tabIndex`, `onFocus`, and `onKeyDown` pass through. */
export const RovingToolbar: Story = {
  render: () => {
    function Toolbar() {
      const [stop, setStop] = useState(0);
      // rovingTarget picks the destination (wrapping, Home and End, Left and Right swapped in right-to-left text).
      const rove = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
        const toolbar = e.currentTarget.parentElement;
        const dir = toolbar && getComputedStyle(toolbar).direction === 'rtl' ? 'rtl' : 'ltr';
        const next = rovingTarget(i, e.key, ALIGN.map(() => true), 'horizontal', dir);
        if (next === null) return;
        e.preventDefault();
        (toolbar?.children[next] as HTMLElement | undefined)?.focus();
      };
      return (
        <div role="toolbar" aria-label="Align" className={s.row}>
          {ALIGN.map((name, i) => (
            <Button key={name} size="sm" tabIndex={i === stop ? 0 : -1} onFocus={() => setStop(i)} onKeyDown={rove(i)}>{name}</Button>
          ))}
        </div>
      );
    }
    return <Toolbar />;
  },
};

/** A submitter outside its form: `form`, `name`, and `value` pass through. */
export const FormSubmitter: Story = {
  render: () => {
    function Order() {
      const [sent, setSent] = useState<string>('nothing yet');
      const order = useId();
      return (
        <div className={s.stack}>
          <form
            id={order}
            onSubmit={(e) => {
              e.preventDefault();
              const by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
              setSent(`${by?.name}=${by?.value}`);
            }}
          />
          <div className={s.row}>
            <Button type="submit" form={order} name="intent" value="save">Save</Button>
            <Button type="submit" form={order} name="intent" value="discard" variant="ghost">Discard</Button>
          </div>
          <span>Submitted: {sent}</span>
        </div>
      );
    }
    return <Order />;
  },
};
