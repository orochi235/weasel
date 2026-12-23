## An isolated story renders inside its component index document
- where: packages/forge/src/story/indexBundle.ts:86 (loadIndexBundle)
- scenario: Open the Select component index with the isolated story declared in packages/ui/src/components/Select/Select.stories.tsx. The generated index entry has no isolation flag, so the in-document loader imports the module and includes that story in the bundle. The generated index renders it through IndexStory in the workshop document. The same story opened directly gets its own iframe, which it declares it needs for placement against the window edge.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/indexPages.ts, packages/forge/src/frame/index/IndexPage.tsx
- size: design
- cause: isolation is enforced at the route boundary but lost when embedding specimens
- confidence: sure

## Component index routes merge titles whose explicit story IDs keep them distinct
- where: packages/forge/src/story/indexPages.ts:59 (indexEntries)
- scenario: Give two native files titles "UI/Color Field" and "UI/Color-Field" with explicit meta IDs "color-field" and "color-field-legacy". Both can export Basic and their individual story routes resolve separately. The index generator merges their pages under ui-color-field:index, and loadIndexBundle assembles both files' stories under the first title and primary file's metadata. The separate story namespaces have no separate component pages.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/indexBundle.ts, packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/buildComponents.ts
- size: design
- cause: the page key ignores the explicit namespace that disambiguates the stories
- confidence: sure

## A native story can require typed config without declaring any controls
- where: packages/forge/src/story/types.ts:89 (StorySpec)
- scenario: An author extracting a typed render callback calls story<{ label: string }>({ render: ({ config }) => config.label.toUpperCase() }). Omitting config typechecks, but loadNativeModule installs the empty schema. Opening the story then throws when the callback reads label. The story declaration should require a schema when the declared config needs fields.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/define.ts
- size: design
- cause: config is independently optional even when C requires fields
- confidence: sure

## A native story can require typed state without supplying a seed
- where: packages/forge/src/story/types.ts:91 (StorySpec)
- scenario: An author extracts a stateful Counter render callback typed as StoryContext<Record<string, never>, { n: number }> and passes it to story({ render }) without an initializer. The declaration accepts the callback, but the native loader has no seed and the document instrument starts with null. Reading state.n on the first render throws. The declaration should require an initializer for a state type that needs a value.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/define.ts
- size: design
- cause: initialState is optional independently of the render callback's state type
- confidence: sure

## Index specimens replace a declared undefined state with null
- where: packages/forge/src/story/types.ts:91 (StorySpec)
- scenario: A Counter-style story declares initialState: (): { n: number } | undefined => undefined and renders state === undefined ? 'No count yet' : String(state.n). A normal document trial delegates to the initializer and preserves undefined, as the native instrument test checks. IndexSpecimen instead coalesces the seed to null, so the same typed callback throws when the component's index is opened. The supplied initializer's return should reach the callback as declared.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/IndexPage.tsx
- size: line
- cause: nullish fallback conflates a missing initializer with its return value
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
