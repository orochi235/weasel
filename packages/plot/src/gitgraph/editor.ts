/** A gitgraph's title and tags, edited in place. */
import { withTitle } from '../chartTitle';
import type { PlotEditor } from '../editing/editors';
import { setGitTag } from './edit';
import { gitCommitAt } from './replay';
import { removeGitCommand } from './structure';
import type { GitGraphData } from './types';

/** Nothing is dragged; a commit's tag is edited in place, and deleting the tag leaves the commit. */
export const gitgraphEditor: PlotEditor<GitGraphData> = {
  handle: () => null,
  drag: () => null,
  text(data, datum, text) {
    if (datum.edit === 'title') return withTitle(data, text);
    // A datum kept from an older graph may name a command that no longer makes a commit.
    if (datum.edit !== 'tag' || typeof datum.command !== 'number' || gitCommitAt(data, datum.command) === undefined) return data;
    return setGitTag(data, datum.command, text);
  },
  remove(data, { edit, command }) {
    if (typeof command !== 'number' || gitCommitAt(data, command) === undefined) return null;
    if (edit === 'tag') return { list: 'tag', at: [command, 0], without: (d) => setGitTag(d, command, '') };
    return { list: 'command', at: [command], without: (d) => removeGitCommand(d, command) };
  },
};
