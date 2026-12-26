import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent, act } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { ToolPalette } from './ToolPalette';
import { declaredToolShortcuts, toolSet } from '@weasel-js/routing';
import { type Tool, type ToolsApi } from '@weasel-js/core';
import { createModeRegistry } from '@weasel-js/modes';
import { DEFAULT_MODES } from '@weasel-js/modes/presets/default';

/** Editing's palette group order: selection, navigation, then the tools that make things. */
const GROUP_ORDER = ['select', 'view', 'shape'];

function fakeTool(id: string, group?: string, label?: string): Tool {
  return {
    id,
    presentation: { label: label ?? id, group },
  } as Tool;
}

function fakeTools(list: Tool[], active: string | null = null): ToolsApi {
  const registry: Record<string, Tool> = {};
  for (const t of list) registry[t.id] = t;
  return {
    active: active ?? (list[0]?.id ?? ''),
    registry,
    shortcuts: declaredToolShortcuts(registry),
    setActive: vi.fn(),
    // ToolsApi has more members; component only reads active/registry/shortcuts/setActive.
  } as unknown as ToolsApi;
}

describe('ToolPalette', () => {
  it('renders one button per tool', () => {
    const tools = fakeTools([fakeTool('select'), fakeTool('hand')]);
    renderWithIcons(<ToolPalette tools={tools} />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('leaves out a tool whose presentation says hide', () => {
    const tools = fakeTools([
      fakeTool('select'),
      { id: 'scrub', presentation: { label: 'Scrub', hide: true } } as Tool,
    ]);
    renderWithIcons(<ToolPalette tools={tools} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByText('Scrub')).toBeNull();
  });

  it('shows only the tools include accepts, under its own name', () => {
    const tools = fakeTools([fakeTool('select'), fakeTool('trim', undefined, 'Trim')]);
    renderWithIcons(<ToolPalette tools={tools} include={(t) => t.id === 'trim'} aria-label="Path tools" />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('toolbar', { name: 'Path tools' })).toBeTruthy();
  });

  it('shows only the tools a set names', () => {
    const tools = fakeTools([fakeTool('select'), fakeTool('trim', undefined, 'Trim'), fakeTool('extend', undefined, 'Extend')]);
    renderWithIcons(<ToolPalette tools={tools} include={toolSet('stroke', ['trim', toolSet('more', ['extend'])])} />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.queryByText('Trim')).toBeTruthy();
  });

  it('shows the tool label from presentation', () => {
    const tools = fakeTools([fakeTool('select', undefined, 'Select')]);
    renderWithIcons(<ToolPalette tools={tools} />);
    expect(screen.getByText('Select')).toBeTruthy();
  });

  it('falls back to id when presentation.label is absent', () => {
    const tools = fakeTools([{ id: 'mystery' } as Tool]);
    renderWithIcons(<ToolPalette tools={tools} />);
    expect(screen.getByText('mystery')).toBeTruthy();
  });

  it('marks the active tool with aria-current', () => {
    const tools = fakeTools([fakeTool('a'), fakeTool('b')], 'b');
    renderWithIcons(<ToolPalette tools={tools} />);
    const aBtn = screen.getByRole('button', { name: /^a/ });
    const bBtn = screen.getByRole('button', { name: /^b/ });
    expect(aBtn.getAttribute('aria-current')).toBeNull();
    expect(bBtn.getAttribute('aria-current')).toBe('true');
  });

  it('clicking a button dispatches tools.setActive(id)', () => {
    const tools = fakeTools([fakeTool('select'), fakeTool('hand')], 'select');
    renderWithIcons(<ToolPalette tools={tools} />);
    fireEvent.click(screen.getByRole('button', { name: /^hand/ }));
    expect(tools.setActive).toHaveBeenCalledWith('hand');
  });

  it('root has role="toolbar" with an accessible name', () => {
    const tools = fakeTools([fakeTool('select')]);
    const { container } = renderWithIcons(<ToolPalette tools={tools} />);
    const root = container.querySelector('[role="toolbar"]');
    expect(root).toBeTruthy();
    expect(root?.getAttribute('aria-label')).toBeTruthy();
  });
});

describe('ToolPalette — grouping', () => {
  it('renders groups in groupOrder, then the rest in registry order', () => {
    const tools = fakeTools([
      fakeTool('text', 'type'),
      fakeTool('select', 'select'),
      fakeTool('hand', 'view'),
      fakeTool('rect', 'shape'),
      fakeTool('lasso', 'select'),
    ]);
    renderWithIcons(<ToolPalette tools={tools} groupOrder={GROUP_ORDER} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      expect.stringContaining('select'),
      expect.stringContaining('lasso'),
      expect.stringContaining('hand'),
      expect.stringContaining('rect'),
      expect.stringContaining('text'),
    ]);
  });

  it('puts tools with unknown groups after known ones but before misc', () => {
    const tools = fakeTools([
      fakeTool('select', 'select'),
      { id: 'orphan', presentation: { label: 'Orphan' } } as Tool,
      fakeTool('weird', 'experimental'),
      fakeTool('hand', 'view'),
    ]);
    renderWithIcons(<ToolPalette tools={tools} groupOrder={GROUP_ORDER} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      expect.stringContaining('select'),
      expect.stringContaining('hand'),
      expect.stringContaining('weird'),
      expect.stringContaining('Orphan'),
    ]);
  });

  it('orders groups and tools by an include set when given no order of its own', () => {
    const tools = fakeTools([
      fakeTool('rect', 'shape'),
      fakeTool('hand', 'view'),
      fakeTool('lasso', 'select'),
      fakeTool('select', 'select'),
    ]);
    const include = toolSet('all', [toolSet('select', ['select', 'lasso']), toolSet('view', ['hand']), toolSet('shape', ['rect'])]);
    renderWithIcons(<ToolPalette tools={tools} include={include} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      expect.stringContaining('select'),
      expect.stringContaining('lasso'),
      expect.stringContaining('hand'),
      expect.stringContaining('rect'),
    ]);
  });

  it('tools without presentation.group go into the implicit misc bucket (last)', () => {
    const tools = fakeTools([
      fakeTool('select', 'select'),
      { id: 'orphan', presentation: { label: 'Orphan' } } as Tool,
    ]);
    renderWithIcons(<ToolPalette tools={tools} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons[buttons.length - 1].textContent).toContain('Orphan');
  });

  it('honors an explicit groupOrder prop', () => {
    const tools = fakeTools([
      fakeTool('text', 'type'),
      fakeTool('select', 'select'),
      fakeTool('hand', 'view'),
      fakeTool('rect', 'shape'),
    ]);
    renderWithIcons(<ToolPalette tools={tools} groupOrder={['select', 'view', 'shape', 'type']} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual([
      expect.stringContaining('select'),
      expect.stringContaining('hand'),
      expect.stringContaining('rect'),
      expect.stringContaining('text'),
    ]);
  });

  it('separates groups with a visible divider', () => {
    const tools = fakeTools([
      fakeTool('select', 'select'),
      fakeTool('rect', 'shape'),
    ]);
    renderWithIcons(<ToolPalette tools={tools} />);
    expect(screen.getAllByRole('separator').length).toBeGreaterThanOrEqual(1);
  });
});

describe('ToolPalette — shortcuts', () => {
  function withKeybinding(id: string, keybinding: { key: string; mod?: boolean; shift?: boolean; alt?: boolean }): Tool {
    return { id, keybinding, presentation: { label: id, group: 'select' } } as Tool;
  }

  it('shows shortcut derived from keybinding', () => {
    const tools = fakeTools([withKeybinding('select', { key: 'v' })]);
    renderWithIcons(<ToolPalette tools={tools} />);
    expect(screen.getByText('V')).toBeTruthy();
  });

  it('button tooltip combines label and shortcut', () => {
    const tools = fakeTools([withKeybinding('select', { key: 'v' })]);
    renderWithIcons(<ToolPalette tools={tools} />);
    const btn = screen.getByRole('button', { name: /select/i });
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => btn.focus());
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toMatch(/select/i);
    expect(tip.textContent).toMatch(/V/);
  });

  it('button tooltip is just the label when no shortcut is available', () => {
    const tool = { id: 'select', presentation: { label: 'Select', group: 'select' } } as Tool;
    const tools = fakeTools([tool]);
    renderWithIcons(<ToolPalette tools={tools} />);
    const btn = screen.getByRole('button', { name: /select/i });
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => btn.focus());
    expect(screen.getByRole('tooltip').textContent).toBe('Select');
  });

  it('button tooltip reads the description in place of the label', () => {
    const tool = { id: 'select', keybinding: { key: 'v' }, presentation: { label: 'Select', description: 'Pick things up', group: 'select' } } as Tool;
    renderWithIcons(<ToolPalette tools={fakeTools([tool])} />);
    const btn = screen.getByRole('button', { name: /select/i });
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => btn.focus());
    expect(screen.getByRole('tooltip').textContent).toBe('Pick things up (V)');
  });

  it('leaves the shortcut chip out of the button name', () => {
    const tools = fakeTools([withKeybinding('select', { key: 'v' })]);
    renderWithIcons(<ToolPalette tools={tools} />);
    expect(screen.getByRole('button', { name: 'select' })).toBeTruthy();
  });
});

