# forge.shell.part2_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered story loading and capture, sidebar views and navigation, trial-frame state, overflow observation, and routing.

## Moving a story file can leave its old module loaded

Medium severity. Confirmed by source inspection in `packages/forge/src/shell/useStoryRegistry.ts` and `packages/forge/src/shell/storyLoads.ts`. The registry notices a changed file path under a stable story ID and drops obsolete file import promises. The loaded story and any load error are retained by ID alone. The new instrument can therefore render the previously loaded module or continue showing an error from the old file, without requesting the new one. Invalidate the loaded result and fault when an entry's file changes.

## Editing a secondary story file can strand a loading component index page

Low severity. Confirmed by source inspection in `packages/forge/src/shell/storyLoads.ts` and `packages/forge/src/shell/instrumentCache.ts`. Reload invalidates the affected index page's in-flight imports, but only bumps the edited file's generation. An index page uses its primary file for its generation. If the page is already loading and the index is unchanged, an edit to a secondary file can discard the in-flight result without remounting the loader or triggering another request. Advance the pending request identity for every affected page.
