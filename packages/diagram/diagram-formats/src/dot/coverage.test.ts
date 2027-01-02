import { describe, expect, it } from 'vitest';
import { Warnings } from '@weasel-js/registry';
import { sweepVocabulary, type Swept } from '@weasel-js/registry/testing/sweepCoverage';
import { sweepGraph } from '../testing/sweepGraph';
import { DOT_COVERAGE } from './coverage';
import { readDot } from './read';
import { attrsOf, CLUSTER_KEYS, EDGE_KEYS, NODE_KEYS, PLAIN_KEYS, ROOT_KEYS, str } from './vocabulary';
import { writeDot } from './write';

it('the DOT writer does what its tables say', () => {
  expect(sweepGraph(DOT_COVERAGE, writeDot, {
    // A container's theme dash is itself one DOT has no pattern for.
    regionColors: { base: { dash: [] } },
  })).toEqual([]);
});

/** Attributes as DOT statements set them. */
const set = (pairs: Readonly<Record<string, string>>, end: string) => Object.entries(pairs).map(([k, v]) => `${k}="${v}"${end}`).join('');
const read = (text: string): Swept => {
  const { document, warnings } = readDot(text);
  return { out: document, warnings };
};

const NOTE = { changes: ['x'] };
const SILENT = { comment: NOTE, _draw_: NOTE, _ldraw_: NOTE, _hdraw_: NOTE, _tdraw_: NOTE, _hldraw_: NOTE, _tldraw_: NOTE };
const ARROWS = [
  'inv', 'none', 'dot', 'odot', 'diamond', 'odiamond', 'box', 'obox', 'tee', 'onormal', 'empty', 'oinv', 'invempty', 'vee', 'open', 'ediamond', 'crow',
  'teetee', 'teeodot', 'crowtee', 'crowodot', 'lnormal',
];
const COLOR = { changes: ['red', '#123456', '0.5 1 1', '/blues9/3'], same: [''] };
const SCHEME = { changes: ['svg', 'blues9'], same: ['x11', ''] };
const WIDTH = { changes: ['3', 'thick'], same: [''] };
const SIZE = { changes: ['1.5'] };

it('a DOT attribute no vocabulary declares cannot be read', () => {
  const attrs = attrsOf(NODE_KEYS, [], new Warnings());
  // @ts-expect-error — `fontsize` is not declared.
  expect(str(attrs, 'fontsize')).toBeUndefined();
});

describe('the DOT reader does what its vocabularies say with the attributes of', () => {
  it('a node', () => {
    expect(sweepVocabulary({
      vocabulary: NODE_KEYS, read: (p) => read(`digraph { a [${set(p, ', ')}] }`),
      samples: {
        ...SILENT,
        weasel_outline: { changes: ['stadium', 'nobody-drew-this'], same: [''] },
        label: { changes: ['Z', ''], same: ['\\N'] },
        shape: {
          changes: ['box', 'circle', 'doublecircle', 'point', 'diamond', 'hexagon', 'parallelogram', 'trapezium', 'cylinder', 'note', 'folder', 'tab', 'octagon',
            'triangle', 'box3d', 'record', 'Mrecord', 'plaintext', 'star', 'egg'],
          same: ['ellipse', 'oval', ''],
        },
        style: { changes: ['filled', 'rounded', 'dashed', 'dotted', 'invis', 'bold', 'wedged'], same: ['solid', ''], given: { shape: 'box' } },
        color: COLOR, fontcolor: COLOR, fillcolor: { ...COLOR, given: { style: 'filled' } },
        colorscheme: { ...SCHEME, given: { color: 'green' } },
        penwidth: WIDTH, width: SIZE, height: SIZE,
        pos: { changes: ['10,10'] },
        regular: { changes: ['true'], same: ['false'] },
        peripheries: { changes: ['0', '2', '3'], same: ['1', ''] },
      },
    })).toEqual([]);
  });

  it('an edge', () => {
    const LABEL = { changes: ['x'], same: [''] };
    expect(sweepVocabulary({
      vocabulary: EDGE_KEYS, read: (p) => read(`digraph { a -> b [${set(p, ', ')}] }`),
      samples: {
        ...SILENT,
        label: LABEL, taillabel: LABEL, headlabel: LABEL, color: COLOR, fontcolor: COLOR, colorscheme: { ...SCHEME, given: { color: 'green' } }, penwidth: WIDTH,
        style: { changes: ['dashed', 'dotted', 'invis', 'bold', 'tapered'], same: ['solid', ''] },
        dir: { changes: ['back', 'both', 'none', 'Forward'], same: ['forward', ''] },
        arrowhead: { changes: ARROWS, same: ['normal', ''] },
        arrowtail: { changes: ARROWS, same: ['normal', ''], given: { dir: 'both' } },
        tailport: { changes: ['n', 'ne', 'f0'], same: ['', '_', 'c'] },
        headport: { changes: ['s', 'f0:n'], same: ['', '_', 'c'] },
      },
    })).toEqual([]);
  });

  const LOOK = {
    label: { changes: ['Z'], same: [''] },
    style: { changes: ['filled', 'dashed', 'dotted', 'invis', 'rounded', 'striped'], same: ['solid', ''] },
    color: COLOR, fontcolor: COLOR, bgcolor: COLOR, pencolor: COLOR, fillcolor: { ...COLOR, given: { style: 'filled' } },
    colorscheme: { ...SCHEME, given: { color: 'green' } }, penwidth: WIDTH,
  };

  it('a cluster', () => {
    expect(sweepVocabulary({
      vocabulary: CLUSTER_KEYS, read: (p) => read(`digraph { subgraph s { cluster=true; ${set(p, '; ')} a } }`),
      samples: { ...SILENT, ...LOOK, cluster: { changes: ['false'], same: ['true'] }, lwidth: NOTE, lheight: NOTE },
    })).toEqual([]);
  });

  it('the graph, and a subgraph that is no cluster, with a cluster below them', () => {
    const { label, bgcolor, ...look } = LOOK;
    const CLUSTER = { changes: ['true'], same: ['false'] };
    expect(sweepVocabulary({
      vocabulary: ROOT_KEYS, read: (p) => read(`digraph { ${set(p, '; ')} subgraph cluster_k { a [pos="9,9"] } subgraph s { b [pos="90,90"] } }`),
      samples: {
        ...SILENT, ...look, label, rankdir: { changes: ['LR', 'RL', 'BT'] }, bb: { changes: ['0,0,300,200'], same: [''] }, cluster: CLUSTER,
        lwidth: NOTE, lheight: NOTE, xdotversion: NOTE, compound: { changes: ['true'] }, charset: NOTE,
      },
    })).toEqual([]);
    expect(sweepVocabulary({
      vocabulary: PLAIN_KEYS, read: (p) => read(`digraph { subgraph s { ${set(p, '; ')} subgraph cluster_k { a } } }`),
      samples: { ...SILENT, ...look, label, bgcolor, cluster: CLUSTER },
    })).toEqual([]);
  });
});
