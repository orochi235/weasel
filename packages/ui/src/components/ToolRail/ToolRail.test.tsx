import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { icon } from '../../icons.gen';
import { ToolRail } from './ToolRail';
import type { ToolRailButton, ToolRailItem } from './items';

const Glyph = icon('ui:add');
const btn = (id: string, extra: Partial<ToolRailButton> = {}): ToolRailButton =>
  ({ id, icon: Glyph, label: id, onPress: vi.fn(), ...extra });
const labels = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
const runs = () => [...document.querySelectorAll('[role="toolbar"] > [role="group"]')]
  .map((g) => [...g.querySelectorAll('button')].map((b) => b.textContent));

describe('ToolRail', () => {
  it('gathers a group where it first appears, runs ungrouped items together, and rules off each run', () => {
    renderWithIcons(<ToolRail items={[
      btn('a'), btn('b'), btn('brush', { group: 'paint' }), btn('c'), btn('fill', { group: 'paint' }),
    ]} />);
    expect(runs()).toEqual([['a', 'b'], ['brush', 'fill'], ['c']]);
    expect(screen.getAllByRole('separator')).toHaveLength(2);
    expect(screen.getByRole('group', { name: 'paint' })).toBeTruthy();
  });

  it('presses the item clicked and marks the active one current', () => {
    const pen = btn('pen', { active: true });
    const eraser = btn('eraser');
    renderWithIcons(<ToolRail items={[pen, eraser]} />);
    screen.getByRole('button', { name: 'eraser' }).click();
    expect(eraser.onPress).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'pen' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'eraser' })).not.toHaveAttribute('aria-current');
  });

  it('puts the tab stop on the active item', () => {
    renderWithIcons(<ToolRail items={[btn('a'), btn('b', { active: true })]} />);
    expect(screen.getByRole('button', { name: 'a' })).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('button', { name: 'b' })).toHaveAttribute('tabindex', '0');
  });

  it('walks a vertical rail with ArrowDown and leaves ArrowRight to the page', () => {
    renderWithIcons(<ToolRail items={[btn('a'), btn('b', { group: 'g' })]} />);
    const a = screen.getByRole('button', { name: 'a' });
    const b = screen.getByRole('button', { name: 'b' });
    act(() => a.focus());
    fireEvent.keyDown(a, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(b);
    fireEvent.keyDown(b, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(b);
  });

  it('keeps a disabled item with a reason reachable, says why, and ignores its press', () => {
    const pen = btn('pen', { disabled: true, disabledReason: 'Locked' });
    renderWithIcons(<ToolRail items={[pen]} />);
    const button = screen.getByRole('button', { name: 'pen' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-description', 'Locked');
    fireEvent.click(button);
    expect(pen.onPress).not.toHaveBeenCalled();
  });

  it('draws a slot in place, outside the arrow keys', () => {
    const items: ToolRailItem[] = [btn('a'), { id: 'readout', render: () => <span>3 trials</span> }, btn('b')];
    renderWithIcons(<ToolRail items={items} />);
    expect(screen.getByText('3 trials')).toBeTruthy();
    expect(labels()).toEqual(['a', 'b']);
  });

  it('keeps the rest of an ungrouped run mounted, and focused, when its first item goes', () => {
    const slot: ToolRailItem = { id: 'readout', render: () => <span>3 trials</span> };
    const { rerender } = renderWithIcons(<ToolRail items={[btn('g', { group: 'g' }), slot, btn('a'), btn('b')]} />);
    const b = screen.getByRole('button', { name: 'b' });
    act(() => b.focus());
    rerender(<ToolRail items={[btn('g', { group: 'g' }), btn('a'), btn('b')]} />);
    expect(screen.getByRole('button', { name: 'b' })).toBe(b);
    expect(document.activeElement).toBe(b);
  });

  it('moves Down to the button drawn below in a grid where a slot takes a cell', () => {
    const items: ToolRailItem[] = [
      btn('a', { group: 'g' }), { id: 'readout', group: 'g', render: () => <span>3 trials</span> },
      btn('b', { group: 'g' }), btn('c', { group: 'g' }),
    ];
    renderWithIcons(<ToolRail items={items} columns={2} />);
    const a = screen.getByRole('button', { name: 'a' });
    act(() => a.focus());
    fireEvent.keyDown(a, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'b' }));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'c' }));
  });

  it('gives a stack one button showing its active member, and presses a member from its menu', () => {
    const rect = btn('rect');
    const star = btn('star', { active: true });
    renderWithIcons(<ToolRail items={[{ id: 'shapes', members: [rect, star] }]} />);
    const face = screen.getByRole('button', { name: 'star' });
    expect(face).toHaveAttribute('aria-haspopup', 'menu');
    expect(face).toHaveAttribute('aria-current', 'true');
    fireEvent.click(face, { detail: 1 });
    fireEvent.click(screen.getByRole('menuitem', { name: /rect/ }));
    expect(rect.onPress).toHaveBeenCalledOnce();
  });

  it('redraws an open menu as its members are disabled or removed, and still runs nothing stale', () => {
    const rect = btn('rect');
    const ellipse = btn('ellipse');
    const star = btn('star');
    const at = (...members: ToolRailButton[]) => <ToolRail items={[{ id: 'shapes', members }]} />;
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'rect' }), { detail: 1 });
    const { rerender } = renderWithIcons(at(rect, ellipse, star));
    open();
    rerender(at(rect, { ...ellipse, disabled: true }, star));
    const row = screen.getByRole('menuitem', { name: /ellipse/ });
    expect(row).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(row);
    rerender(at(rect, ellipse, star));
    if (!screen.queryByRole('menu')) open();
    rerender(at(rect, ellipse));
    expect(screen.queryByRole('menuitem', { name: /star/ })).toBeNull();
    expect(ellipse.onPress).not.toHaveBeenCalled();
    expect(star.onPress).not.toHaveBeenCalled();
  });

  it('offers a member restored while its menu is open', () => {
    const rect = btn('rect');
    const ellipse = btn('ellipse');
    const star = btn('star');
    const at = (...members: ToolRailButton[]) => <ToolRail items={[{ id: 'shapes', members }]} />;
    const { rerender } = renderWithIcons(at(rect, ellipse));
    fireEvent.click(screen.getByRole('button', { name: 'rect' }), { detail: 1 });
    expect(screen.queryByRole('menuitem', { name: /star/ })).toBeNull();
    rerender(at(rect, ellipse, star));
    fireEvent.click(screen.getByRole('menuitem', { name: /star/ }));
    expect(star.onPress).toHaveBeenCalledOnce();
  });

  it('forwards no pointer or drag handler from a disabled face', () => {
    const onPointerDown = vi.fn();
    const onDragStart = vi.fn();
    const rect = btn('rect', { active: true, disabled: true, disabledReason: 'Locked', onPointerDown, onDragStart });
    renderWithIcons(<ToolRail items={[{ id: 'shapes', members: [rect, btn('ellipse')] }]} />);
    const face = screen.getByRole('button', { name: 'rect' });
    fireEvent.pointerDown(face, { pointerId: 1, button: 0, buttons: 1 });
    fireEvent.dragStart(face);
    expect(onPointerDown).not.toHaveBeenCalled();
    expect(onDragStart).not.toHaveBeenCalled();
  });

  it('closes an open stack menu when the rail is disabled', () => {
    const items: ToolRailItem[] = [{ id: 'shapes', members: [btn('rect'), btn('ellipse')] }];
    const { rerender } = renderWithIcons(<ToolRail items={items} />);
    fireEvent.click(screen.getByRole('button', { name: 'rect' }), { detail: 1 });
    expect(screen.getByRole('menu')).toBeDefined();
    rerender(<ToolRail items={items} disabled />);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('steps to the shown member on a cycle click when it is the only one enabled', () => {
    const rect = btn('rect', { disabled: true });
    const ellipse = btn('ellipse');
    renderWithIcons(<ToolRail items={[{ id: 'shapes', members: [rect, ellipse] }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'rect' }), { detail: 1 });
    fireEvent.click(screen.getByRole('menuitem', { name: /ellipse/ }));
    expect(ellipse.onPress).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'ellipse' }), { detail: 1, altKey: true });
    expect(ellipse.onPress).toHaveBeenCalledTimes(2);
  });

  it('leaves out a stack with no members and draws a one-member stack as its member', () => {
    const rect = btn('rect');
    renderWithIcons(<ToolRail items={[btn('a'), { id: 'none', members: [] }, { id: 'one', members: [rect] }]} />);
    expect(labels()).toEqual(['a', 'rect']);
    expect(screen.getByRole('button', { name: 'rect' })).not.toHaveAttribute('aria-haspopup');
  });
});
