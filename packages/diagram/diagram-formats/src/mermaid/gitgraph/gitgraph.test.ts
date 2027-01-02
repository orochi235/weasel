import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { replayGitGraph, type GitGraphData } from '@weasel-js/plot';
import { describe, expect, it } from 'vitest';
import type { PlotPage } from '../../document';
import { DIAGRAM_MERMAID } from '../format';
import { readMermaidGitGraph } from './read';
import { writeMermaidGitGraph } from './write';

const FIXTURES = ['release.mmd', 'vertical.mmd'];
const fixture = (name: string) => readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'gitgraph', name), 'utf8');
const plotOf = (text: string) => readMermaidGitGraph(text).document.pages[0] as PlotPage;
const pageOf = (data: GitGraphData): PlotPage => ({ kind: 'plot', id: 'p', width: 10, height: 10, data });

describe('reading a Mermaid gitGraph', () => {
  it('reads each statement as a command onto one plot page, titled by the front matter', () => {
    const { document, warnings } = readMermaidGitGraph(fixture('release.mmd'));
    const page = document.pages[0] as PlotPage;
    expect(page).toMatchObject({ kind: 'plot', id: 'page-1', name: 'Release flow', width: 900, height: 420 });
    expect(page.data).toEqual({
      kind: 'gitgraph',
      title: 'Release flow',
      commands: [
        { kind: 'commit', id: 'ZERO' },
        { kind: 'branch', name: 'develop', order: 2 },
        { kind: 'commit', id: 'A', message: 'start develop' },
        { kind: 'branch', name: 'feature', order: 3 },
        { kind: 'commit', type: 'HIGHLIGHT' },
        { kind: 'commit' },
        { kind: 'checkout', name: 'develop' },
        { kind: 'commit', type: 'REVERSE', tag: 'revert-1' },
        { kind: 'checkout', name: 'main' },
        { kind: 'branch', name: 'hotfix', order: 1 },
        { kind: 'commit', id: 'FIX' },
        { kind: 'checkout', name: 'main' },
        { kind: 'merge', branch: 'hotfix', tag: 'v1.0.1' },
        { kind: 'checkout', name: 'develop' },
        { kind: 'merge', branch: 'feature', id: 'M1', type: 'HIGHLIGHT' },
        { kind: 'cherry-pick', id: 'FIX', tag: 'picked' },
        { kind: 'checkout', name: 'main' },
        { kind: 'merge', branch: 'develop', tag: 'v2.0' },
      ],
    });
    expect(warnings).toEqual(['Commit messages are kept but not drawn.']);
  });

  it('reads the run direction, quoted branch names, and a merge cherry-picked with its parent', () => {
    const data = plotOf(fixture('vertical.mmd')).data as GitGraphData;
    expect(data.orientation).toBe('TB');
    expect(data.commands[6]).toEqual({ kind: 'branch', name: 'release x' });
    expect(data.commands[9]).toEqual({ kind: 'cherry-pick', id: 'm', parent: 'c' });
    expect((plotOf('gitGraph BT:\n  commit').data as GitGraphData).orientation).toBe('BT');
    expect((plotOf('gitGraph:\n  commit').data as GitGraphData).orientation).toBeUndefined();
  });

  it('names the main branch by a mainBranchName setting, in front matter or a directive', () => {
    const front = readMermaidGitGraph('---\nconfig:\n  gitGraph:\n    mainBranchName: develop\n---\ngitGraph\n  commit\n  branch feature\n  checkout develop\n  commit');
    expect((front.document.pages[0] as PlotPage).data).toMatchObject({ mainBranch: 'develop' });
    expect(front.warnings).toEqual([]);
    const directive = readMermaidGitGraph('%%{init: {\'gitGraph\': {\'mainBranchName\': \'trunk\'}}}%%\ngitGraph\n  commit\n  checkout trunk');
    expect((directive.document.pages[0] as PlotPage).data).toMatchObject({ mainBranch: 'trunk' });
    expect(directive.warnings).toEqual([]);
  });

  it('warns on what it drops', () => {
    expect(readMermaidGitGraph('%%{init: {\'theme\': \'dark\', \'gitGraph\': {\'mainBranchName\': \'trunk\'}}}%%\ngitGraph\n  commit').warnings)
      .toEqual(['Mermaid configuration directives were dropped.']);
    expect(readMermaidGitGraph('---\nconfig:\n  theme: dark\n---\ngitGraph\n  commit').warnings)
      .toEqual(['Mermaid front matter other than the title was dropped.']);
  });

  it('throws, naming the line, on what it cannot read', () => {
    const fails = (body: string) => () => readMermaidGitGraph(`gitGraph\n${body}`);
    expect(fails('  commit\n  checkout dev')).toThrow('Mermaid, line 3: cannot check out "dev": there is no such branch; create it with "branch dev"');
    expect(fails('  commit\n  branch main')).toThrow('Mermaid, line 3: a branch "main" already exists; check it out instead');
    expect(fails('  commit\n\n  merge main')).toThrow('Mermaid, line 4: "main" cannot be merged into itself');
    expect(fails('  branch b\n  checkout main\n  commit\n  merge b')).toThrow('Mermaid, line 5: cannot merge "b": it has no commits');
    expect(fails('  commit id: "x"\n  cherry-pick id: "x"')).toThrow('Mermaid, line 3: cannot cherry-pick "x": it is already on "main"');
    expect(fails('  cherry-pick id: "x"')).toThrow('Mermaid, line 2: cannot cherry-pick "x": there is no such commit');
    expect(fails('  cherry-pick tag: "x"')).toThrow('Mermaid, line 2: cherry-pick needs the id of the commit it copies');
    expect(fails('  commit kind: x')).toThrow(/line 2: "kind" is not an attribute of commit/);
    expect(fails('  commit type: BIG')).toThrow(/line 2: "BIG" is not a commit type/);
    expect(fails('  commit id: "a" id: "b"')).toThrow('Mermaid, line 2: "id" is given twice');
    expect(fails('  branch b order: first')).toThrow(/line 2: "first" is not an order/);
    expect(fails('  rebase main')).toThrow('Mermaid, line 2: "rebase" is not a gitGraph statement');
    expect(() => readMermaidGitGraph('gitGraph RL:')).toThrow(/line 1: "gitGraph RL:" is not a gitGraph header/);
  });
});

