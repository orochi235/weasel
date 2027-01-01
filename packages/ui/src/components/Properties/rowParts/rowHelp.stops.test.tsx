import { useRef, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { FOCUS_DELAY, useRowHelp } from './rowHelp';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** A row whose own part (a reset) shares the cue's parent, with `children` as its control and `after` past it. */
function Row({ children, inner }: { children?: ReactNode; inner?: boolean }) {
  const cue = useRef<HTMLSpanElement>(null);
  const help = useRowHelp(cue, '.row', inner ? 'inner-help' : 'help');
  return (
    <div className="row">
      <span>
        <span ref={cue} />
        <button type="button">{inner ? 'Inner reset' : 'Reset'}</button>
      </span>
      {children}
      {help.open && <span role="note">{inner ? 'inner help' : 'help'}</span>}
    </div>
  );
}

const flush = () => act(async () => {});
const settle = () => act(() => { vi.advanceTimersByTime(FOCUS_DELAY); });
const describes = (el: HTMLElement, id = 'help') =>
  (el.getAttribute('aria-describedby') ?? '').split(/\s+/).includes(id);

describe('useRowHelp picks the tab stop', () => {
  it('describes the input past a disabled button, and follows which one is disabled', async () => {
    const view = (buttonOff: boolean) => (
      <Row>
        <button type="button" disabled={buttonOff}>Pick</button>
        <input aria-label="Field" disabled={!buttonOff} />
      </Row>
    );
    const { rerender } = render(view(true));
    const pick = screen.getByRole('button', { name: 'Pick' });
    const field = screen.getByRole('textbox', { name: 'Field' });
    expect(describes(field)).toBe(true);
    expect(describes(pick)).toBe(false);
    rerender(view(false));
    await flush();
    expect(describes(pick)).toBe(true);
    expect(describes(field)).toBe(false);
  });

  it('treats a control in a disabled fieldset as no tab stop', () => {
    render(
      <Row>
        <fieldset disabled><input aria-label="Locked" /></fieldset>
        <input aria-label="Open" />
      </Row>,
    );
    expect(describes(screen.getByRole('textbox', { name: 'Open' }))).toBe(true);
    expect(describes(screen.getByRole('textbox', { name: 'Locked' }))).toBe(false);
  });

  it('keeps an aria-disabled control eligible, since the kit keeps it focusable', () => {
    render(
      <Row>
        <button type="button" aria-disabled="true">Pick</button>
        <input aria-label="Field" />
      </Row>,
    );
    expect(describes(screen.getByRole('button', { name: 'Pick' }))).toBe(true);
  });

  it('moves the description when tabIndex alone moves the tab stop, and takes it off the old one', async () => {
    const view = (firstStops: boolean) => (
      <Row>
        <input aria-label="A" tabIndex={firstStops ? 0 : -1} />
        <input aria-label="B" tabIndex={firstStops ? -1 : 0} />
      </Row>
    );
    const { rerender } = render(view(true));
    const a = screen.getByRole('textbox', { name: 'A' });
    const b = screen.getByRole('textbox', { name: 'B' });
    expect(describes(a)).toBe(true);
    rerender(view(false));
    await flush();
    expect(describes(b)).toBe(true);
    expect(describes(a)).toBe(false);
  });

  it('falls back to the first control when none is a tab stop', () => {
    render(
      <Row>
        <input aria-label="A" tabIndex={-1} />
        <input aria-label="B" disabled />
      </Row>,
    );
    expect(describes(screen.getByRole('textbox', { name: 'A' }))).toBe(true);
  });
});

describe('useRowHelp closes when focus leaves what the row serves', () => {
  for (const waited of [true, false]) {
    const when = waited ? 'open' : 'still waiting';
    it(`closes help ${when} when focus moves from the field to the row's reset`, () => {
      vi.useFakeTimers();
      render(<Row><input aria-label="Field" /></Row>);
      act(() => screen.getByRole('textbox', { name: 'Field' }).focus());
      if (waited) {
        settle();
        expect(screen.getByRole('note')).toHaveTextContent('help');
      }
      act(() => screen.getByRole('button', { name: 'Reset' }).focus());
      settle();
      expect(screen.queryByRole('note')).toBeNull();
    });

    it(`closes the outer help ${when} when focus moves into a nested row's field`, () => {
      vi.useFakeTimers();
      render(
        <Row>
          <input aria-label="Outer" />
          <Row inner><input aria-label="Inner" /></Row>
        </Row>,
      );
      act(() => screen.getByRole('textbox', { name: 'Outer' }).focus());
      if (waited) {
        settle();
        expect(screen.getByRole('note')).toHaveTextContent('help');
      }
      act(() => screen.getByRole('textbox', { name: 'Inner' }).focus());
      settle();
      expect(screen.getAllByRole('note').map((n) => n.textContent)).toEqual(['inner help']);
    });
  }

  it('keeps help open moving between two controls the row serves', () => {
    vi.useFakeTimers();
    render(<Row><input aria-label="A" /><input aria-label="B" /></Row>);
    act(() => screen.getByRole('textbox', { name: 'A' }).focus());
    settle();
    act(() => screen.getByRole('textbox', { name: 'B' }).focus());
    expect(screen.getByRole('note')).toBeInTheDocument();
  });
});


it('describes the visible link and falls back to a readout when the controls leave', async () => {
  const view = (hidden: boolean) => (
    <Row>
      <div hidden={hidden}><input aria-label="Field" /></div>
      <a href="#target">Jump</a>
      <output data-readout="">Value</output>
    </Row>
  );
  const { rerender } = render(view(false));
  expect(describes(screen.getByRole('textbox'))).toBe(true);
  rerender(view(true));
  await flush();
  expect(describes(screen.getByRole('link'))).toBe(true);
  rerender(<Row><output data-readout="">Value</output></Row>);
  await flush();
  expect(describes(screen.getByRole('status'))).toBe(true);
});

it.each([false, true])('dismisses focus help when its focused control is removed (open: %s)', async (open) => {
  vi.useFakeTimers();
  const { rerender } = render(<Row><input /></Row>);
  act(() => screen.getByRole('textbox').focus());
  if (open) settle();
  rerender(<Row />);
  await flush();
  settle();
  expect(screen.queryByRole('note')).toBeNull();
});
