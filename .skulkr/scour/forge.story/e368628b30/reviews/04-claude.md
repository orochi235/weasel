## loadIndexBundle takes the custom index render from whichever file comes first, not the primary file that supplies the description and API
- where: packages/forge/src/story/indexBundle.ts:92 (loadIndexBundle)
- scenario: a title's stories live in `ui/Bar.stories.tsx` and `ui/lab/BarArc.stories.tsx`, both metas setting `index`, and the `index` handed in lists BarArc's entries first (`IndexBundleSource.index` doesn't require `byComponent` order; only the served index from `storyIndex.ts` is sorted that way). `description`, `library` and `api` come from `primary` (`byComponent(entries)[0]`, Bar), but `render` is `mods.map(indexRenderOf).find(...)` over `files` in raw entry order, so BarArc's index page renders under Bar's description. The fix is to prefer the primary file's render and fall back to the others.
- evidence: read
- severity: low
- size: line
- cause: render chosen by file order, not by primary file
- confidence: likely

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

<!-- done: 1 findings, files read: 12 -->
