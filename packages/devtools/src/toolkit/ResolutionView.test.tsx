import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { type Tool } from '@weasel-js/core';
import { createDispatcher, type Action, type ResolvedBindingOverrides } from '@weasel-js/routing';
import { hitPredicate } from '@weasel-js/gestures';
import type { InputEvent } from '@weasel-js/gestures';
import { ResolutionView } from './ResolutionView';

// ─────────────────────────────────────────────────────────────────────────
// Fixture: three tools whose drag bindings all match the same press, so the
// view has something to rank. `select` is active, `viewport` is ambient —
// which is the pair that shows scope beating specificity (viewport's bare
// drag is LESS specific and still can't win, because active outranks
// ambient before specificity is consulted).
// ─────────────────────────────────────────────────────────────────────────

const isAnchor = hitPredicate((hit: unknown): boolean =>
  (hit as { kind?: string } | undefined)?.kind === 'anchor');

const TOOLS: readonly Tool[] = [
  {
    id: 'select',
    eligibility: { focus: true },
    bindings: [{ spec: { kind: 'drag', target: 'selected-body' }, actionId: 'move' }],
  },
  {
    id: 'pen',
    eligibility: { focus: true },
    bindings: [
      { spec: { kind: 'drag', target: { kindOf: isAnchor } }, actionId: 'pen.adjust' },
      // A string `affordance:` target — this is what the view walks to
      // learn which chrome kinds exist, so the picker can offer them.
      { spec: { kind: 'click', target: 'affordance:anchor' }, actionId: 'pen.select' },
      { spec: { kind: 'key', key: ['Delete', 'Backspace'] }, actionId: 'pen.select' },
    ],
  },
  {
    id: 'viewport',
    eligibility: { always: true },
    bindings: [
      { spec: { kind: 'drag' }, actionId: 'viewport.dragPan' },
      { spec: { kind: 'wheel', direction: 'up' }, actionId: 'viewport.zoomIn' },
      { spec: { kind: 'drag', button: 'middle' }, actionId: 'viewport.middlePan' },
    ],
  },
];

const UNDO: Action = {
  id: 'undo',
  label: 'undo',
  defaultBinding: { kind: 'key', key: 'z', mods: { mod: true } },
  invoker: { timing: 'immediate', run: () => {} },
};

const ACTIONS: readonly Action[] = [
  'move', 'pen.adjust', 'pen.select', 'viewport.dragPan', 'viewport.zoomIn', 'viewport.middlePan',
].map((id) => ({
  id,
  label: id,
  invoker: { timing: 'immediate' as const, run: () => {} },
}));

function renderView(
  activeToolId = 'select',
  props: { apple?: boolean; actions?: readonly Action[]; bindingOverrides?: ResolvedBindingOverrides } = {},
) {
  return render(
    <ResolutionView
      tools={TOOLS}
      actions={props.actions ?? ACTIONS}
      activeToolId={activeToolId}
      apple={props.apple ?? false}
      {...(props.bindingOverrides ? { bindingOverrides: props.bindingOverrides } : {})}
    />,
  );
}

/** The `?` caveat badges. */
function predicateBadges(container: HTMLElement): Element[] {
  return within(container).queryAllByRole('img', { name: 'Approximate' });
}

/** Opens the kit Select labelled `label` and picks the option named `option`. */
function choose(label: string, option: string): void {
  act(() => { fireEvent.click(screen.getByRole('button', { name: new RegExp(`${label}$`) })); });
  fireEvent.click(screen.getByRole('option', { name: option }));
}

/** Opens the target combo box and picks the option named `option`. */
function chooseTarget(option: string): void {
  act(() => { fireEvent.click(screen.getByRole('button', { name: /Show options/ })); });
  fireEvent.click(screen.getByRole('option', { name: option }));
}

/** Types `text` into the target combo box and commits it with Enter. */
function typeTarget(text: string): void {
  const input = screen.getByRole('combobox', { name: 'target' });
  act(() => { fireEvent.change(input, { target: { value: text } }); });
  act(() => { fireEvent.keyDown(input, { key: 'Enter' }); });
}

function verdictCells(text: string): HTMLElement[] {
  return screen.queryAllByRole('cell', { name: text });
}

