## Native story callbacks can require config without declaring a schema
- where: packages/forge/src/story/types.ts:89 (StorySpec)
- scenario: A story author reuses a render callback typed as `StoryContext<{ label: string }>` and calls `story({ render })` without a config schema. The callback supplies the config type, so the declaration typechecks. The native loader substitutes an empty schema, and a render that calls `config.label.toUpperCase()` throws. The declaration should require a schema when callbacks require config fields.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/define.ts
- size: design
- cause: optional schema independent of the inferred config type
- confidence: sure

## Native story callbacks can require state without providing an initializer
- where: packages/forge/src/story/types.ts:91 (StorySpec)
- scenario: An author reuses a render callback typed as `StoryContext<Record<string, never>, { n: number }>` and calls `story({ render })`. The callback supplies the state type, so the declaration typechecks. The native loader supplies no initializer, and the index preview passes null as state, so reading `state.n` throws. A story that requires populated state should require an initializer.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/define.ts
- size: design
- cause: optional initializer independent of the inferred state type
- confidence: sure

## Native meta rejects the component field used by the documented index lookup
- where: packages/forge/src/story/types.ts:29 (MetaSpec)
- scenario: A native story file titled `ui/Thing` imports a component named `A` and writes `meta({ title: 'ui/Thing', component: A })` to identify the component for its index page. This is the lookup described in the Forge README and the exact native meta shape exercised by the plugin's settled-index test. The object literal fails typechecking because `MetaSpec` has no component field. Dropping the field also removes the explicit binding, and the title-based fallback looks for Thing instead of A.
- evidence: read
- severity: medium
- size: line
- cause: native meta type omits the component selector already read by the plugin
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

<!-- done: 3 findings, files read: 13 -->
