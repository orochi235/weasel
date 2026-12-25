import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ButtonTooltip, tooltipContent } from './buttonTooltip';
import { Focusable } from './Focusable';
import { Tooltip, TooltipTrigger } from './Tooltip';

/** What a tooltip of `content` reads. */
const read = (content: ReactNode) => {
  const { unmount } = render(
    <TooltipTrigger defaultOpen><Focusable><button type="button">x</button></Focusable><Tooltip>{content}</Tooltip></TooltipTrigger>,
  );
  const text = screen.getByRole('tooltip').textContent;
  unmount();
  return text;
};

describe('tooltipContent', () => {
  it('names the shortcut after ariaLabel, else a string label', () => {
    expect(read(tooltipContent({ ariaLabel: 'Bold', label: 'B', shortcut: '⌘B' }))).toBe('Bold (⌘B)');
  });

  it('names the shortcut after a string label, and alone after any other label', () => {
    expect(read(tooltipContent({ label: 'Undo', shortcut: '⌘Z' }))).toBe('Undo (⌘Z)');
  });

  it('gives the shortcut alone for a label that is not a string', () => {
    expect(read(tooltipContent({ label: <svg />, shortcut: '⌘Z' }))).toBe('⌘Z');
  });

  it('lets tooltip override the default, and gives nothing without either field', () => {
    expect(tooltipContent({ ariaLabel: 'Bold', shortcut: '⌘B', tooltip: 'Heavier' })).toBe('Heavier');
    expect(tooltipContent({ ariaLabel: 'Bold', label: 'B' })).toBeUndefined();
  });

  it('reads a description in place of the name, shortcut after it', () => {
    expect(read(tooltipContent({ ariaLabel: 'Bold', description: 'Make it heavier', shortcut: '⌘B' }))).toBe('Make it heavier (⌘B)');
    expect(tooltipContent({ description: 'Make it heavier' })).toBe('Make it heavier');
    expect(tooltipContent({ description: '' })).toBeUndefined();
    expect(tooltipContent({ description: 'Heavier', tooltip: 'Override' })).toBe('Override');
  });

  it('reads a name and a shortcut as written, though they look like markdown', () => {
    expect(read(tooltipContent({ ariaLabel: '[draft](backup)', shortcut: '*' }))).toBe('[draft](backup) (*)');
  });

  it('reads a name beside a reason as written', () => {
    expect(read(tooltipContent({ ariaLabel: '*layer*', reason: 'Locked' }))).toBe('*layer*: Locked');
  });

  it('still reads a description as markdown beside a shortcut', () => {
    expect(read(tooltipContent({ description: 'Save *all*', shortcut: '`' }))).toBe('Save all (`)');
  });
});

describe('ButtonTooltip', () => {
  it('reads its name as markdown and its reason as written', () => {
    render(
      <ButtonTooltip tip={{ label: 'Save', description: 'Save *all*' }} disabled disabledReason="Expected * in the `file` name*">
        <button type="button">Save</button>
      </ButtonTooltip>,
    );
    act(() => { screen.getByRole('button').focus(); });
    expect(screen.getByRole('tooltip').textContent).toBe('Save all: Expected * in the `file` name*');
    expect(screen.getByRole('button')).toHaveAttribute('aria-description', 'Expected * in the `file` name*');
  });

  it('keeps a focused button, and its focus, when a reason first gives it a tooltip', () => {
    const at = (disabled: boolean) => (
      <ButtonTooltip tip={{ label: 'Save' }} disabled={disabled} disabledReason="Saving…">
        <button type="button">Save</button>
      </ButtonTooltip>
    );
    const { rerender } = render(at(false));
    const button = screen.getByRole('button', { name: 'Save' });
    button.focus();
    rerender(at(true));
    expect(screen.getByRole('button', { name: 'Save' })).toBe(button);
    expect(document.activeElement).toBe(button);
  });

  it('leaves a button held for a reason undraggable, as a natively disabled one is', () => {
    const onDragStart = vi.fn();
    render(
      <ButtonTooltip tip={{ label: 'Rect' }} disabled disabledReason="Locked">
        <button type="button" draggable onDragStart={onDragStart}>Rect</button>
      </ButtonTooltip>,
    );
    const button = screen.getByRole('button', { name: 'Rect' });
    expect(button.getAttribute('draggable')).toBeNull();
    fireEvent.dragStart(button);
    expect(onDragStart).not.toHaveBeenCalled();
  });

  it('runs no capture-phase press handler on a button held for a reason', () => {
    const onClickCapture = vi.fn();
    const onPointerDownCapture = vi.fn();
    render(
      <ButtonTooltip tip={{ label: 'Save' }} disabled disabledReason="Saving…">
        <button type="button" onClickCapture={onClickCapture} onPointerDownCapture={onPointerDownCapture}>Save</button>
      </ButtonTooltip>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    fireEvent.pointerDown(button);
    fireEvent.click(button);
    expect(onPointerDownCapture).not.toHaveBeenCalled();
    expect(onClickCapture).not.toHaveBeenCalled();
  });

  it('runs no touch handler on a button held for a reason', () => {
    const onTouchStart = vi.fn();
    const onTouchEndCapture = vi.fn();
    render(
      <ButtonTooltip tip={{ label: 'Save' }} disabled disabledReason="Saving…">
        <button type="button" onTouchStart={onTouchStart} onTouchEndCapture={onTouchEndCapture}>Save</button>
      </ButtonTooltip>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    fireEvent.touchStart(button);
    fireEvent.touchEnd(button);
    expect(onTouchStart).not.toHaveBeenCalled();
    expect(onTouchEndCapture).not.toHaveBeenCalled();
  });
});
