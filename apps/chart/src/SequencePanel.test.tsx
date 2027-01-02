import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { createScene, createToolOptionValues, declaredToolShortcuts, type Tool, type ToolsApi } from '@weasel-js/core';
import { findStep, sequenceRootOf, sequenceSpecs, sequenceTools, type SeqFragment, type SequenceData } from '@weasel-js/diagram';
import { CHART_LAYERS, CHART_REGISTRY, type ChartData, type ChartLayer, type ChartPose } from './chartDocument';
import { isSequenceTool, SequencePanel } from './SequencePanel';
import { renderWithIcons } from './testIcons';

afterEach(cleanup);

const DATA: SequenceData = {
  participants: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
  steps: [
    { kind: 'message', id: 'm1', from: 'a', to: 'b', text: 'hi', line: 'solid', head: 'arrow' },
    { kind: 'fragment', id: 'f1', type: 'alt', sections: [{ id: '0', label: 'ok', steps: [{ kind: 'message', id: 'm2', from: 'b', to: 'a', line: 'dashed', head: 'arrow' }] }] },
    { kind: 'message', id: 'm3', from: 'b', to: 'c', line: 'solid', head: 'arrow' },
  ],
};

function chartTools(): ToolsApi {
  const list: Tool[] = [{ id: 'select', presentation: { label: 'Select' } } as Tool, ...Object.values(sequenceTools())];
  const registry = Object.fromEntries(list.map((t) => [t.id, t]));
  return { active: null, setActive: vi.fn(), registry, shortcuts: declaredToolShortcuts(registry) } as unknown as ToolsApi;
}

const sceneOf = (withSequence = true) => createScene<ChartData, ChartLayer, ChartPose>({
  systemLayers: CHART_LAYERS, registry: CHART_REGISTRY,
  ...(withSequence ? { initial: sequenceSpecs(DATA, { id: 'seq', layer: 'shapes' }) as never } : {}),
});
type Scene = ReturnType<typeof sceneOf>;

/** The panel over `scene`, drawn again on every change to it, as the workspace does. */
function panel(scene: Scene, selected: string[] = [], values = createToolOptionValues()) {
  act(() => scene.setSelection(selected as never));
  const ui = () => (
    <SequencePanel tools={chartTools()} scene={scene} selected={scene.getSelection() as readonly string[]} values={values} />
  );
  const view = renderWithIcons(ui());
  scene.subscribe(() => view.rerender(ui()));
  return view;
}

const dataOf = (scene: Scene) => sequenceRootOf(scene.get('seq' as never)!)!.sequence;

/** Opens the select whose trigger `name` matches and picks `option`. */
function pick(name: RegExp, option: string): void {
  act(() => { fireEvent.click(screen.getByRole('button', { name })); });
  act(() => { fireEvent.click(screen.getByRole('option', { name: option })); });
}
const press = (name: string) => act(() => { fireEvent.click(screen.getByRole('button', { name })); });

