# forge.story findings

No defects found. Checked and cleared:
- `ids.ts` matches Storybook 10's `sanitize`, `toId` and `toStartCaseStr` regex for regex.
- `isIndexId` cannot match a story id, because `sanitize` strips colons from both titles and meta ids.
- The story order `loadIndexBundle` gets from `source.index` is already primary-first: `vite/storyIndex.ts:86` builds the index through `byComponent`. So the bundle's story order and `indexRenderOf`'s choice of file agree with `indexEntries`.
- `commonTags` and the tag intersection in `indexEntries` give the same answer, including when the first entry has no tags.
- The `descriptions` and `byTitle` keys cannot hit the prototype chain: every story id contains `--` or ends in `:index`.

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
