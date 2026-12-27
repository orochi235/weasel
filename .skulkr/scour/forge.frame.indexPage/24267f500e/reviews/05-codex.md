## A fullscreen specimen stops fitting when only the trial height shrinks
- where: packages/forge/src/frame/index/useFullscreenFit.ts:29 (useFullscreenFit)
- scenario: Open the fullscreen browser-test specimen with a fixed 1500px child in a trial taller than 1500px, then shrink the trial to 600px without changing its width. The stage shrinks and acquires an inner scrollbar. The child keeps the same dimensions and there is no mutation to schedule another fit, so the whole child no longer shows in the index.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/useFullscreenFit.ts
- size: function
- cause: observes descendants only
- confidence: sure

## Custom index helpers embed labs that the generated page leaves as links
- where: packages/forge/src/frame/index/IndexPage.tsx:53 (IndexStory)
- scenario: Use the README's custom index example with a component whose first story has the documented lab tag. The explicit Story embeds the full lab, and Variants can embed copies if that story has boolean controls. The README promises that a lab on an index page keeps its link and description without examples or variants. Only the generated page checks the lab ids.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/IndexPage.tsx
- size: function
- cause: lab handling lives above the shared specimen helpers
- confidence: sure

## A throwing globals cleanup leaves a stopped index mounted
- where: packages/forge/src/frame/index/startIndex.tsx:134 (startIndex)
- scenario: A frame setup registers a target.onDispose callback that throws while reverting its global styles. Stopping the index runs that callback and exits before root.unmount and wrapper.remove, leaving its cells and their effects alive. The regular story frame attempts all releases even when one throws.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/startIndex.tsx
- size: function
- cause: sequential teardown aborts on first error
- confidence: sure

## Index specimens discard a story's configured viewport
- where: packages/forge/src/frame/index/IndexPage.tsx:88 (StoryCell)
- scenario: Open the index for the Prefs Rail story in packages/ui/src/components/Prefs/Prefs.stories.tsx. It declares a 960 × 640 viewport so its rail and pane can lay out at that width. Opening it alone gives the trial a stage of that size through documentInstrument. In the index, the stage uses the available column width and generic layout height, so the same specimen can wrap or clip in a narrower trial. The documented viewport is supposed to size the story's box.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/IndexPage.tsx, packages/forge/src/frame/index/index.css
- size: function
- cause: the specimen drops the loaded story's viewport
- confidence: sure

## Variants hides the required isolation link for stories without variant rows
- where: packages/forge/src/frame/index/IndexPage.tsx:117 (IndexVariants)
- scenario: A documented custom index composes Variants for an isolated story with no boolean or enum controls. The empty-row return runs first and nothing appears. IndexContext.Story's contract explicitly says the isolation reason and link appear in Variants too.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/index/IndexPage.tsx
- size: line
- cause: empty-row check precedes the isolated-story fallback
- confidence: sure

## API type tooltips attach to identifiers that do not refer to the displayed definition
- where: packages/forge/src/frame/index/TypeText.tsx:44 (TypeText)
- scenario: Generate the API for props with a project type `Options` used in one prop and a callback `(Options: string) => void` in another. The collector in vite/typeDefs.ts correctly ignores the parameter name but emits the real Options definition for the first prop. TypeText then makes the callback parameter a focusable definition trigger for that unrelated type because it looks up every matching word in the shared table. The trigger belongs only on type references.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/index/TypeText.tsx, packages/forge/src/vite/typeDefs.ts
- size: design
- cause: display token matching ignores the collector's syntax and scope
- confidence: sure

## CSS overrides reject valid punctuation inside quoted values
- where: packages/forge/src/frame/safeOverride.ts:8 (isSafeOverride)
- scenario: Enter `url("data:image/png;base64,…")` with a real image payload as a CSS custom property override for use in a background image. Its semicolon is inside a quoted CSS string, but the precheck rejects it before the quote handling runs. Forge marks the override out of force and the frame omits the image. A quoted semicolon in a literal string has the same result.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/safeOverride.ts
- size: function
- cause: punctuation check ignores string boundaries
- confidence: sure

## A standalone API section remains a nested scroller on narrow custom index pages
- where: packages/forge/src/frame/index/api.css:37 (fg-index container query)
- scenario: Use the README's custom index composition API to render Api directly above Story, and narrow the page below 560px. The only query that removes sticky positioning and the viewport height cap requires an enclosing fg-index container created by DefaultIndex. The standalone API behind the same documented component retains the nested scroll pane and side border even though it is already above the specimens.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/index/api.css
- size: function
- cause: compact API styles require the generated page's container
- confidence: sure

## Index variants ignore visibility conditions that read a workshop global
- where: packages/forge/src/frame/index/variants.ts:37 (variantRows)
- scenario: Use the CSF global condition tested in argsToSchema.test.ts on a boolean or select control, with `if: { global: 'theme', eq: 'dark' }`, and switch the workshop theme to dark. The standalone trial seeds its answer source with the effective globals and shows the control, while the index predicates read an empty global source and omit its variants. The memoized variant rows and deduplication also have no globals dependency, so the toolbar change cannot refresh them.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/variants.ts, packages/forge/src/frame/index/IndexPage.tsx
- size: design
- cause: variant visibility has no source for the current globals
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

<!-- done: 9 findings, files read: 16 -->
