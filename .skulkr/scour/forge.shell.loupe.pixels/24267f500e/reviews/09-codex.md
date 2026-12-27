## Scoped rules inside shadow roots never enter the token cascade
- where: packages/forge/src/shell/loupe/styleRules.ts:178 (rootsOf)
- scenario: A story web component uses `@scope (.panel) { button { color: var(--wzl-ink) } }` in its shadow stylesheet → the button renders with the scoped color, but the document element does not contain the shadow-internal scoping root, so the Token readout loses its declaration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer scope anchored to document light DOM
- confidence: sure

## Nested selectors mistake literal ampersands for nesting selectors
- where: packages/forge/src/shell/loupe/styleRules.ts:130 (nest)
- scenario: A story declares `.panel { [aria-label="Save & close"] { color: var(--wzl-ink) } }` → the browser styles the matching descendant, while the Token readout substitutes the parent selector inside the attribute string and misses the rule.
- evidence: read
- severity: low
- fix:
- size: function
- cause: textual ampersand replacement
- confidence: sure

## Inactive container queries can win the reported token cascade
- where: packages/forge/src/shell/loupe/styleRules.ts:55 (applies)
- scenario: A narrow story card declares `.label { color: var(--wzl-narrow) }` followed by the same selector using `--wzl-wide` inside `@container (min-width: 400px)` → the narrow card paints with the first token, while the Token readout links to the second.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: container conditions treated as unconditional
- confidence: sure

## Cascade layer priority is lost when the readout picks a token
- where: packages/forge/src/shell/loupe/tokenChain.ts:74 (winning)
- scenario: A story declares `.label { color: var(--wzl-fg) }` outside layers, then repeats the selector with `--wzl-reset` inside `@layer reset` → the browser paints with the unlayered token; the readout credits the later layered declaration. The same loss of priority affects important rules, whose layer order reverses.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/styleRules.ts
- size: design
- cause: winners compared without layer order
- confidence: sure

## A live fallback token is credited even when the primary token supplies the color
- where: packages/forge/src/shell/loupe/tokenChain.ts:167 (chainOf)
- scenario: A story uses `color: var(--wzl-fg, var(--wzl-fallback))` and both tokens are set → CSS uses `--wzl-fg`, but the readout lists both as if the color passed through both and makes the unused fallback clickable.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: variable references followed without fallback evaluation
- confidence: sure

## An explicit inherit ends the chain before reaching the inherited token
- where: packages/forge/src/shell/loupe/tokenChain.ts:95 (declarationOf)
- scenario: A story's button has `color: inherit` to take the surrounding card's `color: var(--wzl-ink)` → the readout returns the resolved color without the `--wzl-ink` link because it stops at the button's declaration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit inheritance treated as a terminal declaration
- confidence: sure

## The token chain stays stale after a sibling changes which declaration wins
- where: packages/forge/src/shell/loupe/tokenChain.ts:150 (tokenChain)
- scenario: A story inserts a status icon immediately before an existing label, activating `.icon + .label { color: var(--wzl-with-icon) }`. If that token and the label's original token currently resolve to the same color, the unchanged label and ancestor attributes and identical rule objects cause the readout to keep linking to the original token.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cache key omits selector context outside ancestry
- confidence: sure

## Capture-only requests hit-test the global document instead of their requested document
- where: packages/forge/src/shell/loupe/pixelsSource.ts:92 (capture)
- scenario: The labkit Difference view passes its canvas's ownerDocument on the capture request. When mounted into a same-origin iframe or popout, its reticle is in that document's client coordinates → Forge samples the top-level document at that coordinate and returns no story or captures a different one. Attached Pixels cells already hit-test their slot's ownerDocument.
- evidence: read
- severity: low
- fix:
- size: line
- cause: request document ignored
- confidence: sure

## A host-only resize updates the Pixels image without refreshing its Contrast reading
- where: packages/forge/src/shell/loupe/pixelsSource.ts:48 (kept)
- scenario: An aimed-at story changes its host size without changing the lab body's box or publishing new trial inputs, for example when async content expands a fit-content story. The attached lens's host ResizeObserver remeasures and takes a new shot, but the kept-shot callback only updates attached lenses. A stationary Contrast readout still displays its prior ratio even if the resized layout put a different patch under the aim.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts, packages/forge/src/shell/loupe/readouts.tsx
- size: design
- cause: host-driven capture invalidation confined to attached cells
- confidence: sure

## Scroll observer cleanup can discard the replacement observer
- where: packages/forge/src/shell/loupe/useCopyScroll.ts:30 (useCopyScroll)
- scenario: A retained Live copy receives a replacement main host for the same trial id. Its AfterCommit layout effect runs the new sync before the prior passive-effect cleanup. That cleanup stops the observer stored in the shared ref and clears it. If the copy was short and clamped its copied scroll, a later content-only growth can leave it at the clamped offset until a new main scroll or copy commit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: passive cleanup clears the current layout effect's observer
- confidence: likely

## CurrentColor hides the token that supplies a background color
- where: packages/forge/src/shell/loupe/tokenChain.ts:167 (chainOf)
- scenario: A story swatch uses `background-color: currentColor; color: var(--wzl-accent)`. Aiming at its background returns the correct computed color with no accent link, because the chain only follows var() references and never follows the background's dependency on color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: currentColor dependency unmodeled
- confidence: sure

## Files read
packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/styleRules.ts
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/useCopyScroll.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 11 findings, files read: 7 -->
