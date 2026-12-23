## A failed import in one story file prevents the component index from showing stories from healthy files
- where: packages/forge/src/story/indexBundle.ts:79 (loadIndexBundle)
- scenario: A component has Basic in Chip.stories.tsx and Arc in ChipArc.stories.tsx. During development, Arc's module fails to import after an edit, while Basic still loads. Opening the component index rejects the whole bundle through Promise.all, even though Basic can be shown and the loader promises a page when at least one indexed story loads.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/indexBundle.ts
- size: function
- cause: fail-fast import aggregation
- confidence: sure

## Typed story state can be declared without anything to initialize it
- where: packages/forge/src/story/types.ts:91 (StorySpec)
- scenario: A native story calls story<Record<string, never>, { count: number }>({ render: ({ state }) => state.count }) and omits initialState. It typechecks, but the native loader stores a null initializer and documentInstrument seeds the trial with null. Rendering throws. A story promising object state should require an initializer that supplies it.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/types.ts, packages/forge/src/story/define.ts
- size: design
- cause: optional initializer independent of state type
- confidence: sure

## Typed story config can be declared without a schema supplying its required fields
- where: packages/forge/src/story/types.ts:89 (StorySpec)
- scenario: A native story calls story<{ label: string }>({ render: ({ config }) => config.label.toUpperCase() }) and omits config. It typechecks, but loadNativeModule supplies an empty schema. At the trial defaults the label is undefined and rendering throws. A story promising required config fields should require a schema that supplies them.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/types.ts, packages/forge/src/story/define.ts
- size: design
- cause: optional schema independent of config type
- confidence: sure

## A failed story-specific preparation hides every story on the component index
- where: packages/forge/src/story/indexBundle.ts:87 (loadIndexBundle)
- scenario: A project's documented prepare hook dynamically imports a dependency only for Arc. That import rejects and Basic needs no preparation. The normal story loader settles Basic independently, but the component index rejects before it can display Basic. A story-specific failure should leave the prepared siblings available.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/indexBundle.ts
- size: function
- cause: preparation rejection escapes the page loader
- confidence: sure

## Two files that share a component title can silently publish the same story route
- where: packages/forge/src/story/ids.ts:21 (storyId)
- scenario: Chip.stories.tsx and ChipArc.stories.tsx both declare meta({ title: 'ui/Chip' }) and export Default, while demonstrating different states of Chip. Sharing a title across files is supported. Both exports receive ui-chip--default, so the workshop map keeps the later entry and both index sections link to the same story. Preserve Storybook's ID formula and diagnose the collision so the author can assign distinct export names or meta IDs.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/plugin.ts
- size: function
- cause: generated story IDs are accepted without a uniqueness check
- confidence: sure

## A native story's custom name is lost in the sidebar when re-exported
- where: packages/forge/src/story/native.ts:22 (loadNativeModule)
- scenario: A story declared with name 'Compact with icon' is re-exported as Compact from a native story file, using the documented named re-export pattern. The trial labels it 'Compact with icon' from the runtime spec, but the index follows the declaration only for membership, tags, isolation and viewport. Its sidebar label falls back to 'Compact'. Both views should use the declared name.
- evidence: read
- severity: low
- fix: packages/forge/src/vite/indexFile.ts, packages/forge/src/vite/foreignStories.ts
- size: function
- cause: static re-export metadata omits the story name
- confidence: sure

## Native story schemas accept top-level keys that the workshop removes from config
- where: packages/forge/src/story/types.ts:89 (StorySpec)
- scenario: A story for a playhead widget declares config: f.schema({ $playhead: f.number(0) }) and renders config.$playhead.toFixed(). The schema and render typecheck, but StoryTrial strips $playhead before passing config to render, so the trial throws. The declaration should reject reserved top-level names or keep the workshop's internal values outside the story's config namespace.
- evidence: read
- severity: low
- fix: packages/forge/src/story/types.ts, packages/forge/src/story/define.ts, packages/forge/src/shell/globals.ts
- size: design
- cause: shared namespace for internal and authored config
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

<!-- done: 7 findings, files read: 13 -->
