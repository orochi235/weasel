import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { arcShape } from '@weasel-js/geom';
import type { Action } from '@weasel-js/routing';
import { ActionsProvider } from '@weasel-js/routing/react';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import type { PrefGroup } from '@weasel-js/prefs';
import { Along } from '../../Along';
import { Bar } from '../Bar';
import { BarMenu } from './BarMenu';
import { BarPopover } from './BarPopover';
import { stubLayout } from '../layoutStub.fixtures';

// jsdom lays nothing out: each item is 30 px long, and the outer bar as long as `room`.
let room = 200;
beforeEach(() => {
  room = 200;
  stubLayout((el) => ({ width: el.matches('[data-bar-item]') ? 30 : el.getAttribute('role') === 'toolbar' ? room : 0, height: 20 }));
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function width(this: Element) {
    return this.getAttribute('role') === 'toolbar' ? room : 0;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** `bar` straight, or along a quarter arc `length` px long. */
const placed = (kind: string, length: number, bar: ReactNode) => (
  <div data-room={length}>
    {kind === 'straight' ? bar : <Along shape={arcShape({ center: { x: 0, y: 0 }, radius: length / (Math.PI / 2), start: 0, end: 90 })}>{bar}</Along>}
  </div>
);

/** Draws `bar` in its host at `length` px; the returned function gives it another length, or another bar. */
function draw(kind: string, length: number, bar: ReactNode) {
  room = length;
  const { rerender } = render(placed(kind, length, bar));
  return async (to: number, next = bar) => {
    room = to;
    await act(async () => rerender(placed(kind, to, next)));
  };
}

const more = () => screen.queryByRole('button', { name: 'More' });
const menu = () => screen.getByRole('dialog', { name: 'More' });
const plain = (key: string) => <button key={key} type="button">{key}</button>;

describe.each(['straight', 'curved'])('a %s bar that folds', (kind) => {
  it('keeps what was typed in a cell as it folds, shows in the open menu, and comes back', async () => {
    const resize = draw(kind, 200, <Bar label="Tools" overflow="menu">{[plain('a'), plain('b'), <input key="n" aria-label="Name" defaultValue="old" />]}</Bar>);
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' });
    fireEvent.change(input, { target: { value: 'new' } });
    await resize(65);
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(more()!);
    expect(within(menu()).getByRole('textbox', { name: 'Name' })).toBe(input);
    await act(async () => { fireEvent.keyDown(input, { key: 'Escape' }); });
    expect(screen.queryByRole('dialog')).toBeNull();
    await resize(200);
    expect(more()).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(input);
    expect(input.value).toBe('new');
  });

  it('mounts a cell that joins the folded ones once, while the menu is open', async () => {
    const mounted = vi.fn();
    const Late = () => { useEffect(() => mounted(), []); return <button type="button" id="late">late</button>; };
    const resize = draw(kind, 65, <Bar label="Tools" overflow="menu">{['a', 'b', 'c'].map(plain)}</Bar>);
    fireEvent.click(more()!);
    await resize(65, <Bar label="Tools" overflow="menu">{[...['a', 'b', 'c'].map(plain), <Late key="late" />]}</Bar>);
    expect(within(menu()).getByRole('button', { name: 'late' })).toBeInTheDocument();
    expect(document.querySelectorAll('#late')).toHaveLength(1);
    expect(mounted).toHaveBeenCalledOnce();
  });

  it('shuts a popover a cell had open once the cell folds', async () => {
    const resize = draw(kind, 200, <Bar label="Tools" overflow="menu">{[plain('a'), plain('b'), <BarPopover key="p" label="Fill">x</BarPopover>]}</Bar>);
    fireEvent.click(screen.getByRole('button', { name: 'Fill' }));
    expect(screen.getByRole('dialog', { name: 'Fill' })).toBeInTheDocument();
    await resize(65);
    expect(screen.queryByRole('dialog', { name: 'Fill' })).toBeNull();
  });
});

it('sends an event in the open menu to the bar’s ancestors once, and Escape to none, back on More', async () => {
  const heard = vi.fn();
  room = 65;
  render(
    // biome-ignore lint/a11y/noStaticElementInteractions: a host that listens above the bar.
    <div onClickCapture={() => heard('capture')} onClick={() => heard('click')} onKeyDown={(e) => heard(e.key)}>
      <Bar label="Tools" overflow="menu">{['a', 'b', 'c'].map(plain)}</Bar>
    </div>,
  );
  more()!.focus();
  fireEvent.click(more()!);
  heard.mockClear();
  const c = within(menu()).getByRole('button', { name: 'c' });
  act(() => c.focus());
  fireEvent.click(c);
  fireEvent.keyDown(c, { key: 'x' });
  await act(async () => { fireEvent.keyDown(c, { key: 'Escape' }); });
  expect(heard.mock.calls.flat()).toEqual(['capture', 'click', 'x']);
  expect(screen.queryByRole('dialog')).toBeNull();
  await act(async () => { await new Promise((done) => requestAnimationFrame(done)); });
  expect(more()).toHaveFocus();
});

const GRID: PrefGroup = { name: 'View', as: 'menu', children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: false } } };
const RUNS: PrefGroup = { name: 'Run', as: 'menu', children: { go: { kind: 'action', name: 'Go', description: '', default: undefined, action: 'x.go' } } };
const view = (label: string, schema = GRID) => <BarMenu key={label} label={label} schema={schema} values={() => false} onChange={() => {}} defaultOpen />;
/** Closes the menu under `label`'s button by a press on it. */
const shut = (label: string) => act(() => {
  const button = screen.getByRole('button', { name: label });
  fireEvent.pointerDown(button, { button: 0 });
  fireEvent.click(button, { detail: 1 });
});

it('opens each of two default-open menus in one group, whichever opened first', async () => {
  const actions: Action[] = [{ id: 'x.go', label: 'Go', invoker: { timing: 'immediate', run: () => {} } }];
  const bar = (registered: boolean) => (
    <ActionsProvider>
      {registered && <RegisterActions actions={actions} />}
      <Bar label="Tools" overflow="menu">
        <Bar.Group key="g">{view('View')}{view('Run', RUNS)}</Bar.Group>
      </Bar>
    </ActionsProvider>
  );
  const resize = draw('straight', 200, bar(false));
  expect(screen.getByRole('menuitemcheckbox', { name: 'Grid' })).toBeInTheDocument();
  shut('View');
  expect(screen.queryByRole('menu')).toBeNull();
  await resize(10);
  await resize(10, bar(true));
  expect(screen.queryByRole('menu')).toBeNull();
  await act(async () => { fireEvent.click(more()!); });
  expect(screen.getByRole('menuitem', { name: 'Go' })).toBeInTheDocument();
  expect(screen.queryByRole('menuitemcheckbox')).toBeNull();
});

it('keeps a nested bar’s menu shut as a sibling bar joins its group and the group folds', async () => {
  const bar = (joined: boolean) => (
    <Bar label="Tools" overflow="menu">
      {plain('a')}
      <Bar.Group key="g">
        <Bar key="one">{view('View')}</Bar>
        {joined && <Bar key="two">{plain('z')}</Bar>}
      </Bar.Group>
    </Bar>
  );
  const resize = draw('straight', 200, bar(false));
  expect(screen.getByRole('menu')).toBeInTheDocument();
  shut('View');
  await resize(200, bar(true));
  await resize(35);
  await act(async () => { fireEvent.click(more()!); });
  expect(within(menu()).getByRole('button', { name: 'View' })).toBeInTheDocument();
  expect(screen.queryByRole('menu', { hidden: true })).toBeNull();
});

it('hydrates to what the server drew, then draws its cells', async () => {
  const bar = <Bar label="Tools" overflow="menu">{['a', 'b'].map(plain)}</Bar>;
  const host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = renderToString(bar);
  expect(host.querySelector('[role="toolbar"]')).not.toBeNull();
  const onRecoverableError = vi.fn();
  const root = await act(async () => hydrateRoot(host, bar, { onRecoverableError }));
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(within(host).getAllByRole('button').map((b) => b.textContent)).toEqual(['a', 'b']);
  act(() => root.unmount());
  host.remove();
});

it('draws its cells in the document it is rendered into', async () => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  const container = frame.contentDocument!.body.appendChild(frame.contentDocument!.createElement('div'));
  const click = vi.fn();
  render(<Bar label="Tools" overflow="menu"><button key="a" type="button" onClick={click}>a</button></Bar>, { container });
  const a = within(container).getByRole('button', { name: 'a' });
  expect(a.ownerDocument).toBe(frame.contentDocument);
  fireEvent.click(a);
  expect(click).toHaveBeenCalledOnce();
  frame.remove();
});
