## Type tooltips miss names written with non-ASCII letters
- where: packages/forge/src/frame/index/TypeText.tsx:13 (TypeText)
- scenario: A component has a prop typed with a documented alias named Résumé or 設定. The API table can hold the definition under that name, but the tokenizer never passes the whole name to the lookup, so no definition tooltip appears. A matching ASCII prefix can even show an unrelated definition.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/index/TypeText.tsx
- size: line
- cause: ASCII-only identifier pattern
- confidence: sure

## Custom index pages embed stories tagged as whole-screen labs
- where: packages/forge/src/frame/index/IndexPage.tsx:53 (IndexStory)
- scenario: Use the README's custom index pattern to render a story tagged `lab` through the supplied `Story` helper. The generated page skips its specimen and links to the trial, while the helper runs the whole screen inline. The custom `Variants` helper can embed several copies of the same lab.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/IndexPage.tsx
- size: function
- cause: lab policy enforced only by the generated page
- confidence: sure

## Shrinking the trial can clip a fullscreen specimen until its content changes
- where: packages/forge/src/frame/index/useFullscreenFit.ts:29 (useFullscreenFit)
- scenario: A fullscreen story renders a fixed 700px-high block in an 800px-high trial. Resize the trial to 600px without changing its width. The stage shrinks to 600px and scrolls internally because the block still measures 700px and generates no resize notification. The fitter should grow the stage to show the whole block.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/index/useFullscreenFit.ts
- size: function
- cause: trial height changes do not schedule a fit
- confidence: sure

## A throwing globals cleanup leaves the index mounted
- where: packages/forge/src/frame/index/startIndex.tsx:134 (startIndex)
- scenario: A frame setup registers an undo via the documented `target.onDispose` API, and that undo throws. The stop function exits before unmounting the React root or removing the wrapper, leaving stories and their observers live. The normal story frame attempts both cleanup steps even if an undo throws.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/startIndex.tsx
- size: function
- cause: teardown stops at the first exception
- confidence: sure

## Scrolling a wide centered specimen out of view can move the stories below it
- where: packages/forge/src/frame/index/IndexPage.tsx:83 (StoryCell)
- scenario: In a 900px stories column, a centered specimen with 600px of intrinsic width wraps below its 20rem text column. Once scrolled away, the specimen unmounts and its fit-content cell shrinks to the 20rem minimum. The empty cell now fits next to the text. The held height preserves the cell's height but the section loses the separate text row, shifting every story below it.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/IndexPage.tsx, packages/forge/src/frame/index/index.css
- size: function
- cause: virtualization preserves height but drops intrinsic width
- confidence: sure

## Variants drops boolean controls inferred from f.value
- where: packages/forge/src/frame/index/variants.ts:44 (variantRows)
- scenario: Declare a control with `f.value(true)`, as in labkit's schema resolution tests. Labkit resolves it as a boolean and displays a toggle. The index checks the original node's unresolved kind and emits no true/false row.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/index/variants.ts
- size: function
- cause: variants inspect unresolved leaf kinds
- confidence: sure

## Variants omits the promised link for isolated stories without variant controls
- where: packages/forge/src/frame/index/IndexPage.tsx:117 (IndexVariants)
- scenario: A custom index renders `<Variants story={story} />` for an isolated story with no boolean or enum knobs. The helper returns nothing before checking isolation, although the IndexContext contract says the reason and link appear in both Story and Variants.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/index/IndexPage.tsx
- size: line
- cause: empty rows checked before isolation
- confidence: sure

## CSS variable overrides reject names written with non-ASCII letters
- where: packages/forge/src/frame/safeOverride.ts:8 (isSafeOverride)
- scenario: A story stylesheet declares `--couleur-préférée` and a consumer edits the variable in the workshop. The name is a valid CSS custom property but the override is dropped before it reaches CSSOM.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/safeOverride.ts
- size: line
- cause: ASCII-only custom property name pattern
- confidence: sure

## Files read

packages/forge/src/frame/index/IndexApi.tsx
packages/forge/src/frame/index/IndexPage.tsx
packages/forge/src/frame/index/LabBadge.tsx
packages/forge/src/frame/index/LibraryBadge.tsx
packages/forge/src/frame/index/TypeText.tsx
packages/forge/src/frame/index/api.css
packages/forge/src/frame/index/envContext.ts
packages/forge/src/frame/index/index.css
packages/forge/src/frame/index/indexEnv.ts
packages/forge/src/frame/index/startIndex.tsx
packages/forge/src/frame/index/useFullscreenFit.ts
packages/forge/src/frame/index/variants.ts
packages/forge/src/frame/mountFrame.tsx
packages/forge/src/frame/safeOverride.ts
packages/forge/src/frame/storySession.tsx
packages/forge/src/frame/themeTokens.ts

<!-- done: 8 findings, files read: 16 -->