describe('ResolutionView', () => {
  it('shows the canvas resolver’s candidate even when the catalog has a different tool', () => {
    const liveTool = TOOLS.find((tool) => tool.id === 'viewport')!;
    render(
      <ResolutionView tools={[TOOLS[0]!]} actions={ACTIONS} activeToolId="select" resolve={(input) =>
        createDispatcher().resolveAll(input, {
          actions: { list: () => ACTIONS },
          depRegistry: { register: () => () => {}, get: () => undefined },
          entriesById: new Map([['viewport', liveTool]]),
          activeToolId: 'select',
          hotkeyStack: [],
          apple: false,
        })} />,
    );
    expect(screen.getByRole('row', { name: /viewport\.dragPan/ }).textContent).toContain('fires');
    expect(screen.queryByRole('row', { name: /move/ })).toBeNull();
  });

  it('follows a canvas whose answer changes while no prop does', async () => {
    const liveTool = TOOLS.find((tool) => tool.id === 'viewport')!;
    let enabled = true;
    const moveAction = { ...ACTIONS.find((a) => a.id === 'viewport.dragPan')!, enabled: () => (enabled ? true : 'selection-required') };
    const actions = [moveAction];
    let reads = 0;
    const resolve = (input: InputEvent) => {
      reads++;
      return createDispatcher().resolveAll(input, {
        actions: { list: () => actions },
        depRegistry: { register: () => () => {}, get: () => undefined },
        entriesById: new Map([['viewport', liveTool]]),
        activeToolId: 'select',
        hotkeyStack: [],
        apple: false,
      });
    };
    render(<ResolutionView tools={[liveTool]} actions={actions} activeToolId="select" resolve={resolve} />);
    expect(screen.getByRole('row', { name: /viewport\.dragPan/ }).textContent).toContain('fires');
    enabled = false;
    await waitFor(() => expect(screen.getByRole('row', { name: /viewport\.dragPan/ }).textContent).toContain('disabled'), { timeout: 3000 });
    expect(reads).toBeGreaterThan(1);
  });

  it('marks exactly one candidate as firing and the rest as shadowed', () => {
    renderView();
    // Default input is drag on a selected body: select's `selected-body` drag
    // and viewport's bare drag both match.
    expect(verdictCells('fires')).toHaveLength(1);
    expect(verdictCells('shadowed').length).toBeGreaterThanOrEqual(1);
    // The winner is the active tool's action, not the ambient one — even
    // though both are eligible.
    expect(screen.getByRole('row', { name: /move/ }).textContent).toContain('fires');
    expect(screen.getByRole('row', { name: /viewport\.dragPan/ }).textContent)
      .toContain('shadowed');
  });

  it('reports the scope each candidate rides', () => {
    renderView();
    expect(verdictCells('active')).toHaveLength(1);
    expect(verdictCells('ambient')).toHaveLength(1);
  });

  it('badges predicate-target rows and leaves string-target rows unbadged', () => {
    // Under the default body target, `pen` contributes nothing: it is not the
    // active tool, and its `kindOf` predicate correctly declines a body target
    // anyway (there is no affordance hit to be an anchor). The two rows that
    // DO show are a string target and a bare no-target binding — neither is a
    // predicate, so neither gets the caveat.
    const { container, unmount } = renderView();
    expect(screen.getAllByRole('row')).toHaveLength(3); // header + 2 candidates
    expect(predicateBadges(container)).toHaveLength(0);
    unmount();

    // Make `pen` active and aim at the chrome kind its predicate accepts. Now
    // the predicate binding is a real candidate — and it is the only badged
    // row, with viewport's untargeted drag alongside it as the control.
    const withPen = renderView('pen');
    chooseTarget('chrome: anchor');
    const badges = predicateBadges(withPen.container);
    expect(badges).toHaveLength(1);
    expect(badges[0]!.closest('tr')!.textContent).toContain('pen.adjust');
    expect(screen.getByRole('row', { name: /viewport\.dragPan/ })).toBeTruthy();
  });

  it('picks the key a key event carries from the keys the bindings name', () => {
    renderView('pen');
    choose('gesture', 'key');
    expect(screen.getByRole('row', { name: /pen\.select/ }).textContent).toContain('fires');
    choose('key', 'Delete');
    expect(screen.getByRole('row', { name: /pen\.select/ }).textContent).toContain('fires');
  });

  it('resolves held-key and hover bindings, each hover that matches firing', () => {
    const tools: Tool[] = [
      { id: 'hand', eligibility: { always: true }, bindings: [{ spec: { kind: 'keyHeld', key: 'h' }, actionId: 'hand.hold' }] },
      { id: 'preview', eligibility: { always: true }, bindings: [{ spec: { kind: 'hover' }, actionId: 'preview.show' }] },
      { id: 'guide', eligibility: { always: true }, bindings: [{ spec: { kind: 'hover' }, actionId: 'guide.show' }] },
    ];
    const actions = ['hand.hold', 'preview.show', 'guide.show'].map((id) => ({ id, label: id, invoker: { timing: 'immediate' as const, run: () => {} } }));
    render(<ResolutionView tools={tools} actions={actions} activeToolId="" apple={false} />);
    choose('gesture', 'keyHeld');
    expect(screen.getByRole('row', { name: /hand\.hold/ }).textContent).toContain('fires');
    choose('gesture', 'hover');
    expect(screen.getByRole('row', { name: /preview\.show/ }).textContent).toContain('fires');
    expect(screen.getByRole('row', { name: /guide\.show/ }).textContent).toContain('fires');
  });

  it('resolves a held Space binding and a binding matched by physical key', () => {
    const tools: Tool[] = [
      { id: 'hand', eligibility: { always: true }, bindings: [{ spec: { kind: 'keyHeld', key: 'Space' }, actionId: 'hand.hold' }] },
      { id: 'grid', eligibility: { always: true }, bindings: [{ spec: { kind: 'key', key: '#', code: 'Digit3', mods: { shift: true } }, actionId: 'grid.toggle' }] },
    ];
    const actions = ['hand.hold', 'grid.toggle'].map((id) => ({ id, label: id, invoker: { timing: 'immediate' as const, run: () => {} } }));
    render(<ResolutionView tools={tools} actions={actions} activeToolId="" apple={false} />);
    choose('gesture', 'keyHeld');
    expect(screen.getByRole('row', { name: /hand\.hold/ }).textContent).toContain('fires');
    choose('gesture', 'key');
    fireEvent.click(screen.getByRole('button', { name: 'shift' }));
    choose('key', 'Digit3');
    expect(screen.getByRole('row', { name: /grid\.toggle/ }).textContent).toContain('fires');
  });

  it('resolves a directional wheel binding for the direction picked', () => {
    renderView();
    choose('gesture', 'wheel');
    expect(screen.getByText('No binding matches this input.')).toBeTruthy();
    choose('direction', 'up');
    expect(screen.getByRole('row', { name: /viewport\.zoomIn/ }).textContent).toContain('fires');
  });

  it('resolves a middle-button drag binding for the button picked', () => {
    renderView();
    expect(screen.queryByRole('row', { name: /viewport\.middlePan/ })).toBeNull();
    choose('button', 'middle');
    expect(screen.getByRole('row', { name: /viewport\.middlePan/ }).textContent).toContain('fires');
    expect(screen.queryByRole('row', { name: /viewport\.dragPan/ })).toBeNull();
  });

  it('reads a mod binding as Cmd on an Apple platform and as Ctrl elsewhere', () => {
    const undoRow = () => screen.queryByRole('row', { name: /undo/ });
    const apple = renderView('select', { apple: true, actions: [...ACTIONS, UNDO] });
    choose('gesture', 'key');
    choose('key', 'z');
    fireEvent.click(screen.getByRole('button', { name: 'meta' }));
    expect(undoRow()?.textContent).toContain('fires');
    apple.unmount();

    renderView('select', { apple: false, actions: [...ACTIONS, UNDO] });
    choose('gesture', 'key');
    choose('key', 'z');
    fireEvent.click(screen.getByRole('button', { name: 'meta' }));
    expect(undoRow()).toBeNull();
  });

  it('resolves a remapped tool binding on its new key, not its default', () => {
    // pen's third binding, `pen#2`, is the Delete/Backspace key; remap it to `x`.
    renderView('pen', { bindingOverrides: new Map([['pen#2', { kind: 'key', key: 'x' }]]) });
    choose('gesture', 'key');
    choose('key', 'x');
    expect(screen.getByRole('row', { name: /pen\.select/ }).textContent).toContain('fires');
  });

  it('offers a target only an action binds, and resolves the action there', () => {
    const editText: Action = {
      id: 'text.edit',
      label: 'text.edit',
      defaultBinding: { kind: 'doubleClick', target: 'kind:text' },
      invoker: { timing: 'immediate', run: () => {} },
    };
    renderView('select', { actions: [...ACTIONS, editText] });
    choose('gesture', 'doubleClick');
    chooseTarget('node: text, unselected');
    expect(screen.getByRole('row', { name: /text\.edit/ }).textContent).toContain('fires');
  });

  it('falls back to the default target when the tool set stops offering the picked one', () => {
    const { rerender } = renderView('select');
    chooseTarget('chrome: anchor');
    rerender(<ResolutionView tools={TOOLS.filter((t) => t.id !== 'pen')} actions={ACTIONS} activeToolId="select" apple={false} />);
    expect(screen.getByRole('row', { name: /move/ }).textContent).toContain('fires');
  });

  it('offers a node kind both selected and not, so a kind binding meets a selection-agnostic one', () => {
    const tools: Tool[] = [
      { id: 'select', eligibility: { always: true }, bindings: [
        { spec: { kind: 'click', target: 'kind:text' }, actionId: 'text.pick' },
        { spec: { kind: 'click', target: 'selected-body' }, actionId: 'body.pick' },
      ] },
    ];
    const actions = ['text.pick', 'body.pick'].map((id) => ({ id, label: id, invoker: { timing: 'immediate' as const, run: () => {} } }));
    render(<ResolutionView tools={tools} actions={actions} activeToolId="select" apple={false} />);
    choose('gesture', 'click');
    chooseTarget('node: text, selected');
    expect(screen.getByRole('row', { name: /text\.pick/ })).toBeTruthy();
    expect(screen.getByRole('row', { name: /body\.pick/ })).toBeTruthy();
    chooseTarget('node: text, unselected');
    expect(screen.getByRole('row', { name: /text\.pick/ })).toBeTruthy();
    expect(screen.queryByRole('row', { name: /body\.pick/ })).toBeNull();
  });

  it('takes a typed chrome kind no binding spells, and keeps it while the tools change', () => {
    const isHandle = hitPredicate((hit: unknown): boolean => (hit as { kind?: string } | undefined)?.kind === 'resize-handle');
    const tools: Tool[] = [
      { id: 'select', eligibility: { always: true }, bindings: [{ spec: { kind: 'drag', target: { kindOf: isHandle } }, actionId: 'resize' }] },
    ];
    const actions = [{ id: 'resize', label: 'resize', invoker: { timing: 'immediate' as const, run: () => {} } }];
    const { rerender } = render(<ResolutionView tools={tools} actions={actions} activeToolId="select" apple={false} />);
    expect(screen.queryByRole('row', { name: /resize/ })).toBeNull();
    typeTarget('resize-handle');
    expect(screen.getByRole('row', { name: /resize/ }).textContent).toContain('fires');
    rerender(<ResolutionView tools={[...tools]} actions={actions} activeToolId="select" apple={false} />);
    expect(screen.getByRole('row', { name: /resize/ }).textContent).toContain('fires');
  });

  it('says so when nothing matches', () => {
    renderView();
    choose('gesture', 'contextMenu');
    expect(screen.getByText('No binding matches this input.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('matches only bindings whose required modifiers are held', () => {
    renderView();
    expect(verdictCells('fires')).toHaveLength(1);
    // Every fixture binding demands no modifiers, so holding shift rules them all out.
    fireEvent.click(screen.getByRole('button', { name: 'shift' }));
    expect(screen.getByRole('button', { name: 'shift' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('No binding matches this input.')).toBeTruthy();
  });

  it('holds one modifier alone on Alt-click, and every modifier on a second', () => {
    renderView();
    const pressed = () => ['shift', 'alt', 'meta', 'ctrl'].map((m) => screen.getByRole('button', { name: m }).getAttribute('aria-pressed'));
    fireEvent.click(screen.getByRole('button', { name: 'shift' }));
    fireEvent.click(screen.getByRole('button', { name: 'alt' }));
    fireEvent.click(screen.getByRole('button', { name: 'meta' }), { altKey: true });
    expect(pressed()).toEqual(['false', 'false', 'true', 'false']);
    fireEvent.click(screen.getByRole('button', { name: 'meta' }), { altKey: true });
    expect(pressed()).toEqual(['true', 'true', 'true', 'true']);
  });
});
