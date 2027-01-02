import { createScene, type RectPose } from '@weasel-js/core';
import { describe, expect, it, vi } from 'vitest';
import { withDiagramRegistry } from '../edge';
import { applyDiagramTheme } from '../theme/applyTheme';
import { DIAGRAM_THEMES } from '../theme/themes';
import { dataKeyReader } from '../trait';
import { commitSequence, foldSequenceText } from './commit';
import { moveStep } from './edit';
import { sequenceDeletes } from './select';
import { SEQ_FIXTURE as data } from './fixture';
import { sequenceSpecs } from './specs';
import { sequencePartOf, sequenceRootOf } from './trait';
import type { SeqStep, SequenceData } from './types';

const sceneOf = () => createScene<unknown, 'main', RectPose>({
  systemLayers: [{ id: 'main' }], initial: sequenceSpecs(data, { id: 'seq', at: { x: 100, y: 50 } }) as never, registry: withDiagramRegistry(),
});

type Painted = { stroke?: { paint: { color: string } }; text?: string };

describe('sequenceSpecs', () => {
  const specs = sequenceSpecs(data, { id: 'seq', at: { x: 100, y: 50 } });

  it.each<SequenceData>([
    { participants: [{ id: 'A' }, { id: 'A' }], steps: [] },
    { participants: [{ id: 'A' }, { id: 'A' }], steps: [{ kind: 'create', participant: 'A' }] },
  ])('refuses duplicate participant IDs before drawing parts', (clash) => {
    expect(() => sequenceSpecs(clash, { id: 'seq' })).toThrow('two participants share the id "A"');
  });

  it('refuses duplicate box IDs even when one box draws nothing', () => {
    const clash = { participants: [{ id: 'A' }], steps: [], boxes: [{ id: 'box', members: [] }, { id: 'box', members: ['A'] }] };
    expect(() => sequenceSpecs(clash, { id: 'seq' })).toThrow('two boxes share the id "box"');
  });

  it('draws a destruction cross above the activation ending there', () => {
    const parts = sequenceSpecs({
      participants: [{ id: 'A' }],
      steps: [{ kind: 'activate', participant: 'A' }, { kind: 'destroy', participant: 'A' }],
    }, { id: 'seq' });
    const activation = parts.findIndex((part) => part.id === 'seq/act:0');
    expect(activation).toBeGreaterThan(-1);
    expect(parts.findIndex((part) => part.id === 'seq/destroy:A')).toBeGreaterThan(activation);
  });

  it('draws every part of ids that spell another part\'s, or an escaped one', () => {
    const message = (id: string) => ({ kind: 'message' as const, id, from: 'A', to: 'A/text', text: 'hi', line: 'solid' as const, head: 'cross' as const });
    const odd = {
      participants: [{ id: 'A' }, { id: 'A/text' }, { id: 'A%2Ftext' }],
      steps: [message('m1'), message('m1/text'), message('m1/cross')],
    };
    const ids = sequenceSpecs(odd, { id: 'seq' }).map((s) => s.id as string);
    expect(ids).toEqual(expect.arrayContaining([
      'seq/head:A/text', 'seq/head:A%2Ftext', 'seq/head:A%252Ftext', 'seq/msg:m1/text', 'seq/msg:m1%2Ftext/text', 'seq/msg:m1%2Fcross/cross',
    ]));
  });

  it('refuses data two of whose steps share an id, whatever their kinds', () => {
    const clash = { ...data, steps: [...data.steps, { kind: 'note', id: 'm1', over: ['a'], text: 'same id' } as SeqStep] };
    expect(() => sequenceSpecs(clash, { id: 'seq' })).toThrow('two steps share the id "m1"');
  });

  it('draws a fragment\'s and a box\'s border, divider, and tab from their own colors', () => {
    type Drawn = { stroke: { width: number; dash?: number[] }; fill?: { paint: { color: string } } };
    const colors = { strokeWidth: 3, dash: [6, 4], fill: '#336699' };
    const own = {
      ...data,
      steps: data.steps.map((s) => (s.kind === 'fragment' ? { ...s, colors } : s)),
      boxes: [{ id: 'x', members: ['a'], colors }],
    };
    const drawn = (id: string) => sequenceSpecs(own, { id: 'seq' }).find((p) => p.id === `seq/${id}`)!.data as Drawn;
    for (const id of ['frag:f1', 'box:x']) expect(drawn(id).stroke).toMatchObject({ width: 3, dash: [6, 4] });
    expect(drawn('frag:f1/divider:1').stroke.width).toBe(3);
    expect(drawn('frag:f1/tab').fill?.paint.color).toBe('#336699');
    const plain = sequenceSpecs(data, { id: 'seq' }).find((p) => p.id === 'seq/frag:f1')!.data as Drawn;
    expect(plain.stroke.width).toBe(1);
    expect(plain.stroke.dash).toBeUndefined();
  });

  it('refuses a side note naming more than one participant', () => {
    const wide = { ...data, steps: [{ kind: 'note', id: 'n', over: ['a', 'b'], side: 'right', text: 'x' } as unknown as SeqStep] };
    expect(() => sequenceSpecs(wide, { id: 'seq' })).toThrow('a side note names one');
  });

  it('draws a message head it does not know, toString included, with no marker', () => {
    const odd = { ...data, steps: [{ kind: 'message' as const, id: 'm', from: 'a', to: 'b', line: 'solid' as const, head: 'toString' as never }] };
    const line = sequenceSpecs(odd, { id: 'seq' }).find((s) => s.id === 'seq/msg:m')!.data as { stroke: { markerEnd?: unknown } };
    expect(line.stroke.markerEnd).toBeUndefined();
  });

  it('makes one root holding the data, every part its child, taking no press', () => {
    const [root, ...parts] = specs;
    expect(sequenceRootOf(root!)?.sequence).toBe(data);
    expect(root!.pose).toMatchObject({ x: 100, y: 50 });
    expect(parts.every((p) => p.parent === 'seq' && p.pickable === false && sequencePartOf(p)?.root === 'seq')).toBe(true);
  });

  it('draws heads, lifelines, messages, an activation, a note, the fragment, and the cross', () => {
    const ids = specs.map((s) => s.id as string);
    for (const id of ['head:a', 'head:b/text', 'life:c', 'msg:m1', 'msg:m1/text', 'msg:m5/cross', 'act:0', 'note:n1', 'frag:f1', 'frag:f1/tab', 'frag:f1/divider:1', 'frag:f1/label:1']) {
      expect(ids).toContain(`seq/${id}`);
    }
  });

  it('marks dashed lines and arrowheads on a message', () => {
    const line = specs.find((s) => s.id === 'seq/msg:m3')!.data as { stroke: { dash?: number[]; markerEnd?: string } };
    expect(line.stroke.dash).toBeDefined();
    expect(line.stroke.markerEnd).toBe('arrow-open');
  });

  it('draws a cross at each end of a message lost both ways, straight or looped', () => {
    const lost = (id: string, to: string) => ({ kind: 'message' as const, id, from: 'a', to, line: 'solid' as const, head: 'cross' as const, both: true });
    const drawn = sequenceSpecs({ ...data, steps: [lost('m1', 'b'), lost('m2', 'a')] }, { id: 'seq' });
    const { geometry } = sequenceRootOf(drawn[0]!)!;
    for (const m of geometry.messages) {
      for (const [part, x, y] of [['cross:from', m.x1, m.y], ['cross', m.x2, m.loopY ?? m.y]] as const) {
        const pose = drawn.find((s) => s.id === `seq/msg:${m.id}/${part}`)!.pose as RectPose;
        expect([pose.x + pose.width / 2, pose.y + pose.height / 2]).toEqual([expect.closeTo(x), expect.closeTo(y)]);
      }
    }
  });

  it('keeps every part out of the connectors a diagram\'s ports offer', () => {
    expect(specs.every((s) => dataKeyReader({ id: s.id as string, kind: s.kind, data: s.data }) === null)).toBe(true);
  });
});

