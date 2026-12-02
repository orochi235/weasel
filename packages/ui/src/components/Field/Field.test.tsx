import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Field, fieldClasses } from './Field';
import { useFieldControl, type OwnFieldSemantics } from './fieldSemantics';

/** A control of a consumer's own, which reads its field through the hook. */
function Knob(props: OwnFieldSemantics) {
  return <div role="slider" aria-valuenow={3} tabIndex={0} {...useFieldControl(props)} />;
}

describe('Field', () => {
  it('renders children inside a stacked container by default', () => {
    const { container } = render(<Field><span>x</span></Field>);
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain(fieldClasses.root);
    expect(root.className).not.toContain(fieldClasses.row);
  });

  it('forwards a custom className', () => {
    const { container } = render(<Field className="extra"><span>x</span></Field>);
    expect((container.firstElementChild as HTMLElement).className).toContain('extra');
  });

  it('names a custom single control from its one label, and is no group', () => {
    render(<Field label="Gain"><Knob /></Field>);
    expect(screen.getByRole('slider')).toHaveAccessibleName('Gain');
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.getAllByText('Gain')).toHaveLength(1);
  });

  it('describes the control by its description and error, and marks it invalid', () => {
    render(<Field label="Gain" description="In decibels." error="Too loud."><Knob /></Field>);
    const knob = screen.getByRole('slider');
    expect(knob).toHaveAccessibleName('Gain');
    expect(knob).toHaveAccessibleDescription('In decibels. Too loud.');
    expect(knob).toHaveAttribute('aria-invalid', 'true');
  });

  it('hands its control an id, so a consumer can point at it', () => {
    render(<Field label="Gain"><Knob /></Field>);
    expect(screen.getByRole('slider').id).not.toBe('');
  });

  it('leaves a control that names itself its name, and describes it still', () => {
    render(<Field label="Gain" description="d" error="e"><Knob aria-label="Trim" /></Field>);
    const knob = screen.getByRole('slider');
    expect(knob).toHaveAccessibleName('Trim');
    expect(knob).toHaveAccessibleDescription('d e');
    expect(knob).toHaveAttribute('aria-invalid', 'true');
  });

  it('names a control whose own aria-label or aria-labelledby is empty from its label', () => {
    render(<Field label="Gain"><Knob aria-label="" /><Knob aria-labelledby="" /></Field>);
    for (const knob of screen.getAllByRole('slider')) expect(knob).toHaveAccessibleName('Gain');
  });

  it('treats a true slot as empty, as React draws it', () => {
    const { container } = render(<Field label="Gain" error={true} description={true}><Knob /></Field>);
    const knob = screen.getByRole('slider');
    expect(knob).not.toHaveAttribute('aria-invalid');
    expect(knob).not.toHaveAttribute('aria-describedby');
    expect(container.firstElementChild).not.toHaveAttribute('data-invalid');
  });

  it.each([null, false, ''])('draws no output, and no head without a label, for an empty one (%j)', (empty) => {
    const { container } = render(<Field output={empty}><Knob /></Field>);
    expect(container.querySelector('output')).toBeNull();
    expect(container.firstElementChild!.children).toHaveLength(1);
  });

  it.each([[[]], [[null, false, '']]])('reads an error or description of nothing to draw as none (%j)', (empty) => {
    const { container } = render(<Field label="Gain" error={empty} description={empty}><Knob /></Field>);
    const knob = screen.getByRole('slider');
    expect(knob).not.toHaveAttribute('aria-invalid');
    expect(knob).not.toHaveAttribute('aria-describedby');
    expect(container.firstElementChild).not.toHaveAttribute('data-invalid');
    expect(container.firstElementChild!.children).toHaveLength(2);
  });

  it('shows no error for an empty one', () => {
    render(<Field label="Gain" error=""><Knob /></Field>);
    expect(screen.getByRole('slider')).not.toHaveAttribute('aria-invalid');
  });

  it.each([null, false, ''])('draws no label or description for an empty one (%j)', (empty) => {
    const { container } = render(<Field orientation="row" label={empty} description={empty}><Knob /></Field>);
    const knob = screen.getByRole('slider');
    expect(knob).not.toHaveAttribute('aria-labelledby');
    expect(knob).not.toHaveAttribute('aria-describedby');
    expect(container.firstElementChild!.children).toHaveLength(1);
  });

  it("points its label at the control's id, so a click on it reaches the control", async () => {
    function Box() {
      return <input type="checkbox" {...useFieldControl()} />;
    }
    render(<Field orientation="row" label="Snap to grid"><Box /></Field>);
    await userEvent.click(screen.getByText('Snap to grid'));
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('focuses a control that is no labelable element from a click on its label', async () => {
    render(<Field label="Gain"><Knob /></Field>);
    await userEvent.click(screen.getByText('Gain'));
    expect(screen.getByRole('slider')).toHaveFocus();
  });

  it('focuses a button control from a click on its label, without pressing it', async () => {
    let presses = 0;
    function Trigger() {
      return <button type="button" onClick={() => presses++} {...useFieldControl()}>Pick</button>;
    }
    render(<Field label="Font"><Trigger /></Field>);
    await userEvent.click(screen.getByText('Font'));
    expect(screen.getByRole('button')).toHaveFocus();
    expect(presses).toBe(0);
  });

  describe('its label', () => {
    /** A text box of a consumer's own, which reads its field through the hook. */
    function Box(props: OwnFieldSemantics) {
      return <input {...useFieldControl(props)} />;
    }
    /** Every `for` in the document names an element there. */
    function expectNoDanglingFor(): void {
      for (const label of document.querySelectorAll('label[for]')) {
        expect(document.getElementById(label.getAttribute('for')!)).not.toBeNull();
      }
    }

    it("points at the id of a control that names itself, so a click focuses it", async () => {
      render(<Field label="Size"><Box id="w" aria-label="Width" /></Field>);
      expectNoDanglingFor();
      await userEvent.click(screen.getByText('Size'));
      expect(screen.getByRole('textbox')).toHaveFocus();
    });

    it('points at nothing when its control names itself and carries no id of the field', () => {
      render(<Field label="Size"><Box aria-label="Width" /><Box labeled /></Field>);
      expectNoDanglingFor();
      expect(screen.getByText('Size').tagName).toBe('SPAN');
    });

    it('stays on a control still claiming it when another lets go', () => {
      function Two({ second }: { second: boolean }) {
        return <Field label="Size"><Box id="a" />{second && <Box id="b" />}</Field>;
      }
      const { rerender } = render(<Two second />);
      expect(screen.getByText('Size')).toHaveAttribute('for', 'b');
      rerender(<Two second={false} />);
      expect(screen.getByText('Size')).toHaveAttribute('for', 'a');
    });
  });

  describe('group', () => {
    it('is a group named and described by the field, its members named by themselves', () => {
      render(
        <Field label="Position" description="From the page's corner." group>
          <Knob aria-label="X" />
          <Knob aria-label="Y" />
        </Field>,
      );
      const group = screen.getByRole('group', { name: 'Position' });
      expect(group).toHaveAccessibleDescription("From the page's corner.");
      expect(screen.getAllByRole('slider').map((k) => k.getAttribute('aria-label'))).toEqual(['X', 'Y']);
    });

    it('hands an unnamed member nothing', () => {
      render(<Field label="Position" group><Knob /></Field>);
      const knob = screen.getByRole('slider');
      expect(knob).not.toHaveAttribute('aria-labelledby');
      expect(knob).not.toHaveAttribute('id');
    });
  });

  it('shows the output on the label line, ahead of a stacked control', () => {
    const { container } = render(<Field label="Opacity" output="75%"><input aria-label="v" /></Field>);
    const out = container.querySelector('output')!;
    expect(out).toHaveTextContent('75%');
    expect(out.getAttribute('aria-live')).toBe('off');
    expect(out.compareDocumentPosition(screen.getByLabelText('v')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('puts the output after the control in a row', () => {
    const { container } = render(<Field orientation="row" label="Opacity" output="75%"><input aria-label="v" /></Field>);
    const root = container.firstElementChild!;
    expect(root.lastElementChild!.tagName).toBe('OUTPUT');
  });
});
