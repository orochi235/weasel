/** A gitgraph's title and tags, edited in place. */
import { withTitle } from '../chartTitle';
import type { PlotEditor } from '../editing/editors';
import { setGitTag } from './edit';
import { gitCommitAt } from './replay';
import type { GitGraphData } from './types';

/** Nothing is dragged; a commit's tag is edited in place. */
export const gitgraphEditor: PlotEditor<GitGraphData> = {
  handle: () => null,
  drag: () => null,
  text(data, datum, text) {
    if (datum.edit === 'title') return withTitle(data, text);
    // A datum kept from an older graph may name a command that no longer makes a commit.
    if (datum.edit !== 'tag' || typeof datum.command !== 'number' || gitCommitAt(data, datum.command) === undefined) return data;
    return setGitTag(data, datum.command, text);
  },
};
