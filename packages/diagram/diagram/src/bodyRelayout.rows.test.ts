import { createScene, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import type { MeasureRowText } from './body';
import { relayoutBodies, type RelayoutScene } from './bodyRelayout';
import { withDiagramRegistry } from './edge';
import { diagramScene, type DiagramData } from './fromData';
import type { DiagramNode } from './types';

const measure: MeasureRowText = (text, s) => ({ width: text.length * 10, height: s.fontSize ?? 10 });
type Spec = ReturnType<typeof diagramScene>[number];

function sceneOf(data: DiagramData, keep: (s: Spec) => boolean = () => true) {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial: diagramScene(data, { measure }).filter(keep) as never, registry: withDiagramRegistry(),
  });
  const trait = () => (scene.get('c' as never)!.data as { diagram: DiagramNode }).diagram;
  const rowWith = (text: string) => scene.childrenOf('c' as never).find((id) => (scene.get(id)!.data as { text?: string }).text === text)!;
  const setText = (id: string, text: string) => {
    scene.update(id as never, { data: { ...(scene.get(id as never)!.data as object), text } });
    relayoutBodies(scene as unknown as RelayoutScene, ['c'], measure);
  };
  return { scene, trait, rowWith, setText };
}

describe('laying a body out again', () => {
  it('keeps the recorded height of a row built with no text node', () => {
    const data: DiagramData = {
      nodes: [{ id: 'c', at: { x: 0, y: 0 }, rows: [{ kind: 'label', text: 'Name' }, { kind: 'label', text: 'Big', style: { fontSize: 20 } }, { kind: 'label', text: 'x' }] }],
      edges: [],
    };
    const { trait, rowWith, setText } = sceneOf(data, (s) => (s.data as { text?: string }).text !== 'Big');
    const before = trait().body!.heights!;
    expect(before[1]).toBeGreaterThan(before[0]!);
    setText(rowWith('x'), 'xy');
    expect(trait().body!.heights).toEqual(before);
  });

  it('measures a field row as the field it was built as, with its room', () => {
    const field = (value: string): DiagramData => ({
      nodes: [{ id: 'c', at: { x: 0, y: 0 }, width: 10, rows: [{ kind: 'field', label: 'Name', value, room: 'XXXX' }] }],
      edges: [],
    });
    const { scene, rowWith, setText } = sceneOf(field('x'));
    const long = 'abcdefghijkl';
    setText(rowWith('Name: x'), `Name: ${long}`);
    const rebuilt = diagramScene(field(long), { measure }).find((s) => s.id === 'c')!.pose as RectPose;
    expect((scene.get('c' as never)!.pose as RectPose).width).toBe(rebuilt.width);
  });

  it('fits a header to an aside edited onto a second line, and stacks the rows below it', () => {
    const header = (aside: string): DiagramData => ({
      nodes: [{ id: 'c', at: { x: 0, y: 0 }, width: 300, verticalAlign: 'top', rows: [{ kind: 'header', text: 'Build', aside, pad: 6 }, { kind: 'label', text: 'x' }] }],
      edges: [],
    });
    const { scene, trait, rowWith, setText } = sceneOf(header('one'));
    const row = rowWith('x');
    setText(rowWith('one'), 'one\ntwo');
    const fresh = diagramScene(header('one\ntwo'), { measure });
    expect(trait().header).toEqual((fresh.find((s) => s.id === 'c')!.data.diagram as DiagramNode).header);
    expect(scene.get(row as never)!.pose).toEqual(fresh.find((s) => s.data.text === 'x')!.pose);
    setText(rowWith('one\ntwo'), 'one');
    expect(trait().header!.height).toBe(12 + 12);
  });

  it.each([['an aside', 'v2'], ['nothing', undefined]])('keeps the band of a header with no title and %s, and the rows below it', (_what, aside) => {
    const header = (text: string): DiagramData => ({
      nodes: [{ id: 'c', at: { x: 0, y: 0 }, width: 300, verticalAlign: 'top',
        rows: [{ kind: 'header', text: '', pad: 6, ...(aside === undefined ? {} : { aside }) }, { kind: 'label', text, style: { fontSize: 20 } }] }],
      edges: [],
    });
    const { scene, trait, rowWith, setText } = sceneOf(header('x'));
    const row = rowWith('x');
    const band = trait().header;
    setText(row, 'x\ny');
    const fresh = diagramScene(header('x\ny'), { measure });
    expect(trait().header).toEqual(band);
    expect(scene.get('c' as never)!.pose).toEqual(fresh.find((s) => s.id === 'c')!.pose);
    expect(scene.get(row as never)!.pose).toEqual(fresh.find((s) => s.data.text === 'x\ny')!.pose);
  });
});
