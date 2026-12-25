import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { screen, fireEvent, act } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { ToolPalette, type ToolPaletteProps } from './ToolPalette';
import { declaredToolShortcuts, toolSet } from '@weasel-js/routing';
import { type Tool, type ToolsApi } from '@weasel-js/core';

const tool = (id: string, group = 'shape'): Tool =>
  ({ id, keybinding: { key: id[0] }, presentation: { label: id, group } }) as Tool;

const LIST = [tool('select', 'select'), tool('rect'), tool('ellipse'), tool('star'), tool('pen', 'draw')];
const SHAPES = ['rect', 'ellipse', 'star'];

function Palette(props: Partial<ToolPaletteProps> & { start?: string }) {
  const [active, setActive] = useState(props.start ?? 'select');
  const registry = Object.fromEntries(LIST.map((t) => [t.id, t]));
  const tools = { registry, shortcuts: declaredToolShortcuts(registry), active, setActive } as unknown as ToolsApi;
  return <ToolPalette stacks={[SHAPES]} {...props} tools={tools} />;
}

/** A click with a pointer under it; `fireEvent.click` alone has `detail` 0, which is what Enter sends. */
const press = (el: HTMLElement, init: MouseEventInit = {}) => fireEvent.click(el, { detail: 1, ...init });
const stack = () => screen.getByRole('button', { name: /rect|ellipse|star/ });

const GROUPED = [tool('select', 'select'), tool('rect', 'shape'), tool('pen', 'draw'), tool('pencil', 'draw')];

/** A stack whose members sit in two groups: rect in shape, pen and pencil in draw. */
function Grouped({ include }: { include?: (t: Tool) => boolean }) {
  const [active, setActive] = useState('select');
  const registry = Object.fromEntries(GROUPED.map((t) => [t.id, t]));
  const tools = { registry, shortcuts: declaredToolShortcuts(registry), active, setActive } as unknown as ToolsApi;
  return <ToolPalette tools={tools} stacks={[['rect', 'pen', 'pencil']]} include={include} />;
}

