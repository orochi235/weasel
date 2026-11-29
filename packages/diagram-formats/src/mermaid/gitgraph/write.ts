/** A plot page holding a gitgraph as Mermaid `gitGraph` text: front matter for its title, then a line per command. */
import type { GitCommand } from '@weasel-js/plot';
import { freshId } from '@weasel-js/registry';
import type { ExportResult, PlotPage } from '../../document';
import { titleLines, warnDroppedPageName } from '../common/lines';
import { oneLine } from '../common/text';

type Warn = (m: string) => void;

/** `s` in double quotes, which Mermaid strings cannot hold, so a quote inside becomes a single one. */
function quoted(text: string, warn: Warn): string {
  const s = oneLine(text, 'gitGraph', warn);
  if (s.includes('"')) warn('Mermaid strings hold no double quotes; they were written as single quotes.');
  return `"${s.replace(/"/g, "'")}"`;
}

/** Each of `names` as Mermaid strings hold it: its double quotes made single, and where that makes it another of
 *  `names`, numbered so that it stays apart. */
function spellings(names: Iterable<string>, warn: Warn): Map<string, string> {
  const all = new Set(names);
  const taken = new Set([...all].filter((n) => !n.includes('"')));
  const out = new Map<string, string>();
  for (const name of all) {
    if (!name.includes('"')) {
      out.set(name, name);
      continue;
    }
    const pick = freshId(name.replace(/"/g, "'"), taken, { bare: true, from: 2 });
    if (pick !== name.replace(/"/g, "'")) warn('Mermaid strings hold no double quotes; names that would then be another\'s were numbered.');
    taken.add(pick);
    out.set(name, pick);
  }
  return out;
}

/** The names of `commands`' branches, `main` among them, and of their commits, each as `spellings` writes it. */
function namesIn(commands: readonly GitCommand[], main: string, warn: Warn): Names {
  const branches = [main, ...commands.flatMap((c) => (c.kind === 'branch' || c.kind === 'checkout' ? [c.name] : c.kind === 'merge' ? [c.branch] : []))];
  const commits = commands.flatMap((c) => (c.kind === 'cherry-pick' ? [c.id, c.parent] : [c.kind === 'commit' || c.kind === 'merge' ? c.id : undefined]));
  return { branch: spellings(branches, warn), commit: spellings(commits.filter((c) => c !== undefined), warn) };
}

interface Names { branch: ReadonlyMap<string, string>; commit: ReadonlyMap<string, string> }

/** A name as `names` spells it, bare where Mermaid reads it back the same, else quoted. */
function nameText(s: string, names: ReadonlyMap<string, string>, warn: Warn): string {
  if (s.includes('"')) warn('Mermaid strings hold no double quotes; they were written as single quotes.');
  const name = names.get(s) ?? s;
  return /^[^\s"]+$/.test(name) ? name : `"${oneLine(name, 'gitGraph', warn)}"`;
}

/** ` key: value` for each of `pairs` that has a value, strings quoted. */
const attrs = (pairs: readonly [string, string | number | undefined, boolean][], warn: Warn): string =>
  pairs.flatMap(([key, value, quote]) => (value === undefined ? [] : [` ${key}: ${quote ? quoted(String(value), warn) : value}`])).join('');

/** A branch's order as Mermaid reads one, a whole number from 0: rounded, with a warning, where it is a number that is
 *  not one, and dropped, with a warning, where no whole number from 0 is near it. */
function branchOrder(order: number | undefined, warn: Warn): number | undefined {
  if (order === undefined) return undefined;
  const n = Math.round(order);
  if (!Number.isSafeInteger(n) || n < 0) {
    warn('Mermaid branch orders are whole numbers from 0; others were dropped.');
    return undefined;
  }
  if (n !== order) warn('Mermaid branch orders are whole numbers; others were rounded.');
  return n;
}

function commandLine(cmd: GitCommand, names: Names, warn: Warn): string {
  const branch = (name: string) => nameText(name, names.branch, warn);
  const id = (value: string | undefined) => {
    if (value?.includes('"')) warn('Mermaid strings hold no double quotes; they were written as single quotes.');
    return value === undefined ? undefined : names.commit.get(value) ?? value;
  };
  switch (cmd.kind) {
    case 'commit':
      return `commit${attrs([['id', id(cmd.id), true], ['type', cmd.type, false], ['tag', cmd.tag, true], ['msg', cmd.message, true]], warn)}`;
    case 'branch':
      return `branch ${branch(cmd.name)}${attrs([['order', branchOrder(cmd.order, warn), false]], warn)}`;
    case 'checkout':
      return `checkout ${branch(cmd.name)}`;
    case 'merge':
      return `merge ${branch(cmd.branch)}${attrs([['id', id(cmd.id), true], ['type', cmd.type, false], ['tag', cmd.tag, true]], warn)}`;
    case 'cherry-pick':
      return `cherry-pick${attrs([['id', id(cmd.id), true], ['tag', cmd.tag, true], ['parent', id(cmd.parent), true]], warn)}`;
  }
}

/** Front matter naming the chart and, when it is not `main`, its main branch. */
function frontLines(title: string | undefined, mainBranch: string): string[] {
  const named = titleLines(title);
  if (mainBranch === 'main') return named;
  const config = ['config:', '  gitGraph:', `    mainBranchName: ${JSON.stringify(mainBranch)}`];
  return named.length === 0 ? ['---', ...config, '---'] : [...named.slice(0, -1), ...config, '---'];
}

/** Writes `page`'s gitgraph as Mermaid. Throws on a page holding another kind of chart. */
export function writeMermaidGitGraph(page: PlotPage): ExportResult {
  const data = page.data;
  if (data.kind !== 'gitgraph') throw new Error(`Mermaid writes this chart as a gitGraph only; the page holds a ${(data as { kind: string }).kind}`);
  const warnings: string[] = [];
  const warn: Warn = (m) => {
    if (!warnings.includes(m)) warnings.push(m);
  };
  warnDroppedPageName(page, warn);
  const header = data.orientation === undefined ? 'gitGraph' : `gitGraph ${data.orientation}:`;
  const main = data.mainBranch ?? 'main';
  const names = namesIn(data.commands, main, warn);
  const lines = [...frontLines(data.title, names.branch.get(main)!), header, ...data.commands.map((c) => `  ${commandLine(c, names, warn)}`)];
  return { text: `${lines.join('\n')}\n`, warnings };
}
