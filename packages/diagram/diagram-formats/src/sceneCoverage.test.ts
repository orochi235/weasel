/** Every field of every item, drawn as a scene and read back by `documentFromScene`. The samples name each field a type
 *  has, so one the model gains has to be read back, or said here not to be. */
import { describe, expect, it } from 'vitest';
import { DIAGRAM_THEMES, applyDiagramTheme, diagramScene, type DataContainer, type DiagramData, type EdgeStyle, type Row } from '@weasel-js/diagram';
import type { Sample, Samples } from '@weasel-js/registry/testing/sweepCoverage';
import type { GraphPage } from './document';
import { documentFromScene } from './fromScene';
import { MEASURE, THEME, pagedDocScene } from './testing/docScene';
import {
  BASE_CLUSTER, BASE_CONTAINER, BASE_EDGE, BASE_LANE, BASE_NODE, CLUSTER_SAMPLES, CONTAINER_SAMPLES, EDGE_SAMPLES, EDGE_STYLE_SAMPLES, LANE_SAMPLES,
  NODE_COLOR_SAMPLES, NODE_SAMPLES, ROW_SAMPLES, samplePage,
} from './testing/graphSamples';

const PAGES = [{ id: 'p', name: 'P', width: 900, height: 700 }];
const build = (data: DiagramData) => pagedDocScene(diagramScene(data, { layout: 'none', theme: THEME, measure: MEASURE }), { pages: PAGES });
const read = (items: Partial<DiagramData>): DiagramData => (documentFromScene(build({ ...samplePage().data, ...items })).pages[0] as GraphPage).data;
const [, B, C] = samplePage().data.nodes;

/** What was read for each value of each field but `except`, beside the value. */
function pairs<T extends object>(base: T, samples: Samples<T>, readBack: (item: T) => object | undefined, except: readonly (keyof T)[] = []) {
  const byField = samples as unknown as Readonly<Record<keyof T & string, Sample<unknown, T>>>;
  return (Object.keys(samples) as (keyof T & string)[]).filter((f) => !except.includes(f)).flatMap((field) =>
    byField[field].changes.map((value) => [
      `${field} ${JSON.stringify(value)}`,
      (readBack({ ...base, ...byField[field].given, [field]: value }) as T | undefined)?.[field],
      value,
    ] as const));
}
const same = (all: readonly (readonly [string, unknown, unknown])[]) => {
  expect(all.map(([name, got]) => [name, got])).toEqual(all.map(([name, , value]) => [name, value]));
};

describe('a scene gives back every field of', () => {
  it('a node and its colors', () => {
    // A port's label comes back on the port, and rows have a test of their own.
    same(pairs(BASE_NODE, NODE_SAMPLES, (n) => read({ nodes: [n, B!, C!] }).nodes.find((r) => r.id === n.id), ['portLabels', 'rows']));
    const rows: Row[] = [{ kind: 'header', text: 'H' }, { kind: 'label', text: 'x' }];
    same(pairs({}, NODE_COLOR_SAMPLES, (colors) => read({ nodes: [{ ...BASE_NODE, rows, colors }, B!, C!] }).nodes[0]!.colors));
  });

  it.each(Object.keys(ROW_SAMPLES) as Row['kind'][])('a %s row', (kind) => {
    const { base, samples } = ROW_SAMPLES[kind] as { base: object; samples: Samples<object> };
    // Beside a field, so that a plain label is still read as a row.
    const beside: Row = { kind: 'field', label: 'k', value: 'v' };
    same(pairs(base, samples, (row) => {
      const own = { kind, ...row } as Row;
      return read({ nodes: [{ ...BASE_NODE, rows: kind === 'header' ? [own, beside] : [beside, own] }, B!, C!] }).nodes[0]!.rows?.[kind === 'header' ? 0 : 1];
    }));
  });

  it('a connector and its style', () => {
    const ends = { from: { changes: ['c'] }, to: { changes: ['c'] } };
    same(pairs(BASE_EDGE, { ...EDGE_SAMPLES, ...ends }, (e) => read({ edges: [e] }).edges[0]));
    same(pairs<Partial<EdgeStyle>>({}, EDGE_STYLE_SAMPLES, (colors) => read({ edges: [{ ...BASE_EDGE, colors }] }).edges[0]!.colors));
  });

  it('a container, a lane, and a group', () => {
    // `laidOut` is what the build did, not what it was given: `computedPlaces.test.ts`.
    // Each field swept whatever the role, as untyped data may give it.
    same(pairs(BASE_CONTAINER, CONTAINER_SAMPLES, (c) => read({ containers: [c as DataContainer] }).containers![0], ['laidOut', 'lanes']));
    same(pairs(BASE_LANE, LANE_SAMPLES, (l) => read({ containers: [{ id: 'pool', role: 'pool', lanes: [l] }] }).containers![0]!.lanes![0], ['laidOut']));
    same(pairs(BASE_CLUSTER, CLUSTER_SAMPLES, (g) => read({ clusters: [g] }).clusters![0]));
  });
});

it('a container keeps its role, and the role\'s colors, through a theme', () => {
  const scene = build({ ...samplePage().data, containers: [{ ...BASE_CONTAINER, style: 'accent' }] });
  applyDiagramTheme(scene as never, DIAGRAM_THEMES.paper!);
  const k = (documentFromScene(scene).pages[0] as GraphPage).data.containers![0]!;
  expect(k.style).toBe('accent');
  expect(k.colors).toBeUndefined();
});
