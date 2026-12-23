## A secondary story file can replace another component's index renderer
- where: packages/forge/src/story/indexBundle.ts:98 (loadIndexBundle)
- scenario: `ui/ColorField` and `UI/ColorField` share an index ID and export different stories. The first title supplies the page's metadata and uses the generated index. If the second title has a custom renderer, it takes over the shared page and receives the first component's context. Sharing the ID should preserve the first title's page while still loading the stories under their individual titles.
- evidence: read
- severity: low
- fix:
- size: function
- cause: renderer fallback crosses title boundaries
- confidence: likely

## A stateless native story is typed to receive undefined but receives null
- where: packages/forge/src/story/types.ts:87 (StorySpec)
- scenario: A native story omits `initialState` and renders `state === undefined ? 'Ready' : 'Has state'`. The default type says its state is undefined, but the native loader supplies no initializer and both the document instrument and the index specimen seed null. The story renders 'Has state' on its first render.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/define.ts
- size: design
- cause: no-state generic default differs from the runtime sentinel
- confidence: sure

## A native story can require typed config while omitting its schema
- where: packages/forge/src/story/types.ts:89 (StorySpec)
- scenario: `story<{ label: string }>({ render: ({ config }) => config.label.toUpperCase() })` typechecks. The native loader supplies an empty schema and the first render throws because `label` is missing. A story whose config type requires fields needs a schema providing those fields.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional schema for every config type
- confidence: sure

## A native story can require typed state while omitting its initializer
- where: packages/forge/src/story/types.ts:91 (StorySpec)
- scenario: `story<Record<string, never>, { count: number }>({ render: ({ state }) => state.count })` typechecks. A fresh trial sees null and throws before any state can be set. A story whose state type requires a value needs an initializer supplying it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional initializer for every state type
- confidence: sure

## The globals setter type permits methods that fail in document trials
- where: packages/forge/src/story/types.ts:110 (StoryAnswers.setGlobals)
- scenario: A custom story loader supplies a StoryAnswers object whose `setGlobals` method updates a map on `this`. An isolated frame calls it on the object successfully. The workshop's document trial extracts the method and calls it without a receiver, so mounting or clearing globals throws.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/StoryTrial.tsx
- size: function
- cause: globals callback loses its receiver on the document path
- confidence: sure

## IndexContext.gallery can be false even when the meta is tagged gallery
- where: packages/forge/src/story/types.ts:68 (IndexContext)
- scenario: A custom index belongs to a native meta tagged `gallery`, and one of its stories has `tags: ['!gallery']`. The documented meta-based check promises true, but the index context receives false because gallery is computed from the tags shared by every shown story. The contract should describe the page-level tag intersection so custom indexes can branch on the same rule Forge uses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: context documentation describes the source meta instead of the computed page tags
- confidence: sure

## Files read

packages/forge/src/story/Counter.stories.tsx
packages/forge/src/story/api.ts
packages/forge/src/story/declarationEmit.fixture.ts
packages/forge/src/story/define.ts
packages/forge/src/story/exportFilter.ts
packages/forge/src/story/ids.ts
packages/forge/src/story/indexBundle.ts
packages/forge/src/story/indexPages.ts
packages/forge/src/story/library.ts
packages/forge/src/story/load.ts
packages/forge/src/story/native.ts
packages/forge/src/story/tags.ts
packages/forge/src/story/types.ts

<!-- done: 6 findings, files read: 13 -->