describe('writing a Mermaid gitGraph', () => {
  it('round-trips each fixture', () => {
    for (const name of FIXTURES) {
      const page = plotOf(fixture(name));
      const { text, warnings } = writeMermaidGitGraph(page);
      expect(warnings).toEqual([]);
      expect(plotOf(text).data).toEqual(page.data);
    }
  });

  it('writes plainly, quoting what needs it', () => {
    expect(writeMermaidGitGraph(plotOf(fixture('vertical.mmd'))).text).toBe([
      'gitGraph TB:',
      '  commit id: "a"',
      '  branch side',
      '  commit id: "b"',
      '  checkout main',
      '  commit id: "c"',
      '  merge side id: "m"',
      '  branch "release x"',
      '  commit',
      '  cherry-pick id: "b"',
      '  cherry-pick id: "m" parent: "c"',
      '',
    ].join('\n'));
    expect(writeMermaidGitGraph(plotOf(fixture('release.mmd'))).text).toMatch(/^---\ntitle: "Release flow"\n---\ngitGraph\n {2}commit id: "ZERO"\n {2}branch develop order: 2\n {2}commit id: "A" msg: "start develop"\n/);
  });

  it('warns on what Mermaid cannot hold', () => {
    const trunk: GitGraphData = {
      kind: 'gitgraph', mainBranch: 'trunk',
      commands: [{ kind: 'commit', tag: 'say "hi"' }, { kind: 'branch', name: 'b' }, { kind: 'checkout', name: 'trunk' }],
    };
    const { text, warnings } = writeMermaidGitGraph(pageOf(trunk));
    expect(text).toBe('---\nconfig:\n  gitGraph:\n    mainBranchName: "trunk"\n---\ngitGraph\n  commit tag: "say \'hi\'"\n  branch b\n  checkout trunk\n');
    expect(warnings).toEqual(['Mermaid strings hold no double quotes; they were written as single quotes.']);
    expect(() => writeMermaidGitGraph({ ...pageOf(trunk), data: { kind: 'pie', slices: [] } as never })).toThrow(/as a gitGraph only/);
  });

  it('writes a main branch not named main as a mainBranchName setting, which reads back', () => {
    const data: GitGraphData = {
      kind: 'gitgraph', title: 'T', mainBranch: 'trunk',
      commands: [{ kind: 'commit' }, { kind: 'branch', name: 'main' }, { kind: 'commit' }, { kind: 'checkout', name: 'trunk' }, { kind: 'merge', branch: 'main' }],
    };
    const { text, warnings } = writeMermaidGitGraph(pageOf(data));
    expect(text.startsWith('---\ntitle: "T"\nconfig:\n  gitGraph:\n    mainBranchName: "trunk"\n---\n')).toBe(true);
    expect(warnings).toEqual([]);
    const back = readMermaidGitGraph(text);
    expect((back.document.pages[0] as PlotPage).data).toEqual(data);
    expect(back.warnings).toEqual([]);
  });

  it('rounds a branch order that is not a whole number, and drops one below zero or not a number, with warnings', () => {
    const orders = [1.5, -1, Number.NaN];
    const data = { kind: 'gitgraph' as const, commands: orders.map((order, i) => ({ kind: 'branch' as const, name: `b${i}`, order })) };
    const { text, warnings } = writeMermaidGitGraph({ kind: 'plot', id: 'p', width: 10, height: 10, data });
    expect((readMermaidGitGraph(text).document.pages[0] as PlotPage).data).toMatchObject({
      commands: [{ name: 'b0', order: 2 }, { name: 'b1' }, { name: 'b2' }],
    });
    expect(warnings).toEqual(['Mermaid branch orders are whole numbers; others were rounded.', 'Mermaid branch orders are whole numbers from 0; others were dropped.']);
  });

  it('warns of a page name its title does not match', () => {
    expect(writeMermaidGitGraph({ ...pageOf({ kind: 'gitgraph', commands: [] }), name: 'History' }).warnings).toContain('Mermaid names a chart by its title; a page name the title does not match was dropped.');
  });
});