describe('SequencePanel', () => {
  it('holds the sequence tools, open when the chart holds a sequence', () => {
    panel(sceneOf());
    const buttons = [...screen.getByRole('toolbar', { name: 'Sequence tools' }).querySelectorAll('button')].map((b) => b.textContent);
    expect(buttons).toEqual(['Participant', 'Message', 'Note', 'Fragment', 'Mark']);
  });

  it('starts folded on a chart with no sequence, and opens from its title', () => {
    panel(sceneOf(false));
    expect(screen.queryByRole('toolbar', { name: 'Sequence tools' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Sequence/ }));
    expect(screen.getByRole('toolbar', { name: 'Sequence tools' })).toBeTruthy();
  });

  it('tells its tools from the main palette\'s', () => {
    expect(Object.values(sequenceTools()).every(isSequenceTool)).toBe(true);
    expect(isSequenceTool({ id: 'select' } as Tool)).toBe(false);
  });

  it('retypes a selected message\'s arrow as one undo entry, keeping it selected', () => {
    const scene = sceneOf();
    panel(scene, ['seq/msg:m1']);
    const before = scene.historyIndex();
    pick(/Arrow/, 'Reply');
    expect(findStep(dataOf(scene).steps, 'm1')).toMatchObject({ line: 'dashed', head: 'arrow' });
    expect(scene.historyIndex()).toBe(before + 1);
    expect(scene.getSelection()).toEqual(['seq/msg:m1']);
    act(() => { scene.undo(); });
    expect(findStep(dataOf(scene).steps, 'm1')).toMatchObject({ line: 'solid' });
  });

  it('sets where a selected message starts and ends an activation', () => {
    const scene = sceneOf();
    panel(scene, ['seq/msg:m1']);
    pick(/Activates/, 'Receiver');
    pick(/Deactivates/, 'Sender');
    expect(findStep(dataOf(scene).steps, 'm1')).toMatchObject({ activate: 'to', deactivate: 'from' });
    pick(/Activates/, 'Neither');
    expect('activate' in findStep(dataOf(scene).steps, 'm1')!).toBe(false);
  });

  it('adds and removes a selected alt\'s sections, and retypes it', () => {
    const scene = sceneOf();
    panel(scene, ['seq/frag:f1']);
    press('Add section');
    expect(findStep(dataOf(scene).steps, 'f1')).toMatchObject({ sections: [{ label: 'ok' }, { steps: [] }] });
    pick(/. Fragment/, 'Par');
    expect(findStep(dataOf(scene).steps, 'f1')).toMatchObject({ type: 'par' });
    press('Remove section');
    expect(findStep(dataOf(scene).steps, 'f1')).toMatchObject({ sections: [{ label: 'ok' }] });
    expect(screen.getByRole('button', { name: 'Remove section' }).hasAttribute('disabled')).toBe(true);
  });

  it('adds and removes sections on every selected fragment that takes them', () => {
    const scene = createScene<ChartData, ChartLayer, ChartPose>({
      systemLayers: CHART_LAYERS, registry: CHART_REGISTRY,
      initial: sequenceSpecs({ ...DATA, steps: [
        { kind: 'fragment', id: 'f0', type: 'opt', sections: [{ id: '0', steps: [] }] },
        ...DATA.steps,
        { kind: 'fragment', id: 'f2', type: 'alt', sections: [{ id: '0', steps: [] }] },
      ] }, { id: 'seq', layer: 'shapes' }) as never,
    });
    panel(scene, ['seq/frag:f0', 'seq/frag:f1', 'seq/frag:f2']);
    expect(screen.getByRole('button', { name: 'Remove section' }).hasAttribute('disabled')).toBe(true);
    press('Add section');
    const sections = () => ['f0', 'f1', 'f2'].map((id) => (findStep(dataOf(scene).steps, id) as SeqFragment).sections.length);
    expect(sections()).toEqual([1, 2, 2]);
    press('Remove section');
    expect(sections()).toEqual([1, 1, 1]);
  });

  it('boxes selected participants and removes the box, and retypes a selected head', () => {
    const scene = sceneOf();
    panel(scene, ['seq/head:a', 'seq/head:b']);
    press('Box participants');
    expect(dataOf(scene).boxes).toEqual([{ id: 'b1', members: ['a', 'b'] }]);
    press('Remove box');
    expect(dataOf(scene).boxes).toBeUndefined();
    pick(/Adds/, 'Actor');
    expect(dataOf(scene).participants.slice(0, 2).map((p) => p.outline)).toEqual(['actor', 'actor']);
  });

  it('shows no figure for a head the Adds picker does not name, so choosing Participant applies', () => {
    const scene = createScene<ChartData, ChartLayer, ChartPose>({
      systemLayers: CHART_LAYERS, registry: CHART_REGISTRY,
      initial: sequenceSpecs({ ...DATA, participants: [{ id: 'a', outline: 'cylinder' }, { id: 'b' }, { id: 'c' }] }, { id: 'seq', layer: 'shapes' }) as never,
    });
    panel(scene, ['seq/head:a']);
    pick(/Adds/, 'Participant');
    expect(dataOf(scene).participants[0]!.outline).toBeUndefined();
  });

  it('shows no arrow for a message the Arrow picker does not name, so choosing the tool\'s arrow applies', () => {
    const scene = createScene<ChartData, ChartLayer, ChartPose>({
      systemLayers: CHART_LAYERS, registry: CHART_REGISTRY,
      initial: sequenceSpecs({ ...DATA, steps: [{ kind: 'message', id: 'm1', from: 'a', to: 'b', line: 'dashed', head: 'open' }] }, { id: 'seq', layer: 'shapes' }) as never,
    });
    panel(scene, ['seq/msg:m1']);
    pick(/Arrow/, 'Call');
    expect(findStep(dataOf(scene).steps, 'm1')).toMatchObject({ line: 'solid', head: 'arrow' });
  });

  it('shows a mixed selection as no one value, so choosing the first one\'s value sets them all', () => {
    const scene = sceneOf();
    panel(scene, ['seq/msg:m1', 'seq/msg:m2']);
    pick(/Arrow/, 'Call');
    expect(findStep(dataOf(scene).steps, 'm2')).toMatchObject({ line: 'solid', head: 'arrow' });
    act(() => { scene.setSelection(['seq/head:a', 'seq/head:b'] as never); });
    pick(/Adds/, 'Actor');
    act(() => { scene.setSelection(['seq/head:a', 'seq/head:c'] as never); });
    pick(/Adds/, 'Actor');
    expect(dataOf(scene).participants.map((p) => p.outline)).toEqual(['actor', 'actor', 'actor']);
  });

  it('sets a mixed selection\'s activations to the first message\'s', () => {
    const scene = sceneOf();
    panel(scene, ['seq/msg:m3']);
    pick(/Activates/, 'Receiver');
    act(() => { scene.setSelection(['seq/msg:m3', 'seq/msg:m1'] as never); });
    pick(/Activates/, 'Receiver');
    expect(findStep(dataOf(scene).steps, 'm1')).toMatchObject({ activate: 'to' });
  });

  describe('with parts of two sequences selected', () => {
    const SECTIONS: SequenceData = { ...DATA, steps: [{ kind: 'fragment', id: 'f1', type: 'alt', sections: [{ id: '0', steps: [] }, { id: '1', steps: [] }] }, ...DATA.steps.filter((s) => s.kind === 'message')] };
    const twoSequences = () => createScene<ChartData, ChartLayer, ChartPose>({
      systemLayers: CHART_LAYERS, registry: CHART_REGISTRY,
      initial: [
        ...sequenceSpecs(DATA, { id: 'seq', layer: 'shapes' }), ...sequenceSpecs(SECTIONS, { id: 'two', layer: 'shapes', at: { x: 2000, y: 0 } }),
      ] as never,
    });
    const both = (scene: Scene) => ['seq', 'two'].map((id) => sequenceRootOf(scene.get(id as never)!)!.sequence);

    it('changes the arrow of every selected message, as one undo entry', () => {
      const scene = twoSequences();
      panel(scene, ['seq/msg:m1', 'two/msg:m3']);
      pick(/Arrow/, 'Reply');
      const lines = () => both(scene).map((d, i) => (findStep(d.steps, ['m1', 'm3'][i]!) as { line: string }).line);
      expect(lines()).toEqual(['dashed', 'dashed']);
      act(() => { scene.undo(); });
      expect(lines()).toEqual(['solid', 'solid']);
    });

    it('boxes the selected participants once in each sequence, and numbers both', () => {
      const scene = twoSequences();
      panel(scene, ['seq/head:a', 'two/head:b', 'two/head:c']);
      press('Box participants');
      expect(both(scene).map((d) => d.boxes)).toEqual([[{ id: 'b1', members: ['a'] }], [{ id: 'b1', members: ['b', 'c'] }]]);
      act(() => { fireEvent.click(screen.getByRole('checkbox', { name: 'Number messages' })); });
      expect(both(scene).map((d) => d.autonumber)).toEqual([1, 1]);
    });

    it('turns off each fragment type one of the selected fragments cannot take, saying why', () => {
      const scene = twoSequences();
      panel(scene, ['seq/frag:f1', 'two/frag:f1']);
      act(() => { fireEvent.click(screen.getByRole('button', { name: /. Fragment/ })); });
      const option = (name: RegExp) => screen.getByRole('option', { name });
      expect(option(/^Loop/).getAttribute('aria-disabled')).toBe('true');
      expect(option(/^Loop/).textContent).toContain('Remove the extra sections first');
      expect(option(/^Par/).getAttribute('aria-disabled')).toBeNull();
    });
  });

  it('draws a selected created head at the top again', () => {
    const scene = createScene<ChartData, ChartLayer, ChartPose>({
      systemLayers: CHART_LAYERS, registry: CHART_REGISTRY,
      initial: sequenceSpecs({ ...DATA, steps: [{ kind: 'create', participant: 'c' }, ...DATA.steps] }, { id: 'seq', layer: 'shapes' }) as never,
    });
    panel(scene, ['seq/head:c']);
    press('Draw head at top');
    expect(dataOf(scene)).toEqual(DATA);
    expect(screen.queryByRole('button', { name: 'Draw head at top' })).toBeNull();
  });

  it('keeps what each tool adds in its options, with nothing selected', () => {
    const values = createToolOptionValues();
    panel(sceneOf(), [], values);
    pick(/Arrow/, 'Async');
    pick(/. Mark/, 'Destroy');
    expect(values.get('diagram.sequence.message')).toEqual({ arrow: 'async' });
    expect(values.get('diagram.sequence.mark')).toEqual({ mark: 'destroy' });
  });

  it('numbers the only sequence\'s messages with nothing selected', () => {
    const scene = sceneOf();
    panel(scene);
    act(() => { fireEvent.click(screen.getByRole('checkbox', { name: 'Number messages' })); });
    expect(dataOf(scene).autonumber).toBe(1);
    act(() => { fireEvent.click(screen.getByRole('checkbox', { name: 'Number messages' })); });
    expect(dataOf(scene).autonumber).toBeUndefined();
  });
});
