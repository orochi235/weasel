import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { pageName } from '@weasel-js/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PageTabs, type PageTabsProps } from './PageTabs';

const css = readFileSync(resolve(__dirname, 'PageTabs.module.css'), 'utf8');
const rule = (sel: string): string | undefined => css.split(`${sel} {`)[1]?.split('}')[0]?.trim();

const PAGES = [{ id: 'a', name: 'Cover' }, { id: 'b' }, { id: 'c' }];

function setup(props: Partial<PageTabsProps<{ id: string; name?: string }>> = {}) {
  const handlers = {
    onSelect: vi.fn(), onRename: vi.fn(), onMove: vi.fn(), onAdd: vi.fn(), onTabContextMenu: vi.fn(),
  };
  const view = render(<PageTabs aria-label="Pages" pages={PAGES} current="a" labelOf={pageName} {...handlers} {...props} />);
  const list = screen.getByRole('tablist');
  list.setPointerCapture = vi.fn();
  list.releasePointerCapture = vi.fn();
  return { ...handlers, view };
}

const tab = (name: string) => screen.getByRole('tab', { name });
/** The panel name is set right after the list changes, a microtask on. */
const settled = () => act(async () => {});
const press = (el: HTMLElement) => {
  fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: 5, clientY: 5 });
  fireEvent.pointerUp(document, { pointerId: 1, button: 0, clientX: 5, clientY: 5 });
  fireEvent.click(el);
};