describe('editing a sequence in a scene', () => {
  it('replaces the data and rebuilds the parts as one undo entry', () => {
    const scene = sceneOf();
    const before = scene.historyIndex();
    const next = moveStep(data, 'm5', { parent: null, index: 0 });
    commitSequence(scene, 'seq', next, 'Move step');
    expect(scene.historyIndex()).toBe(before + 1);
    expect(sequenceRootOf(scene.get('seq' as never)!)?.sequence).toEqual(next);
    const m5 = scene.get('seq/msg:m5' as never)!.pose as RectPose;
    const m1 = scene.get('seq/msg:m1' as never)!.pose as RectPose;
    expect(m5.y).toBeLessThan(m1.y);
    scene.undo();
    expect(sequenceRootOf(scene.get('seq' as never)!)?.sequence).toEqual(data);
    expect((scene.get('seq/msg:m5' as never)!.pose as RectPose).y).toBeGreaterThan((scene.get('seq/msg:m1' as never)!.pose as RectPose).y);
  });

  it('treats a separately pasted part as standalone', () => {
    const scene = sceneOf();
    const original = scene.get('seq/msg:m1' as never)!;
    const copy = scene.add({ kind: 'mark', layer: 'main', pose: original.pose, data: original.data } as never);
    expect(sequenceDeletes(scene, [copy])).toEqual({ edits: [], rest: [copy] });
  });

  it('retains an editable message label after clearing it', () => {
    const scene = sceneOf();
    const id = 'seq/msg:m1/text' as never;
    const write = (text: string) => {
      scene.update(id, { data: { ...(scene.get(id)!.data as object), text } });
      foldSequenceText(scene, id, true, (edit) => commitSequence(scene, edit.id, edit.data, edit.label));
    };
    write('');
    expect((scene.get(id)!.data as Painted).text).toBe('');
    write('new label');
    expect((scene.get(id)!.data as Painted).text).toBe('new label');
  });

  it('folds a text edit on a part into one edit of the data', () => {
    const scene = sceneOf();
    const before = scene.historyIndex();
    const textId = 'seq/head:b/text';
    scene.update(textId as never, { data: { ...(scene.get(textId as never)!.data as object), text: 'Robert' } });
    foldSequenceText(scene, textId, true, (edit) => commitSequence(scene, edit.id, edit.data, edit.label));
    expect(scene.historyIndex()).toBe(before + 1);
    expect(sequenceRootOf(scene.get('seq' as never)!)?.sequence.participants[1]!.label).toBe('Robert');
    expect((scene.get(textId as never)!.data as Painted).text).toBe('Robert');
  });

  it('restores a text part when a sibling locks the sequence', () => {
    const scene = sceneOf();
    const textId = 'seq/head:b/text';
    scene.setLocked('seq/head:a' as never, true);
    const before = scene.historyIndex();
    scene.update(textId as never, { data: { ...(scene.get(textId as never)!.data as object), text: 'Robert' } });
    const commit = vi.fn();
    foldSequenceText(scene, textId, true, commit);
    expect(commit).not.toHaveBeenCalled();
    expect(scene.historyIndex()).toBe(before);
    expect((scene.get(textId as never)!.data as Painted).text).toBe('Bob');
    expect(scene.canRedo()).toBe(false);
  });

  it('restores a head\'s default text when its label is cleared', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
      initial: sequenceSpecs({ ...data, participants: [{ id: 'A' }, ...data.participants] }, { id: 'seq' }) as never,
    });
    const before = scene.historyIndex();
    const textId = 'seq/head:A/text';
    scene.update(textId as never, { data: { ...(scene.get(textId as never)!.data as object), text: '' } });
    const commit = vi.fn();
    foldSequenceText(scene, textId, true, commit);
    expect(commit).not.toHaveBeenCalled();
    expect(scene.historyIndex()).toBe(before);
    expect((scene.get(textId as never)!.data as Painted).text).toBe('A');
    expect(scene.canRedo()).toBe(false);
  });

  it('leaves the edit before it alone when the editor wrote nothing, whatever the part shows', () => {
    const scene = sceneOf();
    const textId = 'seq/head:b/text';
    scene.update(textId as never, { data: { ...(scene.get(textId as never)!.data as object), text: 'Stale' } });
    const before = scene.historyIndex();
    const commit = vi.fn();
    foldSequenceText(scene, textId, false, commit);
    expect(commit).not.toHaveBeenCalled();
    expect(scene.historyIndex()).toBe(before);
    expect((scene.get(textId as never)!.data as Painted).text).toBe('Stale');
  });

  it('leaves nothing to redo where the host drops the folded edit', () => {
    const scene = sceneOf();
    const textId = 'seq/head:b/text';
    scene.update(textId as never, { data: { ...(scene.get(textId as never)!.data as object), text: 'Robert' } });
    foldSequenceText(scene, textId, true, () => {});
    expect((scene.get(textId as never)!.data as Painted).text).toBe('Bob');
    expect(scene.canRedo()).toBe(false);
  });

  it('draws the parts again in a new theme', () => {
    const scene = sceneOf();
    const paper = DIAGRAM_THEMES.paper!;
    applyDiagramTheme(scene, paper);
    expect((scene.get('seq/life:a' as never)!.data as Painted).stroke?.paint.color).toBe(paper.roles[paper.defaultRole]!.stroke);
  });
});

describe('a locked sequence', () => {
  it('keeps its parts through a theme change', () => {
    const scene = sceneOf();
    scene.setLocked('seq' as never, true);
    const before = (scene.get('seq/life:a' as never)!.data as Painted).stroke?.paint.color;
    applyDiagramTheme(scene, DIAGRAM_THEMES.paper!);
    expect((scene.get('seq/life:a' as never)!.data as Painted).stroke?.paint.color).toBe(before);
  });
});

it('keeps the explicit font when rebuilding sequence parts', () => {
  const font = { fontSize: 24, fontFamily: 'serif' };
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial: sequenceSpecs(data, { id: 'seq', font }) as never, registry: withDiagramRegistry(),
  });
  const id = 'seq/head:a/text' as never;
  const before = scene.get(id)!.pose;
  commitSequence(scene, 'seq', data, 'Rebuild');
  expect(scene.get(id)!.pose).toEqual(before);
});
