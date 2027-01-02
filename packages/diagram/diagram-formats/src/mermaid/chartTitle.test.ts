import { describe, expect, it } from 'vitest';
import type { PlotPage } from '../document';
import { readMermaidJourney } from './journey/read';
import { readMermaidPacket } from './packet/read';
import { readMermaidPie } from './pie/read';
import { readMermaidQuadrant } from './quadrant/read';
import { readMermaidRadar } from './radar/read';
import { readMermaidSankey } from './sankey/read';

const KINDS = [
  ['pie', readMermaidPie, 'pie\n  "a" : 1'],
  ['journey', readMermaidJourney, 'journey\n  section s\n    a: 3: Me'],
  ['packet', readMermaidPacket, 'packet-beta\n  0-7: "x"'],
  ['quadrant', readMermaidQuadrant, 'quadrantChart\n  A: [0.1, 0.2]'],
  ['radar', readMermaidRadar, 'radar-beta\n  axis a\n  curve c{1}'],
  ['sankey', readMermaidSankey, 'sankey-beta\n  a,b,1'],
] as const;

describe('an empty front matter title', () => {
  it.each(KINDS)('titles no %s and leaves the page named by its accessible title', (_, read, body) => {
    const [header, ...rest] = body.split('\n');
    const page = read(`---\ntitle: ""\n---\n${header}\n  accTitle: Regional sales\n${rest.join('\n')}`).document.pages[0] as PlotPage;
    expect(page.name).toBe('Regional sales');
    expect(page.data).not.toHaveProperty('title');
  });
});