describe('ToolPalette stacks', () => {
  it('gives a stack one button, marked as opening a menu', () => {
    renderWithIcons(<Palette />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['selectS', 'rectR', 'penP']);
    expect(stack()).toHaveAttribute('aria-haspopup', 'menu');
  });

  it('opens a menu of the stack on a click, and makes the row chosen active', () => {
    renderWithIcons(<Palette />);
    press(stack());
    expect(screen.getAllByRole('menuitem').map((r) => r.textContent)).toEqual(['rectR', 'ellipseE', 'starS']);
    fireEvent.click(screen.getByRole('menuitem', { name: /ellipse/ }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(stack()).toHaveTextContent('ellipse');
    expect(stack()).toHaveAttribute('aria-current', 'true');
  });

  it('steps to the next tool on an alt-click without opening the menu, wrapping at the end', () => {
    renderWithIcons(<Palette start="star" />);
    press(stack(), { altKey: true });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(stack()).toHaveTextContent('rect');
    expect(stack()).toHaveAttribute('aria-current', 'true');
  });

  it('cycles on the modifier stackCycle names', () => {
    renderWithIcons(<Palette stackCycle="shift" />);
    press(stack(), { altKey: true });
    expect(screen.getByRole('menu')).toBeDefined();
  });

  it('keeps showing the tool last used from it once another tool is active', () => {
    renderWithIcons(<Palette />);
    press(stack());
    fireEvent.click(screen.getByRole('menuitem', { name: /star/ }));
    press(screen.getByRole('button', { name: /pen/ }));
    expect(stack()).toHaveTextContent('star');
    expect(stack()).not.toHaveAttribute('aria-current');
  });

  it('keeps the tool last used from it when its first tool stops showing', () => {
    const { rerender } = renderWithIcons(<Palette />);
    press(stack());
    fireEvent.click(screen.getByRole('menuitem', { name: /star/ }));
    press(screen.getByRole('button', { name: /pen/ }));
    rerender(<Palette include={(t) => t.id !== 'rect'} />);
    expect(stack()).toHaveTextContent('star');
  });

  it('keeps the tool last used from it across a filter that leaves it one tool', () => {
    const { rerender } = renderWithIcons(<Palette stacks={[['rect', 'ellipse']]} />);
    press(screen.getByRole('button', { name: /rect/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /ellipse/ }));
    press(screen.getByRole('button', { name: /select/ }));
    rerender(<Palette stacks={[['rect', 'ellipse']]} include={(t) => t.id !== 'ellipse'} />);
    rerender(<Palette stacks={[['rect', 'ellipse']]} />);
    expect(screen.getByRole('button', { name: /rect|ellipse/ })).toHaveTextContent('ellipse');
  });

  it('remembers a tool used while a filter left it the only one of its stack', () => {
    const onlyEllipse = (t: Tool) => t.id !== 'rect' && t.id !== 'star';
    const { rerender } = renderWithIcons(<Palette include={onlyEllipse} />);
    press(screen.getByRole('button', { name: /ellipse/ }));
    press(screen.getByRole('button', { name: /pen/ }));
    rerender(<Palette />);
    expect(stack()).toHaveTextContent('ellipse');
  });

  it('keeps the tool last used from a stack while every tool is hidden', () => {
    const { rerender } = renderWithIcons(<Palette />);
    press(stack());
    fireEvent.click(screen.getByRole('menuitem', { name: /ellipse/ }));
    press(screen.getByRole('button', { name: /pen/ }));
    rerender(<Palette include={() => false} />);
    expect(screen.queryByRole('toolbar')).toBeNull();
    rerender(<Palette />);
    expect(stack()).toHaveTextContent('ellipse');
  });

  it('forgets a stack taken out of stacks, so one added back starts at its first tool', () => {
    const { rerender } = renderWithIcons(<Palette />);
    press(stack());
    fireEvent.click(screen.getByRole('menuitem', { name: /star/ }));
    press(screen.getByRole('button', { name: /pen/ }));
    rerender(<Palette stacks={[]} />);
    rerender(<Palette />);
    expect(stack()).toHaveTextContent('rect');
  });

  it('keeps the tool last used from it when a filter moves it to another group', () => {
    const { rerender } = renderWithIcons(<Grouped />);
    press(screen.getByRole('button', { name: /rect/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /pencil/ }));
    press(screen.getByRole('button', { name: /select/ }));
    rerender(<Grouped include={(t) => t.id !== 'rect'} />);
    expect(screen.getByRole('button', { name: /pen/ })).toHaveTextContent('pencil');
  });

  it('makes a stack a drag source for the tool it shows', () => {
    const onToolDragStart = vi.fn();
    renderWithIcons(<Palette onToolDragStart={onToolDragStart} />);
    expect(stack()).toHaveAttribute('draggable', 'true');
    fireEvent.dragStart(stack());
    expect(onToolDragStart).toHaveBeenCalledWith(expect.objectContaining({ id: 'rect' }), expect.anything());
  });

  it('carries the tool a stack shows, opening no menu with the click that ends the carry', async () => {
    const carryTool = vi.fn((t: Tool) => ({ type: 'test/tool', value: t.id }));
    renderWithIcons(<Palette carryTool={carryTool} />);
    fireEvent.pointerDown(stack(), { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 60, clientY: 40 });
    press(stack());
    expect(carryTool).toHaveBeenCalledWith(expect.objectContaining({ id: 'rect' }));
    expect(screen.queryByRole('menu')).toBeNull();
    await new Promise((r) => setTimeout(r, 0));
    press(stack());
    expect(screen.getByRole('menu')).toBeDefined();
  });

  it('draws a stack left with one shown tool as a plain button', () => {
    renderWithIcons(<Palette include={(t) => t.id !== 'ellipse' && t.id !== 'star'} />);
    expect(screen.getByRole('button', { name: /rect/ })).not.toHaveAttribute('aria-haspopup');
  });

  it('puts the stack where its first shown tool sits, showing its first listed one', () => {
    renderWithIcons(<Palette stacks={[['pen', 'rect']]} />);
    const names = screen.getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(['selectS', 'penP', 'ellipseE', 'starS']);
  });

  it('stacks a set given in stacks, its ids opened', () => {
    renderWithIcons(<Palette stacks={[toolSet('shapes', ['rect', toolSet('round', ['ellipse'])])]} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['selectS', 'rectR', 'starS', 'penP']);
  });

  it('stacks the sets an include set marks stack, unless stacks is given', () => {
    const shown = toolSet('all', ['select', toolSet('shapes', SHAPES, { stack: true }), 'pen']);
    const { unmount } = renderWithIcons(<Palette stacks={undefined} include={shown} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['selectS', 'rectR', 'penP']);
    unmount();
    renderWithIcons(<Palette stacks={[]} include={shown} />);
    expect(screen.getAllByRole('button')).toHaveLength(5);
  });

  it('reads a stack face\'s description in its tooltip', () => {
    const described = { ...LIST[1], presentation: { label: 'rect', group: 'shape', description: 'Drag out a rectangle' } } as Tool;
    const registry = { rect: described, ellipse: LIST[2] };
    const tools = { registry, shortcuts: declaredToolShortcuts(registry), active: null, setActive: () => {} } as unknown as ToolsApi;
    renderWithIcons(<ToolPalette tools={tools} stacks={[['rect', 'ellipse']]} />);
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => screen.getByRole('button', { name: /rect/ }).focus());
    expect(screen.getByRole('tooltip')).toHaveTextContent('Drag out a rectangle (R)');
  });

  it('gives a stacked tool\'s menu row its description', () => {
    const described = { ...LIST[1], presentation: { label: 'rect', group: 'shape', description: 'Drag out a rectangle' } } as Tool;
    const registry = { rect: described, ellipse: LIST[2] };
    const tools = { registry, shortcuts: declaredToolShortcuts(registry), active: null, setActive: () => {} } as unknown as ToolsApi;
    renderWithIcons(<ToolPalette tools={tools} stacks={[['rect', 'ellipse']]} />);
    press(screen.getByRole('button', { name: /rect/ }));
    expect(screen.getByRole('menuitem', { name: /rect/ })).toHaveAccessibleDescription(expect.stringContaining('Drag out a rectangle'));
  });

  it('reads a stack naming one tool twice as naming it once', () => {
    renderWithIcons(<Palette stacks={[['rect', 'rect']]} />);
    expect(screen.getByRole('button', { name: /rect/ })).not.toHaveAttribute('aria-haspopup');
  });

  it('throws for a tool named in two stacks', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderWithIcons(<Palette stacks={[['rect', 'ellipse'], ['ellipse', 'star']]} />))
      .toThrow('name the tool "ellipse" in two stacks');
    vi.restoreAllMocks();
  });

  it('warns once of an id no registered tool has, but not of one include filters out', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stacks = [['rect', 'ellipse'], ['star', 'elipse']];
    const { rerender } = renderWithIcons(<Palette stacks={stacks} include={(t) => t.id !== 'star'} />);
    rerender(<Palette stacks={stacks} include={(t) => t.id !== 'star'} />);
    expect(warn.mock.calls.map(([m]) => m as string)).toEqual([
      expect.stringContaining('name "elipse", which no registered tool has'),
    ]);
    warn.mockRestore();
  });

  it('forgets the ids it warned of when it unmounts', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stacks = [['rect', 'gone']];
    renderWithIcons(<Palette stacks={stacks} />).unmount();
    renderWithIcons(<Palette stacks={stacks} />);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
