## Distinct story exports can receive the same routable ID
- where: packages/forge/src/story/ids.ts:21 (storyId)
- scenario: A component exports both `WithIcon2` and `WithIcon_2` as stories. Both names normalize to `With Icon 2`, so the index gives them the same ID and the workshop's ID-keyed load state cannot open each independently. Detect and diagnose duplicate IDs before publishing them, or provide a supported disambiguator.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/indexFile.ts, packages/forge/src/story/ids.ts
- size: design
- cause: lossy export-name normalization without collision validation
- confidence: sure

## A story can require a config field without declaring a schema
- where: packages/forge/src/story/types.ts:89 (StorySpec)
- scenario: An author reuses a typed render callback as in `story<{ label: string }>({ render: ({ config }) => config.label.toUpperCase() })` and omits the schema. The declaration accepts it, but the native loader supplies the empty schema, so opening the story throws. A story requiring config fields should also have to provide their schema.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/define.ts
- size: design
- cause: config is optional for every config type
- confidence: sure

## A stateful story can omit the initializer for its required state
- where: packages/forge/src/story/types.ts:91 (StorySpec)
- scenario: An author extracts a typed render callback from the Counter pattern and declares `story<Record<string, never>, { n: number }>({ render: ({ state }) => state.n })` without `initialState`. The declaration accepts it and the index specimen calls the renderer with null from its initialization fallback, so rendering throws. Require an initializer when the declared state must be present.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/define.ts
- size: design
- cause: initializer is optional for every state type
- confidence: sure

## Custom index pages receive a gallery flag based on story tags rather than the documented meta tag
- where: packages/forge/src/story/types.ts:68 (IndexContext.gallery)
- scenario: A native file declares `meta({ tags: ['gallery'], index: ({ gallery }) => gallery ? 'Gallery' : 'Component' })` and gives one story `tags: ['!gallery']`. The custom render gets false even though the meta is tagged gallery. The reverse occurs when every story adds gallery and the meta does not. The flag's contract needs to match the effective page tags, or it needs to carry the actual meta tag.
- evidence: read
- severity: low
- size: line
- cause: the documented source of the flag differs from the page's common-tag rule
- confidence: sure

## Function-valued state is accepted as a direct value and executed as an updater
- where: packages/forge/src/story/types.ts:13 (StoryContext.setState)
- scenario: A story uses `initialState: () => () => 'default'` to hold a callable formatter and calls `setState(() => 'custom')` to replace it. The direct-value arm of the type accepts the call, but the index specimen treats every function as an updater and stores the string. A later render calling `state()` throws. The type needs to require updater form for a function-valued replacement, or the two operations need distinct APIs.
- evidence: read
- severity: low
- size: design
- cause: callable state overlaps the updater variant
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

<!-- done: 5 findings, files read: 13 -->
