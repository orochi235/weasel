import { describe, expect, it } from 'vitest';
import type { DataNode } from '@weasel-js/diagram';
import { onlyPage } from '../../testing/samePage';
import { readFlowchart } from '../flowchart/read';
import { readKanban } from '../kanban/read';
import { writeKanban } from '../kanban/write';
import { frontMatter } from './header';
import { metaEnd, metaOf } from './meta';

describe('a front matter title', () => {
  const title = (raw: string) => frontMatter(`---\ntitle: ${raw}\n---\n`).title;

  it('drops a comment, a # after whitespace, from a plain or a quoted title', () => {
    expect(title('Checkout # shown on the page')).toBe('Checkout');
    expect(title('"A # b" # note')).toBe('A # b');
    expect(title("'It''s ready' # note")).toBe("It's ready");
  });

  it('keeps a # with no space before it, and text after a quoted title that is no comment', () => {
    expect(title('C#')).toBe('C#');
    expect(title('Fix#3')).toBe('Fix#3');
    expect(title('"A" and more')).toBe('"A" and more');
  });

  it('decodes YAML escapes in a double-quoted title', () => {
    expect(title('"say \\"hi\\" \\u00e9\\t."')).toBe('say "hi" é\t.');
  });
});

describe('metadata scalars', () => {
  it('reads escaped quotes and a doubled apostrophe, and ends a quoted value where the reader does', () => {
    const text = 'A@{ label: "She said \\"use }\\"" } rest';
    expect(metaEnd(text, 3)).toBe(text.indexOf('} rest'));
    expect(metaOf(text.slice(3, metaEnd(text, 3)), 1)).toEqual([['label', 'She said "use }"']]);
    expect(metaOf("label: 'It''s ready', b: x # note", 1)).toEqual([['label', "It's ready"], ['b', 'x']]);
    expect(metaOf("label: It's ready", 1)).toEqual([['label', "It's ready"]]);
  });

  it('reads them in a flowchart node and a kanban card', () => {
    const node = onlyPage(readFlowchart('flowchart TD\nA@{ label: "She said \\"use }\\"" }\nB@{ label: \'It\'\'s ready\' }').document).data.nodes;
    expect(node.map((n) => n.lines ?? n.rows)).toEqual([['She said "use }"'], ["It's ready"]]);
    const cards = onlyPage(readKanban("kanban\n  todo\n    a[x]@{ who: 'It''s ready' }\n    b[y]@{ who: \"use }\\\"\" }").document).data.nodes as DataNode[];
    expect(cards.map((c) => c.rows?.[1])).toEqual([{ kind: 'field', label: 'who', value: "It's ready" }, { kind: 'field', label: 'who', value: 'use }"' }]);
  });

  it('round-trips a kanban value holding an apostrophe and a backslash', () => {
    const doc = readKanban('kanban\n  todo\n    a[x]@{ path: \'C:\\dir\' }\n    b[y]@{ who: "it\'s \\\\ ok" }').document;
    const back = onlyPage(readKanban(writeKanban(doc).text).document).data.nodes as DataNode[];
    expect(back.map((c) => c.rows?.[1])).toEqual([{ kind: 'field', label: 'path', value: 'C:\\dir' }, { kind: 'field', label: 'who', value: "it's \\ ok" }]);
  });
});
