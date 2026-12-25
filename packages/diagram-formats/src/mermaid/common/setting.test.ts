import { describe, expect, it } from 'vitest';
import type { PlotPage } from '../../document';
import { readMermaidGitGraph } from '../gitgraph/read';
import { readMermaidPacket } from '../packet/read';

const bits = (setting: string) => {
  const read = readMermaidPacket(`${setting}\npacket-beta\n  0: "a"`);
  return { value: ((read.document.pages[0] as PlotPage).data as { bitsPerRow?: number }).bitsPerRow, warnings: read.warnings };
};
const DROPPED_DIRECTIVE = 'Mermaid configuration directives were dropped.';
const DROPPED_FRONT = 'Mermaid front matter other than the title was dropped.';

describe('a setting found by its path, not its key alone', () => {
  it('reads a directive setting the key under another section as no setting of it', () => {
    const front = '---\nconfig:\n  packet:\n    bitsPerRow: 32\n---';
    expect(bits(`${front}\n%%{init: {"other": {"bitsPerRow": 16}}}%%`)).toEqual({ value: 32, warnings: [DROPPED_DIRECTIVE] });
  });

  it('reads a key that only ends in the name as no setting of it', () => {
    expect(bits('%%{init: {"packet": {"maxbitsPerRow": 16}}}%%')).toEqual({ value: undefined, warnings: [DROPPED_DIRECTIVE] });
    expect(bits('%%{init: {"packet": {"otherBitsPerRow": 16}}}%%').value).toBeUndefined();
  });

  it('reads a key under the wrong section of front matter as no setting of it, and warns that it was dropped', () => {
    expect(bits('---\nconfig:\n  other:\n    bitsPerRow: 16\n---')).toEqual({ value: undefined, warnings: [DROPPED_FRONT] });
    expect(bits('---\nconfig:\n  packet:\n    bitsPerRow: 16 # wide\n---')).toEqual({ value: 16, warnings: [] });
  });

  it('reads a gitGraph main branch name under the wrong section, in either form, as no setting of it', () => {
    for (const setting of ['---\nconfig:\n  other:\n    mainBranchName: trunk\n---', '%%{init: {"other": {"mainBranchName": "trunk"}}}%%']) {
      const read = readMermaidGitGraph(`${setting}\ngitGraph\n  commit\n  checkout main`);
      expect((read.document.pages[0] as PlotPage).data).not.toHaveProperty('mainBranch');
      expect(read.warnings).toEqual([setting.startsWith('---') ? DROPPED_FRONT : DROPPED_DIRECTIVE]);
    }
  });

  it('keeps a later directive over front matter', () => {
    expect(bits('---\nconfig:\n  packet:\n    bitsPerRow: 32\n---\n%%{init: {"packet": {"bitsPerRow": 16}}}%%')).toEqual({ value: 16, warnings: [] });
  });

  it('reads an escaped quote in a directive string', () => {
    const read = readMermaidGitGraph('%%{init: {"gitGraph": {"mainBranchName": "team\\"blue"}}}%%\ngitGraph\n  commit');
    expect((read.document.pages[0] as PlotPage).data).toMatchObject({ mainBranch: 'team"blue' });
    expect(read.warnings).toEqual([]);
  });
});
