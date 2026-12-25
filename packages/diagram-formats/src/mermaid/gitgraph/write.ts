/** A plot page holding a gitgraph as Mermaid `gitGraph` text: front matter for its title, then a line per command. */
import { replayGitGraph, type GitCommand, type GitGraphData } from '@weasel-js/plot';
import type { ExportResult, PlotPage } from '../../document';
import { titleLines } from '../common/lines';
import { settingLines } from '../common/setting';
import { distinctSpellings } from '../common/spellings';
import { oneLine } from '../common/text';
import { plotToWrite } from '../plotCoverage';

type Warn = (m: string) => void;

/** `s` in double quotes, which Mermaid strings cannot hold, so a quote inside becomes a single one. */
function quoted(text: string, warn: Warn): string {
  const s = oneLine(text, 'gitGraph', warn);
  if (s.includes('"')) warn('Mermaid strings hold no double quotes; they were written as single quotes.');
  return `"${s.replace(/"/g, "'")}"`;
}

/** `name` as a Mermaid string holds it: on one line, its double quotes made single. `warn` hears of each change. */
function spelled(name: string, warn: Warn): string {
  const s = oneLine(name, 'gitGraph', warn);
  if (s.includes('"')) warn('Mermaid strings hold no double quotes; they were written as single quotes.');
  return s.replace(/"/g, "'");
}

/** Each of `names` as `spelled` writes it, and where that makes it another of `names`, numbered so that it stays
 *  apart. Every use writes the map's spelling unchanged. */
const spellings = (names: Iterable<string>, warn: Warn): Map<string, string> => distinctSpellings(
  names, (name) => spelled(name, warn),
  () => warn('Mermaid strings hold one line and no double quotes; names that would then be another\'s were numbered.'),
);

/** The names of `commands`' branches, `main` among them, and of their commits, each as `spellings` writes it. */
function namesIn(commands: readonly GitCommand[], main: string, warn: Warn): Names {
  const branches = [main, ...commands.flatMap((c) => (c.kind === 'branch' || c.kind === 'checkout' ? [c.name] : c.kind === 'merge' ? [c.branch] : []))];
  const commits = commands.flatMap((c) => (c.kind === 'cherry-pick' ? [c.id, c.parent] : [c.kind === 'commit' || c.kind === 'merge' ? c.id : undefined]));
  return { branch: spellings(branches, warn), commit: spellings(commits.filter((c) => c !== undefined), warn) };
}

interface Names { branch: ReadonlyMap<string, string>; commit: ReadonlyMap<string, string> }

/** A name as `names` spells it, bare where Mermaid reads it back the same, else quoted. */
function nameText(s: string, names: ReadonlyMap<string, string>): string {
  const name = names.get(s)!;
  return /^[^\s"]+$/.test(name) ? name : `"${name}"`;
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
  const branch = (name: string) => nameText(name, names.branch);
  const id = (value: string | undefined) => (value === undefined ? undefined : names.commit.get(value)!);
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

/**
 * `data`'s commands with each id a cherry-pick's `id` or `parent` names, where weasel's replay gave it to a commit or a
 * merge with none of its own, written on that command. Mermaid numbers an unlabelled commit its own way, so a
 * reference to weasel's `#n` would name nothing there. Giving one command its id leaves every other generated id as it
 * was, and an unreferenced commit stays unlabelled. A cherry-pick's own commit takes no id, since its `id` names the
 * commit it copies, so `warn` hears of a reference to one.
 */
function namedRefs(data: GitGraphData, warn: Warn): readonly GitCommand[] {
  const given = (c: GitCommand) => (c.kind === 'commit' || c.kind === 'merge' ? c.id : undefined);
  const generated = new Map(replayGitGraph(data).commits
    .filter((c) => given(data.commands[c.command]!) === undefined).map((c) => [c.id, c.command]));
  const named = new Map<number, string>();
  for (const cmd of data.commands) {
    if (cmd.kind !== 'cherry-pick') continue;
    for (const ref of [cmd.id, cmd.parent]) {
      const at = ref === undefined ? undefined : generated.get(ref);
      if (at === undefined) continue;
      if (data.commands[at]!.kind === 'cherry-pick') {
        warn('Mermaid gives a cherry-picked commit no id; a cherry-pick naming one by the id weasel gave it names nothing there.');
      } else {
        named.set(at, ref!);
      }
    }
  }
  return data.commands.map((c, k) => ((c.kind === 'commit' || c.kind === 'merge') && named.has(k) ? { ...c, id: named.get(k)! } : c));
}

/** Front matter naming the chart and, when it is not `main`, its main branch. */
function frontLines(title: string | undefined, mainBranch: string): string[] {
  return mainBranch === 'main' ? titleLines(title) : settingLines(title, 'gitGraph', 'mainBranchName', mainBranch);
}

/** Writes `page`'s gitgraph as Mermaid. Throws on a page holding another kind of chart. */
export function writeMermaidGitGraph(page: PlotPage): ExportResult {
  const { data, warnings } = plotToWrite(page, 'gitgraph', 'a gitGraph');
  const warn = (m: string) => warnings.add(m);
  const header = data.orientation === undefined ? 'gitGraph' : `gitGraph ${data.orientation}:`;
  const main = data.mainBranch ?? 'main';
  const commands = namedRefs(data, warn);
  const names = namesIn(commands, main, warn);
  const lines = [...frontLines(data.title, names.branch.get(main)!), header, ...commands.map((c) => `  ${commandLine(c, names, warn)}`)];
  return { text: `${lines.join('\n')}\n`, warnings: warnings.all() };
}