describe('PageTabs', () => {
  it('names no panel by default, since it draws none', async () => {
    setup();
    await settled();
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('aria-controls'))).toEqual([null, null, null]);
  });

  it('names panelId on the lit tab alone, and moves it with the lit tab', async () => {
    const { view, ...handlers } = setup({ panelId: 'canvas' });
    await settled();
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('aria-controls'))).toEqual(['canvas', null, null]);
    view.rerender(<PageTabs aria-label="Pages" pages={PAGES} current="c" panelId="canvas" labelOf={pageName} {...handlers} />);
    await settled();
    expect(screen.getAllByRole('tab').map((t) => t.getAttribute('aria-controls'))).toEqual([null, null, 'canvas']);
  });

  it('labels each page by its name, or its place when it has none, and lights the current one', () => {
    setup({ current: 'b' });
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Cover', 'Page 2', 'Page 3']);
    expect(tab('Page 2').getAttribute('aria-selected')).toBe('true');
    expect(tab('Cover').getAttribute('aria-selected')).toBe('false');
  });

  it('lights no tab when no page is current, without selecting one itself', () => {
    const { onSelect } = setup({ current: null });
    expect(screen.getAllByRole('tab').every((t) => t.getAttribute('aria-selected') === 'false')).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('reports Enter or Space on the lit tab, which selects nothing new', () => {
    const { onSelect } = setup();
    fireEvent.keyDown(tab('Cover'), { key: 'Enter' });
    fireEvent.keyDown(tab('Cover'), { key: ' ' });
    expect(onSelect.mock.calls).toEqual([['a'], ['a']]);
  });

  it('reports a held Enter on the lit tab once, not once per auto-repeat', () => {
    const { onSelect } = setup();
    fireEvent.keyDown(tab('Cover'), { key: 'Enter' });
    fireEvent.keyDown(tab('Cover'), { key: 'Enter', repeat: true });
    fireEvent.keyDown(tab('Cover'), { key: 'Enter', repeat: true });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('reports a press on a tab, the lit one included, once per press', () => {
    const { onSelect } = setup();
    press(tab('Cover'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenLastCalledWith('a');
  });

  it('renames on a double press: Enter commits and Escape cancels', () => {
    const { onRename } = setup();
    press(tab('Page 2'));
    press(tab('Page 2'));
    const field = screen.getByLabelText('Page name');
    fireEvent.change(field, { target: { value: 'Body' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onRename).toHaveBeenCalledWith('b', 'Body');
    expect(screen.queryByLabelText('Page name')).toBeNull();

    press(tab('Page 3'));
    press(tab('Page 3'));
    fireEvent.keyDown(screen.getByLabelText('Page name'), { key: 'Escape' });
    expect(onRename).toHaveBeenCalledTimes(1);
  });

  it('keeps the Enter that ends a rename from submitting a form around the strip', () => {
    const onRename = vi.fn();
    render(
      <form>
        <PageTabs aria-label="Pages" pages={PAGES} current="a" labelOf={pageName} onSelect={vi.fn()} onRename={onRename} />
      </form>,
    );
    press(tab('Page 2'));
    press(tab('Page 2'));
    const field = screen.getByLabelText('Page name');
    fireEvent.change(field, { target: { value: 'Body' } });
    // A prevented keydown is what stops the browser's implicit submission, which jsdom does not run.
    expect(fireEvent.keyDown(field, { key: 'Enter' })).toBe(false);
    expect(onRename).toHaveBeenCalledWith('b', 'Body');
  });

  it('takes two presses far apart on one tab as two presses, not a double press', () => {
    const { onSelect, onRename } = setup();
    const pressAt = (el: HTMLElement, clientX: number) => {
      fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX, clientY: 5 });
      fireEvent.pointerUp(document, { pointerId: 1, button: 0, clientX, clientY: 5 });
    };
    pressAt(tab('Page 2'), 5);
    pressAt(tab('Page 2'), 100);
    expect(screen.queryByLabelText('Page name')).toBeNull();
    expect(onSelect).toHaveBeenLastCalledWith('b');
    expect(onRename).not.toHaveBeenCalled();
  });

  it('renames nothing when the name is left as it was, so an unnamed page keeps its numbered label', () => {
    const { onRename } = setup();
    press(tab('Page 2'));
    press(tab('Page 2'));
    fireEvent.keyDown(screen.getByLabelText('Page name'), { key: 'Enter' });
    press(tab('Cover'));
    press(tab('Cover'));
    fireEvent.change(screen.getByLabelText('Page name'), { target: { value: ' Cover ' } });
    fireEvent.blur(screen.getByLabelText('Page name'));
    expect(onRename).not.toHaveBeenCalled();
  });

  it('renames nothing when a name with spaces around it is confirmed unchanged', () => {
    const { onRename } = setup({ pages: [{ id: 'a', name: '  Draft  ' }, { id: 'b' }] });
    press(tab('Draft'));
    press(tab('Draft'));
    fireEvent.keyDown(screen.getByLabelText('Page name'), { key: 'Enter' });
    expect(onRename).not.toHaveBeenCalled();
  });

  it('renames nothing when the field is cleared or left blank, so no tab loses its label', () => {
    const { onRename } = setup();
    press(tab('Cover'));
    press(tab('Cover'));
    fireEvent.change(screen.getByLabelText('Page name'), { target: { value: '' } });
    fireEvent.keyDown(screen.getByLabelText('Page name'), { key: 'Enter' });
    press(tab('Page 2'));
    press(tab('Page 2'));
    fireEvent.change(screen.getByLabelText('Page name'), { target: { value: '   ' } });
    fireEvent.blur(screen.getByLabelText('Page name'));
    expect(onRename).not.toHaveBeenCalled();
  });

  it('ends a rename whose page is removed, and does not reopen it when the page returns', () => {
    const { view, ...handlers } = setup();
    press(tab('Page 2'));
    press(tab('Page 2'));
    expect(screen.getByLabelText('Page name')).toBeInTheDocument();
    view.rerender(<PageTabs aria-label="Pages" pages={[PAGES[0]!, PAGES[2]!]} current="a" labelOf={pageName} {...handlers} />);
    view.rerender(<PageTabs aria-label="Pages" pages={PAGES} current="a" labelOf={pageName} {...handlers} />);
    expect(screen.queryByLabelText('Page name')).toBeNull();
  });

  it('hands focus back to the tab when a rename ends from the keyboard', () => {
    setup();
    press(tab('Page 2'));
    press(tab('Page 2'));
    fireEvent.keyDown(screen.getByLabelText('Page name'), { key: 'Enter' });
    expect(document.activeElement).toBe(tab('Page 2'));
    press(tab('Page 3'));
    press(tab('Page 3'));
    fireEvent.keyDown(screen.getByLabelText('Page name'), { key: 'Escape' });
    expect(document.activeElement).toBe(tab('Page 3'));
  });

  it('leaves an input method\'s Enter and Escape to it while renaming, Safari\'s closing Enter included', () => {
    const { onRename } = setup();
    press(tab('Page 2'));
    press(tab('Page 2'));
    const field = screen.getByLabelText('Page name');
    fireEvent.change(field, { target: { value: 'にほ' } });
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(field, { key: 'Enter', keyCode: 229 });
    fireEvent.keyDown(field, { key: 'Escape', isComposing: true });
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Page name')).toBe(field);
  });

  it('adds a page from the + button', () => {
    const { onAdd } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Add page' }));
    expect(onAdd).toHaveBeenCalled();
  });

  it('reports a right-click on a tab with its page id', () => {
    const { onTabContextMenu } = setup();
    fireEvent.contextMenu(tab('Page 3'));
    expect(onTabContextMenu).toHaveBeenCalledWith('c', expect.anything());
  });

  it('reports a drag as the page\'s place in the new order', () => {
    const { onMove } = setup();
    const tabs = screen.getAllByRole('tab');
    tabs.forEach((el, i) => {
      Object.defineProperty(el, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({ x: i * 80, y: 0, top: 0, left: i * 80, right: (i + 1) * 80, bottom: 30, width: 80, height: 30 } as DOMRect),
      });
    });
    fireEvent.pointerDown(tabs[0]!, { pointerId: 1, button: 0, clientX: 40, clientY: 15 });
    act(() => {
      fireEvent.pointerMove(document, { pointerId: 1, clientX: 120, clientY: 15 });
      fireEvent.pointerMove(document, { pointerId: 1, clientX: 210, clientY: 15 });
    });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 210, clientY: 15 });
    expect(onMove).toHaveBeenCalledWith('a', 2);
  });

  it('drops a right-to-left tab into an intermediate gap', () => {
    const { onMove } = setup();
    screen.getByRole('tablist').style.direction = 'rtl';
    const tabs = screen.getAllByRole('tab');
    tabs.forEach((el, i) => {
      const left = (2 - i) * 80;
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        x: left, y: 0, top: 0, left, right: left + 80, bottom: 30, width: 80, height: 30,
      } as DOMRect);
    });
    fireEvent.pointerDown(tabs[0]!, { pointerId: 1, button: 0, clientX: 200, clientY: 15 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 80, clientY: 15 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 80, clientY: 15 });
    expect(onMove).toHaveBeenCalledWith('a', 1);
  });

  it('moves a tab one place with Alt+Left and Alt+Right', () => {
    const { onMove } = setup();
    fireEvent.keyDown(tab('Page 2'), { key: 'ArrowRight', altKey: true });
    expect(onMove).toHaveBeenLastCalledWith('b', 2);
    fireEvent.keyDown(tab('Page 2'), { key: 'ArrowLeft', altKey: true });
    expect(onMove).toHaveBeenLastCalledWith('b', 0);
    fireEvent.keyDown(tab('Cover'), { key: 'ArrowLeft', altKey: true });
    expect(onMove).toHaveBeenCalledTimes(2);
  });

  it('moves a tab toward the arrow in a right-to-left strip', () => {
    const { onMove, view } = setup();
    view.container.setAttribute('dir', 'rtl');
    fireEvent.keyDown(tab('Page 2'), { key: 'ArrowLeft', altKey: true });
    expect(onMove).toHaveBeenLastCalledWith('b', 2);
    fireEvent.keyDown(tab('Page 2'), { key: 'ArrowRight', altKey: true });
    expect(onMove).toHaveBeenLastCalledWith('b', 0);
  });

  it('leaves Alt+Left and Alt+Right to the rename field, moving no page', () => {
    const { onMove } = setup();
    press(tab('Page 2'));
    press(tab('Page 2'));
    const field = screen.getByLabelText('Page name');
    const ev = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true });
    field.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    expect(onMove).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Page name')).toBe(field);
  });
});

describe('PageTabs drop line', () => {
  it('lights the edge a tab is dropped against on its reading side, in either direction', () => {
    expect(rule('.strip .dropBefore::before')).toBe('border-inline-start: 2px solid var(--wzl-accent);');
    expect(rule('.strip .dropAfter::before')).toBe('border-inline-end: 2px solid var(--wzl-accent);');
    expect(rule('.strip :is(.dropBefore, .dropAfter)::before')).toContain('border-color: Highlight;');
  });
});