describe('ToolPalette — orientation', () => {
  const tools = () => fakeTools([fakeTool('select'), fakeTool('hand')]);

  it('tells assistive tech which way the toolbar runs', () => {
    const { unmount } = renderWithIcons(<ToolPalette tools={tools()} />);
    expect(screen.getByRole('toolbar').getAttribute('aria-orientation')).toBe('vertical');
    unmount();
    renderWithIcons(<ToolPalette tools={tools()} orientation="horizontal" />);
    expect(screen.getByRole('toolbar').getAttribute('aria-orientation')).toBe('horizontal');
  });

  it('claims no single direction for a grid', () => {
    renderWithIcons(<ToolPalette tools={tools()} columns={2} />);
    expect(screen.getByRole('toolbar').hasAttribute('aria-orientation')).toBe(false);
  });
});

describe('ToolPalette — keyboard nav', () => {
  function fiveTools() {
    return fakeTools(['a', 'b', 'c', 'd', 'e'].map((id) => fakeTool(id, 'select', id.toUpperCase())));
  }

  it('only the active tool has tabIndex=0 initially; others tabIndex=-1', () => {
    const tools = fakeTools([fakeTool('a', 'select'), fakeTool('b', 'select')], 'b');
    renderWithIcons(<ToolPalette tools={tools} />);
    const a = screen.getByRole('button', { name: /^a/i }) as HTMLButtonElement;
    const b = screen.getByRole('button', { name: /^b/i }) as HTMLButtonElement;
    expect(a.tabIndex).toBe(-1);
    expect(b.tabIndex).toBe(0);
  });

  it('falls back to the first tool when no active tool', () => {
    const tools = fakeTools([fakeTool('a', 'select'), fakeTool('b', 'select')], null);
    renderWithIcons(<ToolPalette tools={tools} />);
    const a = screen.getByRole('button', { name: /^a/i }) as HTMLButtonElement;
    const b = screen.getByRole('button', { name: /^b/i }) as HTMLButtonElement;
    expect(a.tabIndex).toBe(0);
    expect(b.tabIndex).toBe(-1);
  });

  it('ArrowDown / ArrowRight moves focus to the next tool', () => {
    const tools = fiveTools();
    renderWithIcons(<ToolPalette tools={tools} />);
    const a = screen.getByRole('button', { name: /^A/ });
    const b = screen.getByRole('button', { name: /^B/ });
    act(() => a.focus());
    fireEvent.keyDown(a, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(b);
  });

  it('ArrowUp / ArrowLeft moves focus to the previous tool', () => {
    const tools = fiveTools();
    renderWithIcons(<ToolPalette tools={tools} />);
    const a = screen.getByRole('button', { name: /^A/ });
    const b = screen.getByRole('button', { name: /^B/ });
    act(() => b.focus());
    fireEvent.keyDown(b, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(a);
  });

  it('Home focuses the first tool, End focuses the last', () => {
    const tools = fiveTools();
    renderWithIcons(<ToolPalette tools={tools} />);
    const a = screen.getByRole('button', { name: /^A/ });
    const c = screen.getByRole('button', { name: /^C/ });
    const e = screen.getByRole('button', { name: /^E/ });
    act(() => c.focus());
    fireEvent.keyDown(c, { key: 'End' });
    expect(document.activeElement).toBe(e);
    fireEvent.keyDown(e, { key: 'Home' });
    expect(document.activeElement).toBe(a);
  });

  it('focus wraps from last to first on ArrowDown, first to last on ArrowUp', () => {
    const tools = fiveTools();
    renderWithIcons(<ToolPalette tools={tools} />);
    const a = screen.getByRole('button', { name: /^A/ });
    const e = screen.getByRole('button', { name: /^E/ });
    act(() => e.focus());
    fireEvent.keyDown(e, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(a);
    act(() => a.focus());
    fireEvent.keyDown(a, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(e);
  });
});

describe('ToolPalette — mode eligibility', () => {
  /**
   * Builds a fake Tool with capability tags so eligibility works.
   * The 'node.select' tag is allowed in NORMAL but not PATH_EDIT;
   * 'anchors.edit' is allowed in PATH_EDIT.
   * 'view.navigate' (the hand tool) is always allowed.
   */
  function toolWithCaps(id: string, capabilities: string[], group = 'select'): Tool {
    return { id, eligibility: { focus: true, capabilities }, presentation: { label: id, group } } as Tool;
  }

  const selectTool = toolWithCaps('select', ['node.select']);
  const anchorTool = toolWithCaps('anchor-edit', ['anchors.edit'], 'draw');
  const handTool   = toolWithCaps('hand', ['view.navigate'], 'view');

  function makeTools(...list: Tool[]): ToolsApi {
    const registry: Record<string, Tool> = {};
    for (const t of list) registry[t.id] = t;
    return { active: list[0]?.id ?? '', registry, shortcuts: declaredToolShortcuts(registry), setActive: vi.fn() } as unknown as ToolsApi;
  }

  it('when mode is "normal", select and hand tools are not aria-disabled', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    // selectTool ('node.select') and handTool ('view.navigate') are both eligible in normal mode.
    const tools = makeTools(selectTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} />);
    const buttons = screen.getAllByRole('button');
    for (const btn of buttons) {
      expect(btn.getAttribute('aria-disabled')).toBeNull();
      expect((btn as HTMLButtonElement).disabled).toBe(false);
    }
  });

  it('when mode is "path-edit", select tool is aria-disabled and ineligible; anchor-edit is not', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'path-edit' });
    const tools = makeTools(selectTool, anchorTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} />);

    const selectBtn = screen.getByRole('button', { name: /select/i });
    expect(selectBtn.getAttribute('aria-disabled')).toBe('true');

    const anchorBtn = screen.getByRole('button', { name: /anchor/i });
    expect(anchorBtn.getAttribute('aria-disabled')).toBeNull();
  });

  it('redraws eligibility and the reason when the mode changes', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    const tools = makeTools(selectTool, anchorTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} />);
    expect(screen.getByRole('button', { name: /select/i }).getAttribute('aria-disabled')).toBeNull();
    act(() => { reg.setMode('path-edit'); });
    const selectBtn = screen.getByRole('button', { name: /select/i });
    expect(selectBtn.getAttribute('aria-disabled')).toBe('true');
    expect(selectBtn.getAttribute('aria-description')).toMatch(/path-edit/);
  });

  it('gives a stack menu row the mode reason its tool is disabled for', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'path-edit' });
    const tools = makeTools(anchorTool, selectTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} stacks={[['anchor-edit', 'select']]} />);
    fireEvent.click(screen.getByRole('button', { name: /anchor/i }), { detail: 1 });
    expect(screen.getByRole('menuitem', { name: /select/i })).toHaveAttribute('aria-description', 'disabled in path-edit mode');
  });

  it('gives a tool the mode disables none of the carry-source styling', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'path-edit' });
    const tools = makeTools(selectTool, anchorTool, handTool);
    const carryTool = (t: Tool) => ({ type: 'test/tool', value: t.id });
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} carryTool={carryTool} />);
    const carrying = (name: RegExp) => screen.getByRole('button', { name }).className.includes('carrySource');
    expect(carrying(/anchor/i)).toBe(true);
    expect(carrying(/select/i)).toBe(false);
  });

  it('cancels a carry when the palette is disabled partway through', () => {
    const tools = makeTools(selectTool, handTool);
    const carryTool = (t: Tool) => ({ type: 'test/tool', value: t.id });
    const ghost = () => <span data-testid="ghost" />;
    const { rerender } = renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} carryGhost={ghost} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: /select/i }), { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 60, clientY: 40 });
    expect(screen.queryByTestId('ghost')).not.toBeNull();
    rerender(<ToolPalette tools={tools} carryTool={carryTool} carryGhost={ghost} disabled />);
    expect(screen.queryByTestId('ghost')).toBeNull();
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 60, clientY: 40 });
  });

  it("swallows the release's click of a carry the window's losing focus canceled", () => {
    const tools = makeTools(selectTool, handTool);
    const carryTool = (t: Tool) => ({ type: 'test/tool', value: t.id });
    renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} />);
    const select = screen.getByRole('button', { name: /select/i });
    fireEvent.pointerDown(select, { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 60, clientY: 40 });
    act(() => { window.dispatchEvent(new Event('blur')); });
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.click(select);
    expect(tools.setActive).not.toHaveBeenCalledWith('select');
    fireEvent.click(select);
    expect(tools.setActive).toHaveBeenCalledWith('select');
  });

  it('stops waiting on a canceled carry\'s release when it unmounts, so a later click still arrives', () => {
    const tools = makeTools(selectTool, handTool);
    const carryTool = (t: Tool) => ({ type: 'test/tool', value: t.id });
    const { unmount } = renderWithIcons(<ToolPalette tools={tools} carryTool={carryTool} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: /select/i }), { button: 0, buttons: 1, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { button: 0, buttons: 1, pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.keyDown(window, { key: 'Escape' });
    unmount();
    fireEvent.pointerUp(document, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    const elsewhere = document.body.appendChild(document.createElement('button'));
    const heard = vi.fn();
    elsewhere.addEventListener('click', heard);
    fireEvent.click(elsewhere);
    elsewhere.remove();
    expect(heard).toHaveBeenCalledOnce();
  });

  it('ineligible button does not invoke setActive when clicked', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'path-edit' });
    const tools = makeTools(selectTool, anchorTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} />);

    const selectBtn = screen.getByRole('button', { name: /select/i });
    fireEvent.click(selectBtn);
    expect(tools.setActive).not.toHaveBeenCalledWith('select');
  });

  it('arrow keys land on an ineligible tool, where its reason is read, without choosing it', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'path-edit' });
    // DOM order follows group order: select ('select', ineligible here),
    // hand ('view'), anchor-edit ('draw').
    const tools = makeTools(selectTool, anchorTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} groupOrder={GROUP_ORDER} />);
    const selectBtn = screen.getByRole('button', { name: /select/i });
    const handBtn = screen.getByRole('button', { name: /hand/i });

    act(() => handBtn.focus());
    fireEvent.keyDown(handBtn, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(selectBtn);
    fireEvent.keyDown(selectBtn, { key: 'Enter' });
    fireEvent.click(selectBtn);
    expect(tools.setActive).not.toHaveBeenCalled();

    fireEvent.keyDown(selectBtn, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(handBtn);
  });

  it('Home / End land on the first and last tools, eligible or not', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'path-edit' });
    const tools = makeTools(selectTool, anchorTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} groupOrder={GROUP_ORDER} />);
    const anchorBtn = screen.getByRole('button', { name: /anchor/i });
    const selectBtn = screen.getByRole('button', { name: /select/i });

    act(() => anchorBtn.focus());
    fireEvent.keyDown(anchorBtn, { key: 'Home' });
    expect(document.activeElement).toBe(selectBtn);
    fireEvent.keyDown(selectBtn, { key: 'End' });
    expect(document.activeElement).toBe(anchorBtn);
  });

  it('the tab stop stays on an ineligible active tool', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'path-edit' });
    // `makeTools` makes the first tool active — here, the ineligible one.
    const tools = makeTools(selectTool, anchorTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} groupOrder={GROUP_ORDER} />);
    const selectBtn = screen.getByRole('button', { name: /select/i }) as HTMLButtonElement;
    const handBtn = screen.getByRole('button', { name: /hand/i }) as HTMLButtonElement;
    expect(selectBtn.tabIndex).toBe(0);
    expect(handBtn.tabIndex).toBe(-1);
  });

  it('with ineligible="hide", renders only the tools the mode allows', () => {
    const reg = createModeRegistry({ modes: DEFAULT_MODES, initial: 'path-edit' });
    const tools = makeTools(selectTool, anchorTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} modeRegistry={reg} ineligible="hide" />);
    expect(screen.queryByRole('button', { name: /select/i })).toBeNull();
    expect(screen.getByRole('button', { name: /anchor/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /hand/i })).toBeTruthy();
  });

  it('when modeRegistry is omitted, all tools are eligible (fallback behaviour)', () => {
    // PATH_EDIT would normally disable 'select', but no registry means all eligible.
    const tools = makeTools(selectTool, anchorTool, handTool);
    renderWithIcons(<ToolPalette tools={tools} />);
    const buttons = screen.getAllByRole('button');
    for (const btn of buttons) {
      expect(btn.getAttribute('aria-disabled')).toBeNull();
    }
  });
});
