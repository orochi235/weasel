import type { PlotData } from '@weasel-js/plot';
import { describe, expect, it } from 'vitest';
import { DIAGRAM_MERMAID } from './format';

const write = (data: PlotData) => DIAGRAM_MERMAID.write!({ pages: [{ kind: 'plot', id: 'p', width: 800, height: 500, data }] });

describe('what a Mermaid chart writer lost without a word', () => {
  it('warns of a step\'s actor with no name', () => {
    const { text, warnings } = write({ kind: 'journey', sections: [{ tasks: [{ name: 'Go', score: 3, actors: ['', 'Me'] }] }] });
    expect(text).toContain('Go: 3: Me\n');
    expect(warnings).toEqual(['Mermaid holds no actor without a name; those were dropped.']);
  });

  it('drops an excluded day Mermaid would divide into others, with a warning', () => {
    const { text, warnings } = write({ kind: 'gantt', dateFormat: 'D MMM YYYY', excludes: ['weekends', '25 Dec 2026'], sections: [] });
    expect(text).toContain('  excludes weekends\n');
    expect(warnings).toEqual(['Mermaid divides excluded days at spaces and commas; days written with one were dropped.']);
  });
});