describe('the Mermaid format', () => {
  it('reads a gitGraph by its header and writes a plot page as one', async () => {
    const { document } = await DIAGRAM_MERMAID.read!(fixture('vertical.mmd'));
    expect((document.pages[0] as PlotPage).data.kind).toBe('gitgraph');
    expect(DIAGRAM_MERMAID.detect(fixture('release.mmd'))).toBe(true);
    expect(DIAGRAM_MERMAID.write!(document).text.startsWith('gitGraph TB:\n')).toBe(true);
    expect(((await DIAGRAM_MERMAID.read!('gitGraph LR:\n  commit')).document.pages[0] as PlotPage).data.kind).toBe('gitgraph');
  });
});

describe('writing names holding a double quote', () => {
  it('spells each one way throughout, kept apart from the others', () => {
    const data: GitGraphData = { kind: 'gitgraph', mainBranch: 'a"b', commands: [
      { kind: 'commit', id: 'x"1' }, { kind: 'commit', id: "x'1" },
      { kind: 'branch', name: 'c"d' }, { kind: 'commit', id: 'y"1' }, { kind: 'branch', name: "c'd" }, { kind: 'commit' },
      { kind: 'checkout', name: 'a"b' }, { kind: 'cherry-pick', id: 'y"1' }, { kind: 'merge', branch: 'c"d' },
    ] };
    const { text, warnings } = writeMermaidGitGraph(pageOf(data));
    const back = plotOf(text).data as GitGraphData;
    expect(back.mainBranch).toBe("a'b");
    expect(back.commands.filter((c) => c.kind === 'branch').map((c) => c.name)).toEqual(["c'd-2", "c'd"]);
    expect(back.commands.filter((c) => c.kind === 'commit').slice(0, 2).map((c) => c.id)).toEqual(["x'1-2", "x'1"]);
    expect(back.commands.find((c) => c.kind === 'cherry-pick')).toMatchObject({ id: "y'1" });
    expect(back.commands.find((c) => c.kind === 'merge')).toMatchObject({ branch: "c'd-2" });
    expect(warnings).toContain('Mermaid strings hold no double quotes; they were written as single quotes.');
  });
});

