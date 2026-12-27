## Scoped rules inside a shadow root never contribute to the token chain
- where: packages/forge/src/shell/loupe/styleRules.ts:181 (rootsOf)
- scenario: A web component story styles an internal .label with `@scope (.card) { .label { color: var(--wzl-accent); } }`. The browser applies the rule, but the document element does not contain the shadow .card, so the Token readout misses the declaration and its token.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer scope containment is anchored to the document tree
- confidence: sure

## Nested selectors corrupt literal ampersands in attribute selectors
- where: packages/forge/src/shell/loupe/styleRules.ts:130 (nest)
- scenario: A story styles a link with `.card { & a[href="/?a=1&b=2"] { color: var(--wzl-link); } }`. The browser matches the link, but the readout replaces the URL's ampersand with a parent selector too, so it misses the declaration and token.
- evidence: read
- severity: low
- fix:
- size: function
- cause: textual replacement ignores CSS strings and escapes
- confidence: sure

## Token chains report fallback tokens even when the primary value succeeds
- where: packages/forge/src/shell/loupe/tokenChain.ts:167 (chainOf)
- scenario: Hover text styled with `color: var(--wzl-accent, var(--wzl-default))` when both tokens are defined and accent is valid. The readout presents default as a step in the color's provenance even though the browser never used it.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVarUse.ts
- size: design
- cause: reference enumeration ignores substitution branches
- confidence: sure

## An explicit inherit declaration cuts off the inherited token chain
- where: packages/forge/src/shell/loupe/tokenChain.ts:96 (declarationOf)
- scenario: A story button uses `color: inherit` to match a container whose color is `var(--wzl-accent)`. The browser inherits the accent color, but the Token readout stops at inherit and offers no link to the accent token.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS-wide inheritance keyword treated as a terminal value
- confidence: sure

## Token provenance stays stale after a sibling changes which selector wins
- where: packages/forge/src/shell/loupe/tokenChain.ts:150 (tokenChain)
- scenario: A story uses `.label { color: var(--wzl-normal); }` and `.selected + .label { color: var(--wzl-selected); }`, with the tokens currently set to the same color. Toggle the preceding sibling's selected class, then read the same label. The winning token changes, but its computed color, ancestry attributes and rule identities all match the cache key, so the readout still links to the old token.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cache omits selector dependencies outside ancestry
- confidence: sure

## Inactive container queries can supply the displayed token
- where: packages/forge/src/shell/loupe/styleRules.ts:55 (applies)
- scenario: A 300px-wide story container has a base label color using `--wzl-normal` and a later `@container (min-width: 500px)` rule for the same selector using `--wzl-wide`. The readout credits the wide token even though the browser applies the normal token.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: container conditions are treated as universally true
- confidence: sure

## Cascade layers can reverse the winning token shown by the readout
- where: packages/forge/src/shell/loupe/tokenChain.ts:74 (winning)
- scenario: An unlayered `.label` rule uses `--wzl-normal` and a later layered rule uses `--wzl-layer`. The readout credits `--wzl-layer` by source order although the unlayered normal declaration takes precedence in the browser.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/styleRules.ts
- size: design
- cause: cascade comparison omits layer precedence
- confidence: sure

## Shadow-host token declarations are missing from the chain
- where: packages/forge/src/shell/loupe/tokenChain.ts:158 (chainOf)
- scenario: A story's web component sets `--wzl-label: navy` in its shadow stylesheet's `:host` rule, then an internal label uses `color: var(--wzl-label)`. On reaching the host, the lookup only searches its document's stylesheets, so it misses the shadow rule and the readout omits the token.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/styleRules.ts
- size: design
- cause: one stylesheet scope per element omits host rules
- confidence: sure

## A Pixels lens can repaint after a trial resize while Contrast keeps its previous result
- where: packages/forge/src/shell/loupe/pixelsSource.ts:50 (kept)
- scenario: Keep a Pixels lens and its reticle fixed while resizing the trial host independently of the lab body, as exercised by the host-only resize case in pixelsSource.test.ts. The attached lens's size observer measures and a new responsive capture paints, but its completion only tells attached lenses. With unchanged request fields and no trial-input or revision signal, Contrast keeps the ratio from the prior layout.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts, packages/forge/src/shell/loupe/readouts.tsx
- size: function
- cause: attached-lens capture refresh does not invalidate capture readouts
- confidence: sure

## Pixels Contrast can pass AA on a graphic with no text
- where: packages/forge/src/shell/loupe/readouts.tsx:60 (ofPixels)
- scenario: Point at the edge of an opaque black square on a white story background, with no text at the aim. Pixels reports 21:1 and both WCAG passes because it compares the center RGB with the farthest nearby RGB. The README describes a WCAG text-against-background reading, which is unavailable here.
- evidence: read
- severity: medium
- fix: packages/forge/README.md
- size: design
- cause: nearby color contrast is presented as a text conformance verdict
- confidence: sure

## Capture-only requests ignore the reticle's document
- where: packages/forge/src/shell/loupe/pixelsSource.ts:92 (capture)
- scenario: Mount a Forge loupe in a same-origin iframe via a React portal and choose Difference. Labkit's LensDifference supplies the canvas's ownerDocument with the request. Forge hit-tests the outer document at the iframe-local reticle coordinates, so it finds no story or captures an unrelated outer trial. Attached Pixels lenses use the slot's ownerDocument and can find the iframe trial.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: global document overrides the request's document
- confidence: sure

## A hidden pending trial can win hit-testing through a pointer-enabled child
- where: packages/forge/src/shell/loupe/trialAt.ts:34 (trialAt)
- scenario: A story renders a button with `pointer-events: auto` while its TrialHost is still pending its first reveal. The pending host has opacity zero and pointer-events none, but that descendant explicitly participates in hit-testing. A lens over the button can select the invisible pending trial, although loupe remeasurement expects pending hosts to be skipped until reveal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hit testing relies on inherited pointer-events to exclude pending hosts
- confidence: sure

## Files read

packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/styleRules.ts
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/useCopyScroll.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 12 findings, files read: 7 -->
