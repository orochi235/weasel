import { act, fireEvent, render, screen } from '@testing-library/react';
import { createElement, type DOMAttributes, type ReactElement } from 'react';
import type { FocusableElement } from 'react-aria-components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../Button';
import { Focusable } from './Focusable';
import { Tooltip, TooltipTrigger } from './Tooltip';

/** The console calls react-aria's dev check makes about a `<Focusable>` child.
 *  Spied, not silenced: they still print. */
function focusableWarnings(spy: ReturnType<typeof vi.spyOn>): unknown[][] {
  return spy.mock.calls.filter((args: unknown[]) => String(args[0]).includes('<Focusable>'));
}

/** A child that forwards no ref. */
const Plain = () => <span>Save</span>;

describe('Focusable', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  afterEach(() => warn.mockRestore());

  it('does not call a native button mounted hidden unfocusable', () => {
    warn = vi.spyOn(console, 'warn');
    render(
      <div hidden>
        <Button tooltip="Save the document">Save</Button>
      </div>,
    );
    expect(focusableWarnings(warn)).toEqual([]);
  });

  it('does not call a native button under display: none unfocusable', () => {
    warn = vi.spyOn(console, 'warn');
    render(
      <div className="collapsed">
        <style>{'.collapsed { display: none; }'}</style>
        <Button tooltip="Save the document">Save</Button>
      </div>,
    );
    expect(focusableWarnings(warn)).toEqual([]);
  });

  it('still warns about a child with no interactive role', () => {
    warn = vi.spyOn(console, 'warn');
    render(
      <TooltipTrigger>
        <Focusable>
          <span>Save</span>
        </Focusable>
        <Tooltip>Save the document</Tooltip>
      </TooltipTrigger>,
    );
    expect(focusableWarnings(warn)).toEqual([['<Focusable> child must have an interactive ARIA role.']]);
  });

  it.each([
    // A trigger takes focus, which a meter or progress bar does only with a tabIndex.
    ['meter', createElement('meter', { tabIndex: 0, value: 0.5 })],
    ['progress', createElement('progress', { tabIndex: 0, value: 0.5 })],
  ])('takes a native %s, whose role is implicit', (_, el) => {
    warn = vi.spyOn(console, 'warn');
    render(
      <TooltipTrigger>
        <Focusable>{el}</Focusable>
        <Tooltip>Half full</Tooltip>
      </TooltipTrigger>,
    );
    expect(focusableWarnings(warn)).toEqual([]);
  });

  it('checks a new child that replaces the first', () => {
    warn = vi.spyOn(console, 'warn');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const at = (child: ReactElement<DOMAttributes<FocusableElement>, string>) => (
      <TooltipTrigger>
        <Focusable>{child}</Focusable>
        <Tooltip>Save the document</Tooltip>
      </TooltipTrigger>
    );
    const { rerender } = render(at(<button type="button">Save</button>));
    rerender(at(<Plain /> as unknown as ReactElement<DOMAttributes<FocusableElement>, string>));
    expect(focusableWarnings(error)).toEqual([['<Focusable> child must forward its ref to a DOM element.']]);
    error.mockRestore();
  });

  it('makes a button a tooltip trigger once it is shown', () => {
    warn = vi.spyOn(console, 'warn');
    const { container } = render(
      <div hidden>
        <TooltipTrigger>
          <Focusable>
            <button type="button">Save</button>
          </Focusable>
          <Tooltip>Save the document</Tooltip>
        </TooltipTrigger>
      </div>,
    );
    container.querySelector('div')!.hidden = false;
    const btn = screen.getByRole('button');
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => btn.focus());
    expect(screen.getByRole('tooltip').textContent).toContain('Save the document');
  });
});