describe('a directive setting only a main branch name holding an apostrophe', () => {
  it('reads the name with no warning of a dropped directive', () => {
    const read = readMermaidGitGraph('%%{init: {"gitGraph": {"mainBranchName": "O\'Brien"}}}%%\ngitGraph\n  commit');
    expect((read.document.pages[0] as PlotPage).data).toMatchObject({ mainBranch: 'O\'Brien' });
    expect(read.warnings).toEqual([]);
  });
});

describe('writing names holding a line break', () => {
  it('spells each one way throughout, in front matter too, kept apart from the others', () => {
    const data: GitGraphData = { kind: 'gitgraph', mainBranch: 'release\nmain', commands: [
      { kind: 'commit' },
      { kind: 'branch', name: 'Release Candidate' }, { kind: 'commit', id: 'Fix\nbug' }, { kind: 'checkout', name: 'release\nmain' },
      { kind: 'branch', name: 'Release\nCandidate' }, { kind: 'commit', id: 'Fix bug' }, { kind: 'checkout', name: 'release\nmain' },
      { kind: 'cherry-pick', id: 'Fix\nbug' }, { kind: 'merge', branch: 'Release\nCandidate' },
    ] };
    const { text, warnings } = writeMermaidGitGraph(pageOf(data));
    const back = plotOf(text).data as GitGraphData;
    expect(back.mainBranch).toBe('release main');
    expect(back.commands.filter((c) => c.kind === 'branch').map((c) => c.name)).toEqual(['Release Candidate', 'Release Candidate-2']);
    expect(back.commands.filter((c) => c.kind === 'checkout').map((c) => c.name)).toEqual(['release main', 'release main']);
    expect(back.commands.filter((c) => c.kind === 'commit').map((c) => c.id)).toEqual([undefined, 'Fix bug-2', 'Fix bug']);
    expect(back.commands.find((c) => c.kind === 'cherry-pick')).toMatchObject({ id: 'Fix bug-2' });
    expect(back.commands.find((c) => c.kind === 'merge')).toMatchObject({ branch: 'Release Candidate-2' });
    expect(warnings).toContain('Mermaid gitGraph text holds one line; line breaks were written as spaces.');
    expect(warnings).toContain('Mermaid strings hold one line and no double quotes; names that would then be another\'s were numbered.');
  });
});

describe('a cherry-pick naming a commit by the id the replay gave it', () => {
  const history = (data: GitGraphData) => replayGitGraph(data).commits.map(({ id, branch, parents, source }) => ({ id, branch, parents, source }));

  it('writes that id on the commit, and on a merge and its parent, and leaves the rest unlabelled', () => {
    const picked: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit' }, { kind: 'branch', name: 'feature' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' },
      { kind: 'cherry-pick', id: '#1' },
    ] };
    const merged: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit' }, { kind: 'branch', name: 'feature' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' }, { kind: 'commit' },
      { kind: 'branch', name: 'rel' }, { kind: 'checkout', name: 'feature' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' },
      { kind: 'merge', branch: 'feature' }, { kind: 'checkout', name: 'rel' }, { kind: 'cherry-pick', id: '#4', parent: '#3' },
    ] };
    const pickedText = writeMermaidGitGraph(pageOf(picked)).text;
    expect(pickedText).toBe('gitGraph\n  commit\n  branch feature\n  commit id: "#1"\n  checkout main\n  cherry-pick id: "#1"\n');
    const mergedText = writeMermaidGitGraph(pageOf(merged)).text;
    expect(mergedText).toContain('\n  commit id: "#3"\n  checkout main\n  merge feature id: "#4"\n');
    for (const [data, text] of [[picked, pickedText], [merged, mergedText]] as const) {
      expect(history(plotOf(text).data as GitGraphData)).toEqual(history(data));
    }
  });

  it('warns where the commit named is a cherry-pick, which Mermaid gives no id', () => {
    const data: GitGraphData = { kind: 'gitgraph', commands: [
      { kind: 'commit' }, { kind: 'branch', name: 'f' }, { kind: 'commit' }, { kind: 'checkout', name: 'main' },
      { kind: 'cherry-pick', id: '#1' }, { kind: 'checkout', name: 'f' }, { kind: 'cherry-pick', id: '#2' },
    ] };
    expect(writeMermaidGitGraph(pageOf(data)).warnings).toContain(
      'Mermaid gives a cherry-picked commit no id; a cherry-pick naming one by the id weasel gave it names nothing there.');
  });
});
