# plot.part1_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked GitGraph replay, diagram compilation, command editing and defaults, and Journey layout and editing.

## Findings

- **Inserting a GitGraph commit can silently retarget a later cherry-pick** (medium). `packages/plot/src/gitgraph/replay.ts:55` assigns unnamed commit IDs from their position in the replay. `packages/plot/src/gitgraph/structure.ts:30` inserts a command without updating existing references to those IDs. When the original ID is reused by a different commit on an eligible branch, the cherry-pick still runs and the diagram shows it coming from the wrong commit.
- **The default GitGraph merge can select a branch with the same head** (low). `packages/plot/src/gitgraph/structure.ts:81` treats a branch with a fork point as mergeable without comparing its head with the current branch. Converting a command to Merge can therefore choose a recently created branch that replay rejects, even when an older branch has a distinct head and could merge.
