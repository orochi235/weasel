import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { declaredToolShortcuts, type Carry } from '@weasel-js/routing';
import { type Tool, type ToolsApi } from '@weasel-js/core';
import { KitSettingsProvider } from '@weasel-js/react';
import { createModeRegistry } from '@weasel-js/modes';
import { DEFAULT_MODES } from '@weasel-js/modes/presets/default';
import { renderWithIcons } from '../../testing/withIcons';
import { ToolPalette } from './ToolPalette';

const carries = vi.hoisted((): Carry[] => []);
vi.mock('@weasel-js/routing', async (importOriginal) => {
  const routing = await importOriginal<typeof import('@weasel-js/routing')>();
  return {
    ...routing,
    startCarry: (...args: Parameters<typeof routing.startCarry>) => {
      const carry = routing.startCarry(...args);
      carries.push(carry);
      return carry;
    },
  };
});

const tool = (id: string, group?: string): Tool => ({ id, presentation: { label: id, group } }) as Tool;

function fakeTools(list: Tool[]): ToolsApi {
  // The palette reads only these four.
  const registry = Object.fromEntries(list.map((t) => [t.id, t]));
  return { active: null, setActive: vi.fn(), registry, shortcuts: declaredToolShortcuts(registry) } as unknown as ToolsApi;
}

const groups = () => [...document.querySelectorAll<HTMLElement>('[role="toolbar"] [role="group"]')];

