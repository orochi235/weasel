/** Two `useContributions` callers under one `<ActionsProvider>` each keep the holds their own entries declare. */
import { describe, it, expect } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { capabilitiesAllowing } from '@weasel-js/modes';
import { buildRuleCtx } from '../eligibility/ruleCtx';
import { useRef, type ReactNode } from 'react';
import { ActionsProvider, useActionsRegistry } from '../interactions/actions/ActionsProvider';
import type { ActionsRegistry } from '../interactions/actions/registry';
import { DepRegistryProvider, useDepSource } from '../interactions/actions/depRegistry';
import { ActiveToolContextProvider, useActiveToolContext, type ActiveToolContextValue } from '../interactions/actions/activeToolContext';
import { useGestureDispatcher } from '../interactions/dispatcher/useGestureDispatcher';
import { useContributions } from './useContributions';
import type { Contribution, HotkeyTrigger } from './types';

const holds = (id: string, offhand: HotkeyTrigger): Contribution<never> => ({ id, eligibility: { focus: true, offhand } });
const HAND = [holds('hand', 'space')];
const LOUPE = [holds('loupe', 'l')];

let tool: ActiveToolContextValue;
let registry: ActionsRegistry;

const LIMITED = buildRuleCtx({
  focused: true, selection: [], multiActive: false, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
  action: { kind: null, id: null }, hover: null, mode: 'limited', allowedCapabilities: capabilitiesAllowing([]),
});

function Dispatcher(): ReactNode {
  const ref = useRef<HTMLCanvasElement | null>(null);
  registry = useActionsRegistry()!;
  tool = useActiveToolContext();
  const ctx = tool;
  useDepSource('activeTool', () => ctx);
  useGestureDispatcher({ canvasRef: ref, actions: registry, entriesById: new Map(), getRuleCtx: () => LIMITED });
  return <canvas ref={ref} />;
}

function Caller({ entries }: { entries: readonly Contribution<never>[] }): ReactNode {
  useContributions({ entries, focused: null });
  return null;
}

function App({ callers }: { callers: readonly (readonly Contribution<never>[])[] }): ReactNode {
  return (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          <Dispatcher />
          {callers.map((entries, i) => <Caller key={i} entries={entries} />)}
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
}

/** The tools held while `key` is down, having let it go. */
function heldBy(key: string): readonly string[] {
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key })); });
  const held = tool.hotkeyStack;
  act(() => { window.dispatchEvent(new KeyboardEvent('keyup', { key })); });
  expect(tool.hotkeyStack).toEqual([]);
  return held;
}

const offhands = () => registry.list().filter((a) => a.id === 'tool.offhand');

describe('useOffhandAction, from several callers under one provider', () => {
  it('engages the hold tool of each', () => {
    render(<App callers={[HAND, LOUPE]} />);
    expect(heldBy(' ')).toEqual(['hand']);
    expect(heldBy('l')).toEqual(['loupe']);
    expect(offhands()).toHaveLength(1);
  });

  it('keeps the rest when one unmounts, whichever it is', () => {
    const view = render(<App callers={[HAND, LOUPE]} />);
    view.rerender(<App callers={[HAND]} />);
    expect(heldBy(' ')).toEqual(['hand']);
    expect(heldBy('l')).toEqual([]);
    view.rerender(<App callers={[]} />);
    expect(heldBy(' ')).toEqual([]);
    expect(offhands()).toHaveLength(0);
  });

  it('rebinds both under their own override ids', () => {
    render(<App callers={[HAND, LOUPE]} />);
    act(() => { registry.overrideBindings({ 'tool.offhand.hand': { kind: 'keyHeld', key: 'h' } }); });
    expect(heldBy(' ')).toEqual([]);
    expect(heldBy('h')).toEqual(['hand']);
    expect(heldBy('l')).toEqual(['loupe']);
  });

  it('gives a key two of them bind to the newest', () => {
    render(<App callers={[HAND, [holds('loupe', 'space')]]} />);
    expect(heldBy(' ')).toEqual(['loupe']);
  });

  it('skips a barred tool when choosing a contested hold', () => {
    const barred: Contribution<never> = { id: 'barred', eligibility: { offhand: 'space', capabilities: ['path.edit'] } };
    render(<App callers={[HAND, [barred]]} />);
    expect(heldBy(' ')).toEqual(['hand']);
  });

  it('lets an older hold through when the newer hold for the same tool is barred', () => {
    const barred: Contribution<never> = { id: 'hand', eligibility: { offhand: 'space', capabilities: ['path.edit'] } };
    render(<App callers={[HAND, [barred]]} />);
    expect(heldBy(' ')).toEqual(['hand']);
  });

  it('keeps mount precedence when the older caller updates its holds', () => {
    const loupe = [holds('loupe', 'space')];
    const view = render(<App callers={[HAND, loupe]} />);
    view.rerender(<App callers={[[...HAND, holds('other', 'o')], loupe]} />);
    expect(heldBy(' ')).toEqual(['loupe']);
    expect(heldBy('o')).toEqual(['other']);
  });

  it('lists case variants of the same hold once', () => {
    render(<App callers={[LOUPE, [holds('loupe', 'L')]]} />);
    expect(offhands()[0]!.defaultBinding).toHaveLength(1);
  });

  it('lists a hold two of them declare once', () => {
    render(<App callers={[HAND, HAND]} />);
    expect(offhands()[0]!.defaultBinding).toHaveLength(1);
    expect(heldBy(' ')).toEqual(['hand']);
  });
});
