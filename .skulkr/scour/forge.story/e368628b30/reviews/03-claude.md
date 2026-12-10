## An index page's custom render comes from whichever file appears first in the index, not from the primary file
- where: packages/forge/src/story/indexBundle.ts:92 (loadIndexBundle)
- scenario: title `ui/Bar` has stories in `lab/BarArc.stories.tsx` and `Bar.stories.tsx`, and the index lists BarArc's entries first (for example, sorted by path). Both metas set `index` (or `parameters.forge.index`). `files` is built in index order, so `mods.map(indexRenderOf).find(...)` returns BarArc's render. The bundle's description, library and `api` all come from the primary file, `Bar.stories.tsx` (`byComponent`/`primaryFile`, and `indexEntries` routes the page to that file), so the page uses Bar's description with BarArc's layout. The primary file's `index` should win, with the other files as a fallback.
- evidence: read
- severity: low
- fix: packages/forge/src/story/indexBundle.ts
- size: line
- cause: render lookup ignores primary-file precedence
- confidence: sure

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
