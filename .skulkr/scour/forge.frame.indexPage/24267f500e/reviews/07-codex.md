## Custom index pages can embed labs
- where: packages/forge/src/frame/index/IndexPage.tsx:53 (IndexStory)
- scenario: An author composes a custom index with the documented `Story` and `Variants` parts for a lab such as EffectChart. Neither part checks the bundle's lab IDs, so the page mounts the whole screen and, if it has eligible controls, copies of it. The README promises index pages link to lab stories without embedding them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lab exclusion lives only in the generated page
- confidence: sure

## Isolated stories lose their link when they have no variant rows
- where: packages/forge/src/frame/index/IndexPage.tsx:114 (IndexVariants)
- scenario: A custom index uses `<Variants story={story} />` for an isolated story with no boolean or enum controls. The empty-row return happens before the isolation check, so the page shows nothing. The public `IndexContext` contract says the isolated story shows its reason and a link in both `Story` and `Variants`.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty-row check precedes isolation check
- confidence: sure

## Unmounting a wide specimen can move the sections below it
- where: packages/forge/src/frame/index/IndexPage.tsx:83 (StoryCell)
- scenario: In a generated index whose story column can fit a 20rem text block and a 20rem specimen side by side, a centered specimen with a wider intrinsic width can wrap below the text. Scrolling it out of range removes that intrinsic width. The placeholder keeps only the height, so it can move onto the text's row and shrink the section by the text height and row gap. Scrolling back can move it below the text again.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/index.css
- size: function
- cause: placeholder holds height but loses intrinsic width
- confidence: sure

## Type tooltips fail to recognize Unicode identifiers
- where: packages/forge/src/frame/index/TypeText.tsx:13 (PARTS)
- scenario: A component declares a prop typed as `État` and the generated API supplies its definition under `État`. The regex recognizes only the ASCII suffix `tat`, so the prop cannot show its definition. If `tat` is also in the API's type table, the tooltip can show that unrelated definition.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ASCII-only identifier tokenization
- confidence: sure

## Specimen reset writes a field named empty string
- where: packages/forge/src/frame/index/variants.ts:72 (withValueAt)
- scenario: A story's reset button calls `setConfig('', { label: 'Save' })`, using the whole-config path supported by `writeStoryConfig` and labkit. In an index specimen, splitting that path yields one empty segment, so the old config fields survive and the replacement is written to `config['']`. The standalone trial replaces the config.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: root path treated as a property segment
- confidence: sure

## A specimen that throws stays broken after its globals are corrected
- where: packages/forge/src/frame/index/IndexPage.tsx:109 (IndexSpecimen)
- scenario: A specimen throws while rendering in a global mode and renders successfully in another. Switching to the working mode while the specimen remains visible leaves the old error on its index page. Its boundary always gets reset key zero, whereas the standalone story retries on changed input. Scrolling the specimen far enough offscreen to unmount it can clear the error on return.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new specimen inputs never reset the render boundary
- confidence: sure

## A variant visibility error prevents the entire generated index from rendering
- where: packages/forge/src/frame/index/IndexPage.tsx:298 (firstOfEachControlSet)
- scenario: One story has a `showIf` predicate that throws at its defaults, such as a predicate that expects optional settings to have loaded. The page evaluates it when selecting variant rows, before any per-story boundary exists. A component with other healthy stories then loses the whole index instead of confining the error to the affected story.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/index/variants.ts
- size: function
- cause: story-controlled predicate runs outside the specimen error boundary
- confidence: sure

## Index stop leaves the page mounted if a globals cleanup throws
- where: packages/forge/src/frame/index/startIndex.tsx:130 (startIndex stop callback)
- scenario: A frame setup registers an `onDispose` cleanup for an external theme integration and that cleanup throws. The globals target rethrows after its cleanups, so the index's stop function skips root unmount and wrapper removal. The page and its mounted effects stay alive. The single-story frame attempts both remaining steps even when cleanup fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sequential teardown exits on the first exception
- confidence: sure

## A config update can clear a frame fault while its globals are still unapplied
- where: packages/forge/src/frame/storySession.tsx:147 (createStorySession setGlobals)
- scenario: A running frame receives new globals and its setup throws before applying them, as the index session test's throwing setup does. The session has already stored the new globals and still counts itself initialized. The next config or state input resets the boundary and renders with those globals without retrying setup, leaving the story context out of sync with the document theme. The shell clears the fault as it sends that input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed globals application leaves no pending work for the next input
- confidence: sure

## Quoted CSS override values are rejected when they contain a semicolon
- where: packages/forge/src/frame/safeOverride.ts:8 (isSafeOverride)
- scenario: A theme author pastes a background override such as `url("data:image/png;base64,…")`. The semicolon is inside a CSS string and the browser can accept the value as one declaration, but the first check rejects it before the quote scanner runs. The trial keeps the theme's old value and the save path treats the override as refused.
- evidence: read
- severity: low
- fix:
- size: function
- cause: delimiter check ignores string boundaries
- confidence: sure

## A frame's hash fallback cannot resolve non-ASCII story IDs
- where: packages/forge/src/frame/mountFrame.tsx:81 (mountFrame)
- scenario: A project uses a title such as `UI/Étiquette`, so the sanitizer keeps `é` in its story and index IDs. The browser percent-encodes the character in the frame hash. The encoded string misses the early import lookup, and when the parent uses the documented handoff without an ID, the same encoded string misses the actual story or index lookup and faults.
- evidence: read
- severity: low
- fix:
- size: function
- cause: percent-encoded fragment compared directly to decoded IDs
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

<!-- done: 11 findings, files read: 16 -->
