## Index specimens drop each story's globals
- where: packages/forge/src/frame/index/IndexPage.tsx:59 (IndexStory)
- scenario: A CSF story pins a global such as mode to dark while the workshop uses light. Its standalone session gives dark to the renderer and decorators, but the index specimen and all its variants receive light.
- evidence: read
- severity: medium
- size: line
- cause: cell context bypasses the story globals merge
- confidence: sure

## Modified clicks on links in an index iframe open another index iframe document
- where: packages/forge/src/frame/index/IndexPage.tsx:123 (OpenLink)
- scenario: Ctrl-click a story title on a framed index. The browser resolves the hash-only href against the frame document and opens that document in a tab. The standalone frame waits for its parent to hand it a port, so the link never opens the story in the workshop.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/startIndex.tsx, packages/forge/src/frame/index/envContext.ts
- size: design
- cause: link assumes its own document is the workshop
- confidence: sure

## Index page faults survive subsequent globals updates
- where: packages/forge/src/frame/index/startIndex.tsx:27 (PageBoundary)
- scenario: A custom index renderer throws for one globals selection. Switch to a selection for which the renderer succeeds. The frame renders the same boundary with its failure state intact, so the custom renderer never retries.
- evidence: read
- severity: medium
- size: function
- cause: boundary has no input-based reset
- confidence: sure

## Updating a custom index specimen's config prop leaves its preview unchanged
- where: packages/forge/src/frame/index/IndexPage.tsx:39 (IndexStory)
- scenario: A custom index page passes a selected size as `<Story story={story} config={{ size }} />` and provides a selector to change it. React keeps the cell mounted, so its state initializer never reads the new size and the preview keeps rendering the old selection.
- evidence: read
- severity: medium
- size: design
- cause: prop is consumed only by the initial state initializer
- confidence: sure

## A specimen's initializer can take down the entire index
- where: packages/forge/src/frame/index/IndexPage.tsx:40 (IndexStory)
- scenario: A story with `initialState(config)` works at its default but throws for an alternative rendered in a variant cell. The initializer executes above the cell's StoryHost boundary, so the whole index fails instead of showing an error in just that variant.
- evidence: read
- severity: medium
- size: function
- cause: state initialization is outside the per-story error boundary
- confidence: sure

## Config overrides cannot explicitly clear a default value
- where: packages/forge/src/frame/index/variants.ts:59 (mergeConfig)
- scenario: A custom index uses `config={{ size: undefined }}` to demonstrate a clearable number in its unset state. Even though the override has its own size key, the merge restores the schema default. The ordinary trial supports an own undefined value for a cleared control, as checked by isClearedKnob in route/url.ts.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/IndexPage.tsx
- size: function
- cause: explicit undefined is treated as an absent override
- confidence: sure

## A quoted string literal can show an unrelated type definition
- where: packages/forge/src/frame/index/TypeText.tsx:45 (TypeText)
- scenario: An API table has a prop typed as `"Options" | Options` and supplies the definition of Options. Both occurrences become definition triggers, although the quoted occurrence is a string value and has no definition.
- evidence: read
- severity: low
- size: function
- cause: regex splitting ignores token context
- confidence: sure

## Centered index stages can hide the beginning of wide specimens
- where: packages/forge/src/frame/index/index.css:111 (.fg-index-cell__stage)
- scenario: On a narrow workshop, a centered specimen with a fixed minimum width exceeds the stage. Flex centering puts part of the specimen before the scroll origin, where the horizontal scrollbar cannot reach it. The specimen should remain reachable from end to end.
- evidence: read
- severity: medium
- size: line
- cause: unsafe flex centering in an overflow scroller
- confidence: sure

## An ignored frame input can suppress the only report of an index failure
- where: packages/forge/src/frame/index/startIndex.tsx:83 (startIndex)
- scenario: The shell sends a globals change whose application throws, followed by a config or state update before it receives the fault. frameLink drops the old sequence's fault because it expects the newest input to retry. The index merely increments seq on config and state, so that input neither retries nor reports the failure.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/frameLink.ts
- size: function
- cause: input sequencing counts messages that do not retry the render
- confidence: sure

## Inputs can render a session whose initialization failed
- where: packages/forge/src/frame/storySession.tsx:110 (createStorySession)
- scenario: A story's initialState factory throws when init arrives with null state. The next config input enters the initialized path and renders with null state without rerunning initialState, even if the new config would let initialization succeed. The story can receive state it expects its initializer to have built.
- evidence: read
- severity: medium
- size: function
- cause: initialization is marked complete before fallible setup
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
<!-- done: 10 findings, files read: 15 -->