describe('ToolPalette columns', () => {
  it('lays every group out as a grid that many across', () => {
    renderWithIcons(<ToolPalette tools={fakeTools([tool('a', 'one'), tool('b', 'one'), tool('c', 'two')])} columns={3} />);
    expect(groups().map((g) => g.style.getPropertyValue('--tracks'))).toEqual(['6', '6']);
  });

  it('stacks the groups, with horizontal separators, whatever the orientation', () => {
    renderWithIcons(<ToolPalette tools={fakeTools([tool('a', 'one'), tool('b', 'two')])} columns={2} orientation="horizontal" />);
    expect(screen.getByRole('separator').getAttribute('aria-orientation')).toBe('horizontal');
  });

  it('moves Up and Down a row of its group, each group starting a row of its own', () => {
    // a b c
    // d
    // e f
    const list = ['a', 'b', 'c', 'd'].map((id) => tool(id, 'one')).concat(['e', 'f'].map((id) => tool(id, 'two')));
    renderWithIcons(<ToolPalette tools={fakeTools(list)} columns={3} groupOrder={['one', 'two']} />);
    const btn = (name: string) => screen.getByRole('button', { name });
    fireEvent.keyDown(btn('a'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(btn('d'));
    fireEvent.keyDown(btn('d'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(btn('e'));
    fireEvent.keyDown(btn('e'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(btn('f'));
    fireEvent.keyDown(btn('f'), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(btn('d'));
  });

  it('leaves the groups a single line without columns', () => {
    renderWithIcons(<ToolPalette tools={fakeTools([tool('a'), tool('b')])} />);
    expect(groups()[0]!.style.getPropertyValue('--tracks')).toBe('');
  });
});

describe('ToolPalette onToolDragStart', () => {
  it('makes each button a drag source that names its tool', () => {
    const onToolDragStart = vi.fn();
    renderWithIcons(<ToolPalette tools={fakeTools([tool('a'), tool('b')])} onToolDragStart={onToolDragStart} />);
    const b = screen.getByRole('button', { name: 'b' });
    expect(b.getAttribute('draggable')).toBe('true');
    fireEvent.dragStart(b);
    expect(onToolDragStart).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }), expect.anything());
  });

  it('leaves the buttons undraggable without it', () => {
    renderWithIcons(<ToolPalette tools={fakeTools([tool('a')])} />);
    expect(screen.getByRole('button', { name: 'a' }).getAttribute('draggable')).toBeNull();
  });
});

describe('ToolPalette carryTool', () => {
  const carryTool = (t: Tool) => ({ type: 'test/tool', value: t.id });

  it('asks carryTool only at a press, once, never while rendering', () => {
    const tools = fakeTools([tool('a'), tool('c')]);
    const asked = vi.fn(carryTool);
    const { rerender } = renderWithIcons(<ToolPalette tools={tools} carryTool={asked} />);
    rerender(<ToolPalette tools={tools} carryTool={asked} />);
    expect(asked).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'a' }), { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    expect(asked).toHaveBeenCalledOnce();
    expect(asked).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
  });

  it('leaves a press a click when carryTool answers it null', () => {
    const tools = fakeTools([tool('a')]);
    renderWithIcons(<ToolPalette tools={tools} carryTool={() => null} />);
    const a = screen.getByRole('button', { name: 'a' });
    const before = carries.length;
    fireEvent.pointerDown(a, { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.click(a);
    expect(carries.length).toBe(before);
    expect(tools.setActive).toHaveBeenCalledWith('a');
  });

  it('still picks the tool on a press that does not move', () => {
    const tools = fakeTools([tool('a')]);
    renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} />);
    const a = screen.getByRole('button', { name: 'a' });
    fireEvent.pointerDown(a, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 11, clientY: 10 });
    fireEvent.click(a);
    expect(tools.setActive).toHaveBeenCalledWith('a');
  });

  it('takes a press as a carry only past the gestures.dragPx kit setting', () => {
    const tools = fakeTools([tool('a')]);
    renderWithIcons(<KitSettingsProvider value={{ gestures: { dragPx: 30 } }}><ToolPalette tools={tools} carryTool={carryTool} /></KitSettingsProvider>);
    const a = screen.getByRole('button', { name: 'a' });
    fireEvent.pointerDown(a, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 30, clientY: 10 });
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 30, clientY: 10 });
    fireEvent.click(a);
    expect(tools.setActive).toHaveBeenCalledWith('a');
  });

  it('picks nothing when the release lands past the slop with no move before it', () => {
    const tools = fakeTools([tool('a')]);
    renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} />);
    const a = screen.getByRole('button', { name: 'a' });
    fireEvent.pointerDown(a, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.click(a);
    expect(tools.setActive).not.toHaveBeenCalled();
  });

  it('picks nothing with the click ending a carry from a palette in an iframe', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const doc = frame.contentDocument!;
    const tools = fakeTools([tool('a')]);
    const { unmount } = renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} />, { container: doc.body });
    const a = doc.querySelector<HTMLButtonElement>('button[aria-label="a"]')!;
    const view = frame.contentWindow as unknown as typeof globalThis;
    const PE = view.PointerEvent ?? view.MouseEvent;
    const at = (type: string, x: number, init: PointerEventInit = {}) =>
      new PE(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerId: 1, clientX: x, clientY: 10, ...init } as PointerEventInit);
    a.dispatchEvent(at('pointerdown', 10));
    doc.dispatchEvent(at('pointermove', 60));
    doc.dispatchEvent(at('pointerup', 60, { buttons: 0 }));
    a.dispatchEvent(new view.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    expect(tools.setActive).not.toHaveBeenCalled();
    unmount();
    frame.remove();
  });

  it('ends a carry still open when the palette unmounts', () => {
    const tools = fakeTools([tool('a')]);
    const { unmount } = renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} />);
    const a = screen.getByRole('button', { name: 'a' });
    fireEvent.pointerDown(a, { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 60, clientY: 40 });
    const carry = carries.at(-1)!;
    expect(carry.active).toBe(true);
    unmount();
    expect(carry.active).toBe(false);
  });

  it('gives each of two carries at once its own ghost', () => {
    const tools = fakeTools([tool('a'), tool('c')]);
    renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} carryGhost={(t) => <span data-testid={`ghost-${t.id}`} />} />);
    const finger = (id: number) => ({ button: 0, buttons: 1, pointerId: id, pointerType: 'touch' });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'a' }), { ...finger(1), clientX: 10, clientY: 10 });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'c' }), { ...finger(2), clientX: 10, clientY: 50 });
    fireEvent.pointerMove(document, { ...finger(1), clientX: 60, clientY: 10 });
    fireEvent.pointerMove(document, { ...finger(2), clientX: 60, clientY: 90 });
    expect(screen.queryByTestId('ghost-a')).not.toBeNull();
    expect(screen.queryByTestId('ghost-c')).not.toBeNull();
    fireEvent.pointerUp(document, { ...finger(1), buttons: 0, clientX: 60, clientY: 10 });
    expect(screen.queryByTestId('ghost-a')).toBeNull();
    expect(screen.queryByTestId('ghost-c')).not.toBeNull();
  });

  it('picks nothing with the release of a carry Escape canceled', () => {
    const tools = fakeTools([tool('a')]);
    renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} />);
    const a = screen.getByRole('button', { name: 'a' });
    fireEvent.pointerDown(a, { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 30, clientY: 10 });
    fireEvent.keyDown(a, { key: 'Escape' });
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 30, clientY: 10 });
    fireEvent.click(a);
    expect(tools.setActive).not.toHaveBeenCalled();
  });

  it('takes down the session Escape opened when unmounted before the release, so the release swallows nothing', () => {
    const tools = fakeTools([tool('a')]);
    const { unmount } = renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} />);
    const a = screen.getByRole('button', { name: 'a' });
    fireEvent.pointerDown(a, { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 30, clientY: 10 });
    fireEvent.keyDown(a, { key: 'Escape' });
    unmount();
    const other = document.createElement('button');
    const clicked = vi.fn();
    other.addEventListener('click', clicked);
    document.body.append(other);
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 30, clientY: 10 });
    fireEvent.click(other);
    other.remove();
    expect(clicked).toHaveBeenCalledOnce();
  });

  it('cancels a carry whose tool the mode stops allowing, so it drops nothing and its release picks nothing', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    // 'node.select' is allowed in normal mode and not in path-edit.
    const select = { id: 'select', eligibility: { focus: true, capabilities: ['node.select'] }, presentation: { label: 'select' } } as Tool;
    const tools = fakeTools([select]);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} carryTool={carryTool} carryGhost={() => <span data-testid="ghost" />} />);
    const button = screen.getByRole('button', { name: 'select' });
    fireEvent.pointerDown(button, { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 60, clientY: 40 });
    const carry = carries.at(-1)!;
    expect(carry.active).toBe(true);
    act(() => reg.setMode('path-edit'));
    expect(carry.active).toBe(false);
    expect(screen.queryByTestId('ghost')).toBeNull();
    const other = document.createElement('button');
    const clicked = vi.fn();
    other.addEventListener('click', clicked);
    document.body.append(other);
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.click(other);
    other.remove();
    expect(clicked).not.toHaveBeenCalled();
  });

  it('leaves a tool it carries not natively draggable, given onToolDragStart too', () => {
    const tools = fakeTools([tool('a'), tool('b')]);
    renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} carriesTool={(t) => t.id !== 'b'} onToolDragStart={() => {}} />);
    expect(screen.getByRole('button', { name: 'a' })).not.toHaveAttribute('draggable');
    expect(screen.getByRole('button', { name: 'b' })).toHaveAttribute('draggable', 'true');
  });

  it('takes its ghost down when the carry is canceled', () => {
    const tools = fakeTools([tool('a')]);
    renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} carryGhost={() => <span data-testid="ghost" />} />);
    const a = screen.getByRole('button', { name: 'a' });
    fireEvent.pointerDown(a, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 60, clientY: 40 });
    expect(screen.queryByTestId('ghost')).not.toBeNull();
    fireEvent.pointerCancel(document, { pointerId: 1 });
    expect(screen.queryByTestId('ghost')).toBeNull();
  });

  it('picks nothing with the click that ends a carry, and picks again on the next click', async () => {
    const tools = fakeTools([tool('a')]);
    renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} />);
    const a = screen.getByRole('button', { name: 'a' });
    fireEvent.pointerDown(a, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.click(a);
    expect(tools.setActive).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 0));
    fireEvent.click(a);
    expect(tools.setActive).toHaveBeenCalledWith('a');
  });
});
