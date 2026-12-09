import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Button } from '../Button';
import { Focusable } from './Focusable';
import { TooltipTrigger, Tooltip } from './Tooltip';

function Subject(props: { placement?: 'top' | 'bottom' | 'left' | 'right'; children?: ReactNode }) {
  return (
    <TooltipTrigger>
      <Focusable>
        <button type="button">Save</button>
      </Focusable>
      <Tooltip placement={props.placement}>{props.children ?? 'Save the document'}</Tooltip>
    </TooltipTrigger>
  );
}

/** Enter keyboard modality, then focus — RAC only opens tooltips on focus-visible. */
function keyboardFocus(el: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' });
  act(() => el.focus());
}

describe('Tooltip', () => {
  it('shows on keyboard focus and links via aria-describedby', () => {
    render(<Subject />);
    const btn = screen.getByRole('button');
    expect(screen.queryByRole('tooltip')).toBeNull();
    keyboardFocus(btn);
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toContain('Save the document');
    expect(btn.getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('takes the kit Button as a trigger under Focusable', () => {
    render(
      <TooltipTrigger>
        <Focusable><Button>Save</Button></Focusable>
        <Tooltip>Save the document</Tooltip>
      </TooltipTrigger>,
    );
    const btn = screen.getByRole('button');
    keyboardFocus(btn);
    expect(btn.getAttribute('aria-describedby')).toBe(screen.getByRole('tooltip').id);
  });

  it('closes a tooltip opened from the keyboard once its trigger is disabled', () => {
    const at = (disabled: boolean) => (
      <TooltipTrigger isDisabled={disabled}>
        <Focusable><button type="button">Save</button></Focusable>
        <Tooltip>Save the document</Tooltip>
      </TooltipTrigger>
    );
    const { rerender } = render(at(false));
    keyboardFocus(screen.getByRole('button'));
    expect(screen.getByRole('tooltip')).toBeTruthy();
    rerender(at(true));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('warns that an open given to a Tooltip inside a trigger bypasses the trigger', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <TooltipTrigger>
        <Focusable><button type="button">Save</button></Focusable>
        <Tooltip open>Save the document</Tooltip>
      </TooltipTrigger>,
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Give them to the TooltipTrigger'));
    warn.mockRestore();
  });

  it('hides on blur', () => {
    render(<Subject />);
    const btn = screen.getByRole('button');
    keyboardFocus(btn);
    expect(screen.getByRole('tooltip')).toBeTruthy();
    act(() => btn.blur());
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('renders the arrow svg', () => {
    render(<Subject />);
    keyboardFocus(screen.getByRole('button'));
    const tip = screen.getByRole('tooltip');
    expect(tip.querySelector('svg')).toBeTruthy();
  });

  it('applies the requested placement', () => {
    render(<Subject placement="right" />);
    keyboardFocus(screen.getByRole('button'));
    expect(screen.getByRole('tooltip').getAttribute('data-placement')).toBe('right');
  });

  it('draws a string child as inline markdown', () => {
    render(<Subject>{'Sets `fill` on **every** stop, see [the docs](https://example.com).'}</Subject>);
    keyboardFocus(screen.getByRole('button'));
    const tip = screen.getByRole('tooltip');
    expect(tip.querySelector('code')?.textContent).toBe('fill');
    expect(tip.querySelector('strong')?.textContent).toBe('every');
    expect(tip.querySelector('a')).toBeNull();
    expect(tip.textContent).toBe('Sets fill on every stop, see the docs.');
  });

  it('draws each string among several children as inline markdown, and leaves an element alone', () => {
    render(
      <Subject>
        {'Reads `auto`'}
        <span data-testid="kept">`raw`</span>
      </Subject>,
    );
    keyboardFocus(screen.getByRole('button'));
    const tip = screen.getByRole('tooltip');
    expect(tip.querySelector('code')?.textContent).toBe('auto');
    expect(screen.getByTestId('kept').textContent).toBe('`raw`');
  });

  it('reads markdown spanning an interpolated value as one piece', () => {
    const name = 'fill';
    const count = 3;
    render(<Subject>Sets **{name}** on {count} stops</Subject>);
    keyboardFocus(screen.getByRole('button'));
    const tip = screen.getByRole('tooltip');
    expect(tip.querySelector('strong')?.textContent).toBe('fill');
    expect(tip.textContent).toBe('Sets fill on 3 stops');
  });

  it("lets an Escape pressed elsewhere through to its target, closing an open tooltip on the way", () => {
    const onOpenChange = vi.fn();
    const onEditorKey = vi.fn();
    render(
      <>
        <TooltipTrigger open onOpenChange={onOpenChange}>
          <Focusable><button type="button">Save</button></Focusable>
          <Tooltip>Save the document</Tooltip>
        </TooltipTrigger>
        <div contentEditable suppressContentEditableWarning data-testid="editor" onKeyDown={(e) => onEditorKey(e.key)} />
      </>,
    );
    const editor = screen.getByTestId('editor');
    act(() => editor.focus());
    fireEvent.keyDown(editor, { key: 'Escape' });
    expect(onEditorKey).toHaveBeenCalledWith('Escape');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('lets an Escape pressed elsewhere through while a tooltip opened by default shows', () => {
    const onEditorKey = vi.fn();
    render(
      <>
        <TooltipTrigger defaultOpen>
          <Focusable><button type="button">Save</button></Focusable>
          <Tooltip>Save the document</Tooltip>
        </TooltipTrigger>
        <div contentEditable suppressContentEditableWarning data-testid="editor" onKeyDown={(e) => onEditorKey(e.key)} />
      </>,
    );
    const editor = screen.getByTestId('editor');
    act(() => editor.focus());
    fireEvent.keyDown(editor, { key: 'Escape' });
    expect(onEditorKey).toHaveBeenCalledWith('Escape');
  });

  it('leaves a stop the Escape meets where it was pressed in force', () => {
    const onWindowKey = vi.fn();
    window.addEventListener('keydown', onWindowKey);
    try {
      render(
        <>
          <TooltipTrigger open>
            <Focusable><button type="button">Save</button></Focusable>
            <Tooltip>Save the document</Tooltip>
          </TooltipTrigger>
          <input data-testid="field" onKeyDown={(e) => e.stopPropagation()} />
        </>,
      );
      const field = screen.getByTestId('field');
      act(() => field.focus());
      fireEvent.keyDown(field, { key: 'Escape' });
      expect(onWindowKey).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', onWindowKey);
    }
  });

  it("keeps an Escape pressed on the tooltip's own trigger for the tooltip", () => {
    const onDocumentKey = vi.fn();
    document.addEventListener('keydown', onDocumentKey);
    try {
      render(<Subject />);
      const btn = screen.getByRole('button');
      keyboardFocus(btn);
      expect(screen.getByRole('tooltip')).toBeTruthy();
      fireEvent.keyDown(btn, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(onDocumentKey.mock.calls.filter(([e]) => (e as KeyboardEvent).key === 'Escape')).toHaveLength(0);
    } finally {
      document.removeEventListener('keydown', onDocumentKey);
    }
  });

  it('keeps every Escape for the tooltip with keepEscape, wherever focus is', () => {
    const onEditorKey = vi.fn();
    render(
      <>
        <TooltipTrigger open keepEscape>
          <Focusable><button type="button">Save</button></Focusable>
          <Tooltip>Save the document</Tooltip>
        </TooltipTrigger>
        <input data-testid="field" onKeyDown={(e) => onEditorKey(e.key)} />
      </>,
    );
    const field = screen.getByTestId('field');
    act(() => field.focus());
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(onEditorKey).not.toHaveBeenCalled();
  });
});
