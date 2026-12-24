# forge.story — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered story declarations, identity, native and CSF loader dispatch, component index bundles, library lookup, and tags.

## One story's preparation failure makes the whole component index unavailable

Medium severity. Confirmed by source inspection in `packages/forge/src/story/indexBundle.ts:81`. The index loader awaits each story's preparation in sequence and returns the bundle only when every call succeeds. If one story's preparation rejects, the index loses its API, description, custom renderer, and all successfully prepared sibling stories. Standalone stories already isolate preparation failures per sibling in `packages/forge/src/shell/storyLoads.ts`. Preserve the component index and report the preparation error alongside the affected story.
