import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActionDisabledReason, type ActionsRegistry } from '@weasel-js/routing';
import {
  ActionsProvider,
  ActiveToolContextProvider,
  DepRegistryProvider,
  useActionsRegistry,
  useCommand,
  useGestureDispatcher,
} from '@weasel-js/routing/react';
import { Disabled } from '@weasel-js/ui/components/Disabled';
import { createToastQueue, ToastRegion } from '@weasel-js/ui/components/Toast';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requireAt } from '../testing/require';
import { ButtonsAndToggles } from './ButtonsAndToggles';
import { LabChrome } from './LabChrome';
import { OverlaysAndFeedback } from './OverlaysAndFeedback';
import { PanelsAndRows } from './PanelsAndRows';
import { ShapePanelCell } from './ShapePanelCell';
import { SliderCells } from './SliderCells';
import { ToolChrome } from './ToolChrome';

// Each cell shows its control in a small working state (`Specimen`'s doc): every control on it answers.

describe('specimen cells', () => {
  it('moves the Rings slider by a key step and keeps it there', () => {
    renderWithIcons(<ShapePanelCell />);
    fireEvent.click(screen.getByRole('button', { name: /Bevel/ }));
    const rings = screen.getByRole('slider', { name: /Rings/ }) as HTMLInputElement;
    // A key step as a browser delivers it: one input, then the change that ends it.
    fireEvent.input(rings, { target: { value: '33' } });
    fireEvent.change(rings);
    expect(Number(rings.value)).toBe(33);
  });

  it('cancels the JobProgress job from its Cancel button and starts it again', () => {
    renderWithIcons(<LabChrome />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start job' }));
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('hides the sidebar panel from its hide button and brings it back', () => {
    renderWithIcons(<PanelsAndRows />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide panel' }));
    expect(screen.queryByText('2 items selected')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show panel' }));
    expect(screen.getByText('2 items selected')).toBeInTheDocument();
  });

  it('docks the right sidebar after a main area, on the box edge it names', () => {
    renderWithIcons(<PanelsAndRows />);
    const sidebar = screen.getByRole('complementary', { name: 'Specimen sidebar' });
    expect(sidebar.previousElementSibling?.classList.contains('lk-specimen__box-main')).toBe(true);
  });

  it('names the momentary SegmentedBar toolbar', () => {
    renderWithIcons(<ButtonsAndToggles />);
    for (const bar of screen.getAllByRole('toolbar')) expect(bar).toHaveAccessibleName();
  });

  it('cancels an InlineRange drag on Escape, back to the width it started at', () => {
    renderWithIcons(<SliderCells />);
    const range = screen.getByLabelText<HTMLInputElement>('Width');
    const from = range.value;
    fireEvent.pointerDown(range, { pointerId: 1, button: 0 });
    fireEvent.input(range, { target: { value: String(Number(from) + 5) } });
    fireEvent.keyDown(range, { key: 'Escape' });
    expect(range.value).toBe(from);
  });
});

describe('each specimen control answers', () => {
  it('resolves the mixed checkbox to checked on its first press, and toggles it after', () => {
    renderWithIcons(<ButtonsAndToggles />);
    const mixed = screen.getByRole('checkbox', { name: 'Mixed' }) as HTMLInputElement;
    expect(mixed.indeterminate).toBe(true);
    fireEvent.click(mixed);
    expect(mixed.indeterminate).toBe(false);
    expect(mixed.checked).toBe(true);
    fireEvent.click(mixed);
    expect(mixed.indeterminate).toBe(false);
    expect(mixed.checked).toBe(false);
  });

  it('undoes and redoes a Text style change, each disabled with nothing to do', () => {
    renderWithIcons(<ButtonsAndToggles />);
    const history = within(screen.getByRole('toolbar', { name: 'History' }));
    const undo = history.getByRole('button', { name: 'Undo' });
    const redo = history.getByRole('button', { name: 'Redo' });
    const italic = within(screen.getByRole('group', { name: 'Text style' })).getByRole('button', {
      name: 'I',
    });
    expect(undo).toHaveAttribute('aria-disabled', 'true');
    expect(redo).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(italic);
    expect(italic).toHaveAttribute('aria-pressed', 'true');
    expect(undo).not.toHaveAttribute('aria-disabled');
    fireEvent.click(undo);
    expect(italic).toHaveAttribute('aria-pressed', 'false');
    expect(undo).toHaveAttribute('aria-disabled', 'true');
    expect(redo).not.toHaveAttribute('aria-disabled');
    fireEvent.click(redo);
    expect(italic).toHaveAttribute('aria-pressed', 'true');
    expect(redo).toHaveAttribute('aria-disabled', 'true');
  });

  it('shows which Add trial item was picked', () => {
    renderWithIcons(<ButtonsAndToggles />);
    fireEvent.click(screen.getByRole('button', { name: /Add trial/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Annotate' }));
    expect(screen.getByText('Added Annotate')).toBeInTheDocument();
  });

  it('reveals and hides the Shapes section the disclosure names', () => {
    renderWithIcons(<ButtonsAndToggles />);
    const toggle = screen.getByRole('button', { name: 'Shapes' });
    const section = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
    expect(section).not.toBeNull();
    expect(section).toBeVisible();
    fireEvent.click(toggle);
    expect(section).not.toBeVisible();
    fireEvent.click(toggle);
    expect(section).toBeVisible();
  });

  it('toggles Bold and Italic in the options bar, saying whether each is pressed', () => {
    renderWithIcons(<ToolChrome />);
    for (const name of ['Bold', 'Italic']) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveAttribute('aria-pressed', 'false');
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it("steps the My Trial bar's edits with Undo and Redo, and stores them with Save", () => {
    renderWithIcons(<LabChrome />);
    const bar = within(screen.getByRole('toolbar', { name: 'My Trial' }));
    const undo = bar.getByRole('button', { name: 'Undo' });
    const redo = bar.getByRole('button', { name: 'Redo' });
    const save = bar.getByRole('button', { name: 'Save' });
    expect(redo).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('1 edit, unsaved')).toBeInTheDocument();
    fireEvent.click(save);
    expect(screen.getByText('1 edit, saved')).toBeInTheDocument();
    expect(save).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(undo);
    expect(screen.getByText('0 edits, unsaved')).toBeInTheDocument();
    expect(undo).toHaveAttribute('aria-disabled', 'true');
    expect(redo).not.toHaveAttribute('aria-disabled');
    expect(save).not.toHaveAttribute('aria-disabled');
    fireEvent.click(redo);
    // Back at the edit that was saved.
    expect(screen.getByText('1 edit, saved')).toBeInTheDocument();
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(redo).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps focus on an Undo that ran out, with Redo an arrow key away, in both bars', () => {
    renderWithIcons(
      <>
        <ButtonsAndToggles />
        <LabChrome />
      </>,
    );
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Text style' })).getByRole('button', { name: 'I' }),
    );
    for (const name of ['History', 'My Trial']) {
      const bar = within(screen.getByRole('toolbar', { name }));
      const undo = bar.getByRole('button', { name: 'Undo' });
      undo.focus();
      fireEvent.click(undo);
      expect(undo).toHaveAttribute('aria-disabled', 'true');
      expect(undo).toHaveFocus();
      fireEvent.keyDown(undo, { key: 'ArrowRight' });
      expect(bar.getByRole('button', { name: 'Redo' })).toHaveFocus();
    }
  });

  it('shows which Button was pressed', () => {
    renderWithIcons(<ButtonsAndToggles />);
    for (const name of ['Save', 'Cancel', 'Ghost', 'Add']) {
      fireEvent.click(screen.getByRole('button', { name }));
      expect(screen.getByText(`Pressed ${name}`)).toBeInTheDocument();
    }
  });

  it('toggles the Callout from its button, which says so, and closes it on Escape there', async () => {
    const user = userEvent.setup();
    renderWithIcons(<OverlaysAndFeedback />);
    const button = screen.getByRole('button', { name: 'Callout' });
    const expectOpen = (open: boolean) => {
      expect(button).toHaveAttribute('aria-expanded', String(open));
      expect(screen.queryAllByText('Neutral guidance.')).toHaveLength(open ? 1 : 0);
    };
    act(() => button.focus());
    expectOpen(false);
    await user.keyboard('{Enter}');
    expectOpen(true);
    await user.keyboard('{Enter}');
    expectOpen(false);
    await user.keyboard('{Enter}');
    await user.keyboard('{Escape}');
    expectOpen(false);
  });
});

describe('focus after a control replaces itself', () => {
  /** A keyboard press: focus on the control, then Enter's click. */
  const pressByKey = (el: HTMLElement) => {
    el.focus();
    fireEvent.click(el);
  };

  it("hands focus between the job's Cancel and Start job", () => {
    renderWithIcons(<LabChrome />);
    pressByKey(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Start job' })).toHaveFocus();
    pressByKey(screen.getByRole('button', { name: 'Start job' }));
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('hands focus between Hide panel and Show panel', () => {
    renderWithIcons(<PanelsAndRows />);
    pressByKey(screen.getByRole('button', { name: 'Hide panel' }));
    expect(screen.getByRole('button', { name: 'Show panel' })).toHaveFocus();
    pressByKey(screen.getByRole('button', { name: 'Show panel' }));
    expect(screen.getByRole('button', { name: 'Hide panel' })).toHaveFocus();
  });

  it('leaves focus alone when the pressed control did not hold it', () => {
    renderWithIcons(<LabChrome />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Start job' })).not.toHaveFocus();
  });

  it('hands focus over inside a shadow root', () => {
    const shadow = document.body.appendChild(document.createElement('div'));
    const container = shadow
      .attachShadow({ mode: 'open' })
      .appendChild(document.createElement('div'));
    renderWithIcons(
      <>
        <LabChrome />
        <PanelsAndRows />
      </>,
      { container },
    );
    const inside = within(container);
    const active = () => (container.getRootNode() as ShadowRoot).activeElement;
    pressByKey(inside.getByRole('button', { name: 'Cancel' }));
    expect(active()).toBe(inside.getByRole('button', { name: 'Start job' }));
    pressByKey(inside.getByRole('button', { name: 'Hide panel' }));
    expect(active()).toBe(inside.getByRole('button', { name: 'Show panel' }));
    cleanup();
    shadow.remove();
  });
});

describe('the tool palette', () => {
  const tool = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
  const isActive = (el: HTMLElement) =>
    el.getAttribute('aria-current') === 'true' || el.getAttribute('aria-pressed') === 'true';

  it('selects each tool by the key it prints, with focus in the palette', () => {
    renderWithIcons(<ToolChrome />);
    tool('select').focus();
    for (const [key, name] of [
      ['r', 'rect'],
      ['e', 'ellipse'],
      ['s', 'select'],
    ] as const) {
      const taken = !fireEvent.keyDown(document.activeElement as HTMLElement, { key });
      expect(taken).toBe(true);
      expect(isActive(tool(name))).toBe(true);
    }
  });

  it('leaves a key pressed outside it, or with a modifier, alone', () => {
    renderWithIcons(<ToolChrome />);
    fireEvent.keyDown(document.body, { key: 'r' });
    expect(isActive(tool('select'))).toBe(true);
    tool('select').focus();
    fireEvent.keyDown(tool('select'), { key: 'r', metaKey: true });
    fireEvent.keyDown(tool('select'), { key: 'r', repeat: true });
    expect(isActive(tool('select'))).toBe(true);
  });

  it('leaves a key alone while a scope around it is disabled, from when that turns on', () => {
    const page = (when: boolean) => (
      <Disabled when={when} reason="Locked">
        <ToolChrome />
      </Disabled>
    );
    const { rerender } = renderWithIcons(page(false));
    tool('select').focus();
    rerender(page(true));
    expect(tool('select')).toHaveFocus();
    expect(fireEvent.keyDown(tool('select'), { key: 'r' })).toBe(true);
    expect(isActive(tool('select'))).toBe(true);
    rerender(page(false));
    fireEvent.keyDown(tool('select'), { key: 'r' });
    expect(isActive(tool('rect'))).toBe(true);
  });
});

describe('the resize handle cell', () => {
  const width = () => screen.getByText(/^\d+px$/).textContent;
  const handle = () => screen.getByRole('separator', { name: 'Resize' });
  const dragLeft = () => {
    fireEvent.pointerDown(handle(), { button: 0, pointerId: 1, clientX: 500 });
    fireEvent.pointerMove(handle(), { pointerId: 1, clientX: 460 });
    fireEvent.pointerUp(handle(), { pointerId: 1, clientX: 460 });
  };

  it('grows the pane after it as the handle moves toward it, left to right', () => {
    renderWithIcons(<ToolChrome />);
    fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
    expect(width()).toBe('161px');
    dragLeft();
    expect(width()).toBe('201px');
  });

  it('shrinks the pane after it as the handle moves toward it, right to left', () => {
    renderWithIcons(
      <div dir="rtl">
        <ToolChrome />
      </div>,
    );
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(width()).toBe('161px');
    dragLeft();
    expect(width()).toBe('121px');
  });

  it('follows a direction set after mount', async () => {
    const { container } = renderWithIcons(<ToolChrome />);
    await act(async () => {
      container.setAttribute('dir', 'rtl');
    });
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(width()).toBe('161px');
  });
});

function Refused() {
  const registry = useActionsRegistry() as ActionsRegistry;
  useCommand('edit.duplicate', 'Duplicate', () => {}, {
    keys: { kind: 'key', key: 'd' },
    enabled: () => ActionDisabledReason.SelectionRequired,
  });
  useGestureDispatcher({
    canvasRef: { current: null },
    actions: registry,
    entriesById: new Map(),
    channels: { contextMenu: false, ingest: false },
    keyboard: 'page',
  });
  return null;
}

describe('the specimen toast demo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('keeps one Saved toast however often Toast is pressed, and none once it is dismissed', () => {
    renderWithIcons(<OverlaysAndFeedback />);
    for (let i = 0; i < 6; i++) fireEvent.click(screen.getByRole('button', { name: 'Toast' }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getAllByText('Saved')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Dismiss|Close/ }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('leaves a refused command to the host app region', () => {
    renderWithIcons(
      <DepRegistryProvider>
        <ActionsProvider>
          <ActiveToolContextProvider>
            <Refused />
            <ToastRegion queue={createToastQueue()} className="lk-test-host" />
            <OverlaysAndFeedback />
          </ActiveToolContextProvider>
        </ActionsProvider>
      </DepRegistryProvider>,
    );
    fireEvent.keyDown(document.body, { key: 'd' });
    act(() => {
      vi.advanceTimersByTime(1);
    });
    const told = screen.getAllByText('Selection required');
    expect(told).toHaveLength(1);
    expect(requireAt(told, 0).closest('.lk-test-host')).not.toBeNull();
  });
});
