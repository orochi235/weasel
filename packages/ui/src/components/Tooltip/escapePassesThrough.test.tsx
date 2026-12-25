import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Focusable } from './Focusable';
import { TooltipTrigger, Tooltip } from './Tooltip';

const editorKeys = vi.fn();
const Editor = () => <input data-testid="editor" onKeyDown={(e) => editorKeys(e.key)} />;

function pressEscapeInEditor(): void {
  const editor = screen.getByTestId('editor');
  act(() => editor.focus());
  fireEvent.keyDown(editor, { key: 'Escape' });
}

describe('an Escape pressed away from an open tooltip', () => {
  it("leaves an app's own document-level stop in force", () => {
    editorKeys.mockClear();
    const stopAtDocument = (e: KeyboardEvent) => { if (e.key === 'Escape') e.stopPropagation(); };
    document.addEventListener('keydown', stopAtDocument, true);
    try {
      render(
        <>
          <TooltipTrigger open>
            <Focusable><button type="button">Save</button></Focusable>
            <Tooltip>Save the document</Tooltip>
          </TooltipTrigger>
          <Editor />
        </>,
      );
      pressEscapeInEditor();
      expect(editorKeys).not.toHaveBeenCalled();
    } finally {
      document.removeEventListener('keydown', stopAtDocument, true);
    }
  });

  it('leaves another open keepEscape tooltip holding the Escape', () => {
    editorKeys.mockClear();
    const tips = (both: boolean) => (
      <>
        <TooltipTrigger open keepEscape>
          <Focusable><button type="button">Help</button></Focusable>
          <Tooltip>About this field</Tooltip>
        </TooltipTrigger>
        {both && (
          <TooltipTrigger open>
            <Focusable><button type="button">Save</button></Focusable>
            <Tooltip>Save the document</Tooltip>
          </TooltipTrigger>
        )}
        <Editor />
      </>
    );
    const { rerender } = render(tips(false));
    rerender(tips(true));
    pressEscapeInEditor();
    expect(editorKeys).not.toHaveBeenCalled();
  });

  it('still reaches the editor with only an ordinary tooltip open', () => {
    editorKeys.mockClear();
    render(
      <>
        <TooltipTrigger open>
          <Focusable><button type="button">Save</button></Focusable>
          <Tooltip>Save the document</Tooltip>
        </TooltipTrigger>
        <Editor />
      </>,
    );
    pressEscapeInEditor();
    expect(editorKeys).toHaveBeenCalledWith('Escape');
  });

  it('reaches a control another tooltip describes, as help of its own', () => {
    editorKeys.mockClear();
    render(
      <>
        <TooltipTrigger open>
          <Focusable><button type="button">Save</button></Focusable>
          <Tooltip>Save the document</Tooltip>
        </TooltipTrigger>
        <input data-testid="editor" aria-describedby="help" onKeyDown={(e) => editorKeys(e.key)} />
        <div role="tooltip" id="help">Type a name</div>
      </>,
    );
    pressEscapeInEditor();
    expect(editorKeys).toHaveBeenCalledWith('Escape');
  });

  it('reaches a control that shares the open tooltip\'s description but is not its trigger', () => {
    editorKeys.mockClear();
    render(
      <>
        <TooltipTrigger open>
          <Focusable><button type="button">Save</button></Focusable>
          <Tooltip>Save the document</Tooltip>
        </TooltipTrigger>
        <Editor />
      </>,
    );
    const tooltipId = screen.getByRole('tooltip').id;
    expect(tooltipId).not.toBe('');
    screen.getByTestId('editor').setAttribute('aria-describedby', tooltipId);
    pressEscapeInEditor();
    expect(editorKeys).toHaveBeenCalledWith('Escape');
  });
});

it('restores the native stop after two open tooltips handle Escape', () => {
  render(
    <>
      <TooltipTrigger open>
        <Focusable><button type="button">Save</button></Focusable>
        <Tooltip>Save the document</Tooltip>
      </TooltipTrigger>
      <TooltipTrigger open>
        <Focusable><button type="button">Print</button></Focusable>
        <Tooltip>Print the document</Tooltip>
      </TooltipTrigger>
      <Editor />
    </>,
  );
  const editor = screen.getByTestId('editor');
  act(() => editor.focus());
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
  const stop = event.stopPropagation;
  fireEvent(editor, event);
  expect(event.stopPropagation).toBe(stop);
});
