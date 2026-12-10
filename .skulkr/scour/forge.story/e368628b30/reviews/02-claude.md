# forge.story findings

No defects I would defend. Checked and cleared:

- `ids.ts` `sanitize` / `storyNameFromExport` match Storybook's csf `sanitize` / `toStartCaseStr` regex for regex; ids use the export name, display names use `spec.name`, as Storybook does.
- `indexBundle.ts` takes its `render`, primary file and story order from `entries` order; the vite index (`vite/storyIndex.ts:86`) is already `byComponent`-ordered, so the primary file comes first and its index render wins.
- Tag intersection in `commonTags` and `indexEntries` agree (both order-independent intersections across colliding titles).
- `native.ts` decorator order (story then meta, innermost first) matches the `LoadedStory.decorators` doc.

## Files read
packages/forge/src/story/Counter.stories.tsx
packages/forge/src/story/api.ts
packages/forge/src/story/declarationEmit.fixture.ts
packages/forge/src/story/define.ts
packages/forge/src/story/ids.ts
packages/forge/src/story/indexBundle.ts
packages/forge/src/story/indexPages.ts
packages/forge/src/story/library.ts
packages/forge/src/story/load.ts
packages/forge/src/story/native.ts
packages/forge/src/story/tags.ts
packages/forge/src/story/types.ts

<!-- done: 0 findings, files read: 12 -->
