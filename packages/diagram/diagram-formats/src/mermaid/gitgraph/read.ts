/** A Mermaid gitGraph as a one-page document holding a plot page. */
import { replayGitGraph, type GitGraphData } from '@weasel-js/plot';
import { Warnings } from '@weasel-js/registry';
import type { ImportResult, PlotPage } from '../../document';
import { lineError } from '../../lineError';
import { readPageName, statementsOf } from '../common/lines';
import { settingOf } from '../common/setting';
import { commandOf } from './parse';

/** The page a gitGraph is read onto. */
export const GITGRAPH_PAGE = { width: 900, height: 420 } as const;

const HEADER = /^gitGraph(?:\s+(LR|TB|BT))?\s*:?$/;

/** Reads a Mermaid `gitGraph` diagram, its main branch named by a `mainBranchName` setting. Throws, naming the line, on text that is not one, or a command Mermaid
 *  would refuse: checking out a branch never made, making one twice, a merge or cherry-pick with nothing to take. */
export function readMermaidGitGraph(text: string): ImportResult {
  const src = statementsOf(text);
  const header = HEADER.exec(src.header.text);
  if (header === null) throw lineError('Mermaid', src.header.line, `"${src.header.text}" is not a gitGraph header`);
  const commands = src.body.map(commandOf);
  const main = settingOf(src, 'gitGraph', 'mainBranchName', (name) => name);
  const data: GitGraphData = {
    kind: 'gitgraph',
    ...(main.value !== undefined && main.value !== 'main' ? { mainBranch: main.value } : {}),
    ...(src.title !== undefined && src.title !== '' ? { title: src.title } : {}),
    ...(header[1] !== undefined ? { orientation: header[1] as 'LR' | 'TB' | 'BT' } : {}),
    commands,
  };
  const { error } = replayGitGraph(data);
  if (error !== undefined) throw lineError('Mermaid', src.body[error.command]!.line, error.message);
  const warnings = new Warnings();
  if (commands.some((c) => c.kind === 'commit' && c.message !== undefined)) warnings.add('Commit messages are kept but not drawn.');
  const name = readPageName(main.rest, warnings);
  const page: PlotPage = { kind: 'plot', id: 'page-1', ...(name ? { name } : {}), ...GITGRAPH_PAGE, data };
  return { document: { pages: [page] }, warnings: warnings.all() };
}
