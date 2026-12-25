import '@weasel-js/theme/tokens.css';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { Focusable, Tooltip, TooltipTrigger } from '@weasel-js/ui/components/Tooltip';

// A real key press: a native dispatch runs microtasks between listeners, where React can close the tooltip and take
// its listeners down before the dispatch is over. fireEvent cannot reproduce that.

afterEach(cleanup);

test("an app's own document-level stop on Escape holds while an uncontrolled tooltip is open", async () => {
  const heard = vi.fn();
  render(
    <>
      <TooltipTrigger defaultOpen>
        <Focusable><button type="button">Save</button></Focusable>
        <Tooltip>Save the document</Tooltip>
      </TooltipTrigger>
      <input data-testid="editor" onKeyDown={(e) => heard(e.key)} />
    </>,
  );
  expect(await screen.findByRole('tooltip')).toBeTruthy();
  const stopEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') e.stopPropagation(); };
  document.addEventListener('keydown', stopEscape, true);
  try {
    act(() => screen.getByTestId('editor').focus());
    expect(screen.getByRole('tooltip')).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(heard).not.toHaveBeenCalledWith('Escape');
  } finally {
    document.removeEventListener('keydown', stopEscape, true);
  }
});

test('Escape in an editor still reaches it, closing an uncontrolled tooltip on the way', async () => {
  const heard = vi.fn();
  render(
    <>
      <TooltipTrigger defaultOpen>
        <Focusable><button type="button">Save</button></Focusable>
        <Tooltip>Save the document</Tooltip>
      </TooltipTrigger>
      <input data-testid="editor" onKeyDown={(e) => heard(e.key)} />
    </>,
  );
  expect(await screen.findByRole('tooltip')).toBeTruthy();
  act(() => screen.getByTestId('editor').focus());
  expect(screen.getByRole('tooltip')).toBeTruthy();
  await userEvent.keyboard('{Escape}');
  expect(heard).toHaveBeenCalledWith('Escape');
  await expect.poll(() => screen.queryByRole('tooltip')).toBeNull();
});
