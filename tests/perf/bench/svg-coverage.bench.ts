/**
 * Reading and writing a 5,000-item SVG drawing: shapes, texts with a run, and groups, styled by attributes, by `style`
 * attributes, and by a stylesheet. The XML parser alone is timed too, since jsdom's is much of a read and no part of ours.
 */
// @ts-expect-error — jsdom ships no types, and only its DOMParser is used.
import { JSDOM } from 'jsdom';
import { pathFromD } from '@weasel-js/geom';
import { createScene, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { documentSvgNodes, parseSvg, serializeSvg, svgNodesToKitDrafts, type SvgNode } from '@weasel-js/svg';
import { group } from './group';

globalThis.DOMParser ??= new JSDOM().window.DOMParser;

const N = 5000;
const COLORS = ['#336699', '#cc3300', '#11aa22', '#808080'];

type Styled = Readonly<Record<string, string>>;
/** Item `i`: what it draws, and how it is painted. */
function item(i: number, set: (style: Styled, i: number) => string): string {
  const x = (i % 70) * 12;
  const y = Math.floor(i / 70) * 12;
  const color = COLORS[i % 4]!;
  if (i % 5 === 0) return `<text x="${x}" y="${y}"${set({ 'font-size': '10px', 'font-family': 'sans-serif', 'fill': color, 'text-anchor': 'middle' }, 4 + (i % 4))}>Item <tspan${set({ 'font-weight': 'bold' }, 8)}>${i}</tspan></text>`;
  const style = { 'fill': color, 'fill-opacity': '0.8', 'stroke': '#000000', 'stroke-width': '1.5', 'stroke-linejoin': 'round' };
  if (i % 5 === 1) return `<path d="M${x} ${y}h8v8h-4z"${set(style, i % 4)}/>`;
  if (i % 5 === 2) return `<circle cx="${x}" cy="${y}" r="4"${set(style, i % 4)}/>`;
  return `<rect id="r${i}" x="${x}" y="${y}" width="8" height="8" rx="1"${set(style, i % 4)}/>`;
}
function drawing(set: (style: Styled, i: number) => string, head = ''): string {
  const items = Array.from({ length: N }, (_, i) => item(i, set));
  const groups = Array.from({ length: N / 50 }, (_, g) => `<g transform="translate(1 1)" opacity="0.9">${items.slice(g * 50, g * 50 + 50).join('')}</g>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900">${head}${groups.join('')}</svg>`;
}
const attributes = drawing((style) => Object.entries(style).map(([k, v]) => ` ${k}="${v}"`).join(''));
const styled = drawing((style) => ` style="${Object.entries(style).map(([k, v]) => `${k}:${v}`).join(';')}"`);
const rules = new Map<number, string>();
const sheeted = drawing((style, i) => {
  rules.set(i, `.c${i}{${Object.entries(style).map(([k, v]) => `${k}:${v}`).join(';')}}`);
  return ` class="c${i}"`;
}, '<style>@@</style>').replace('@@', () => [...rules.values()].join(''));
// What an editor writes beside what it draws: its own attributes, and properties at their defaults.
const edited = styled.replaceAll('stroke-width:1.5', 'stroke-width:1.5;stroke-dasharray:none;paint-order:normal;mix-blend-mode:normal;enable-background:new;-ink-x:y')
  .replace('<svg ', '<svg xmlns:ink="urn:ink" ').replaceAll('<rect ', '<rect ink:label="a" data-name="b" ');

const path = pathFromD('M0 0H8V8H4Z');
const nodes: SvgNode[] = Array.from({ length: N / 50 }, (_, g): SvgNode => ({
  kind: 'group', opacity: 0.9, transform: [1, 0, 0, 1, 1, 1],
  children: Array.from({ length: 50 }, (_, j): SvgNode => {
    const i = g * 50 + j;
    const fill = { kind: 'solid', color: COLORS[i % 4]!, opacity: 0.8 } as const;
    if (i % 5 === 0) {
      return {
        kind: 'text', x: i % 70, y: j, width: 50, height: 12, text: `Item ${i}`, runs: [{ text: 'Item ' }, { text: String(i), bold: true }], style: { fontSize: 10, align: 'center' },
        fill: { paint: { kind: 'solid', color: COLORS[i % 4]! } }, stroke: { paint: { kind: 'solid', color: '#000000' }, width: 1 },
      };
    }
    return { kind: 'path', path, fill, stroke: { paint: { kind: 'solid', color: '#000000' }, width: 1.5, join: 'round' }, ...(i % 5 === 1 ? { opacity: 0.5 } : {}) };
  }),
}));
const heard = { viewBox: { x: 0, y: 0, width: 900, height: 900 }, onWarn: () => {} };

// The same count of items as a scene, in groups of 50, each group's box its content's.
const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
scene.untracked(() => scene.batch('Fill', () => {
  for (let g = 0; g < N / 50; g++) {
    const at = { x: (g % 10) * 120, y: Math.floor(g / 10) * 60 };
    scene.add({ id: `g${g}` as NodeId, kind: 'group', layer: 'main', pose: { ...at, width: 108, height: 48 }, data: {} });
    for (let j = 0; j < 50; j++) {
      scene.add({
        id: `g${g}n${j}` as NodeId, kind: 'mark', layer: 'main', parent: `g${g}` as NodeId, pose: { x: (j % 10) * 11, y: Math.floor(j / 10) * 10, width: 9, height: 8 },
        data: { shape: 'rect', fill: { paint: { kind: 'solid', color: COLORS[j % 4]! } }, stroke: { paint: { kind: 'solid', color: '#000000' }, width: 1 } },
      });
    }
  }
}));
const document = parseSvg(serializeSvg(documentSvgNodes(scene as never), heard), { keepHidden: true });

const only = process.env.BENCH_ONLY === undefined ? null : new RegExp(process.env.BENCH_ONLY);

/** Each case is a test of its own: a whole read takes long under jsdom, and a test has a minute. */
function timed(name: string, fn: () => void, iterations: number): void {
  if (only === null || only.test(name)) group(`SVG, 5,000 items, ${name}`, (bench) => { bench(name, fn); }, { time: 0, iterations, warmupTime: 0, warmupIterations: 4 });
}
timed('read, attributes', () => { parseSvg(attributes); }, 20);
timed('read, style attributes', () => { parseSvg(styled); }, 20);
timed('read, a stylesheet', () => { parseSvg(sheeted); }, 20);
timed('read, as an editor saves it', () => { parseSvg(edited); }, 20);
timed('XML parser alone, attributes', () => { new DOMParser().parseFromString(attributes, 'image/svg+xml'); }, 20);
timed('write', () => { serializeSvg(nodes, heard); }, 100);
timed('a document\'s nodes', () => { documentSvgNodes(scene as never, { onWarn: () => {} }); }, 100);
timed('drafts of a document', () => {
  let id = 0;
  svgNodesToKitDrafts(document, () => `d${id++}`);
}, 100);
