## Scoped rules inside shadow roots never receive a match
- where: packages/forge/src/shell/loupe/styleRules.ts:178 (rootsOf)
- scenario: An open shadow root styles a paragraph with a plain token rule and an overriding `@scope (.card)` token rule. The browser uses the scoped token, but the lookup rejects every candidate scope root because the document element does not contain elements inside the shadow tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document containment used for shadow scope roots
- confidence: sure

## An ampersand in an attribute selector breaks nested rule matching
- where: packages/forge/src/shell/loupe/styleRules.ts:130 (nest)
- scenario: A story uses `.card { [data-label="R&D"] { color: var(--wzl-ink) } }`. The browser applies the nested declaration to the matching descendant, but the lookup treats the quoted ampersand as a nesting selector and replaces it with the parent selector inside the attribute value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: textual substitution of CSS nesting tokens
- confidence: sure

## The Token readout credits unused fallback tokens
- where: packages/forge/src/shell/loupe/tokenChain.ts:167 (chainOf)
- scenario: A paragraph uses `color: var(--wzl-ink, var(--wzl-backup))` with both tokens defined. The browser uses only ink, but the chain follows both references, and the readout gives backup a clickable step as if it contributed to the color.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: all textual references treated as active substitutions
- confidence: sure

## Explicit inheritance terminates the token chain
- where: packages/forge/src/shell/loupe/tokenChain.ts:96 (declarationOf)
- scenario: A button uses the common reset `color: inherit` inside a story wrapper with `color: var(--wzl-ink)`. The button shows ink, but the lookup stops at the button's keyword, so the readout omits the ink token. The same happens with `unset` on color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS-wide inheritance keywords treated as terminal declarations
- confidence: sure

## A sibling state change can leave the Token readout pointing at the previous token
- where: packages/forge/src/shell/loupe/tokenChain.ts:150 (tokenChain)
- scenario: A paragraph normally uses ink, and `.toggle:checked + p` switches it to muted ink. The two tokens have the same color in the current theme. Toggling the checkbox and reading the same paragraph again reuses the old chain because the paragraph's value, ancestor attributes, and stylesheet rule identities all stay the same.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cache key omits selector match state
- confidence: sure

## Pixel contrast can stay stale when an attached lens recaptures after a host resize
- where: packages/forge/src/shell/loupe/pixelsSource.ts:50 (createPixelsSource)
- scenario: A pinned Pixels lens sits over a trial that resizes internally without a window resize, trial input publication, or change to the lens request. The host ResizeObserver in pixelsLens.ts schedules and paints a new shot, potentially of a different responsive layout. Its successful capture keeps the client status at true, and the kept hook only measures the lenses, so the Contrast readout retains the ratio from the previous shot.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts, packages/forge/src/shell/loupe/readouts.tsx
- size: design
- cause: geometry-driven capture changes bypass readout invalidation
- confidence: sure

## Discarded Pixels sources can remain subscribed and retain their captures
- where: packages/forge/src/shell/loupe/usePixelsSource.ts:31 (usePixelsSource)
- scenario: A LoupeProvider with a long-lived revision object changes its capture base after a Difference lens has captured both sides. The old source is replaced and the trial subscription is cleaned up. Neither capture-only side has an attached lens to drop it, so the old source's revision listener keeps its cache and bitmaps alive until another story edit. Replacing the base repeatedly without edits retains an independent cache each time.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsSource.ts, packages/forge/src/shell/loupe/captureShots.ts
- size: design
- cause: missing source teardown for capture-only state
- confidence: sure

## Copy scroll offsets can be animated instead of synchronized
- where: packages/forge/src/shell/loupe/useCopyScroll.ts:9 (stand)
- scenario: A story stylesheet enables `scroll-behavior: smooth` on `.fg-story__scroll`, for example to animate anchor jumps. As the main scroller moves, writing its offsets to the copy uses the copy's computed smooth behavior. The copy trails the main scroll, and when both offsets differ the second axis write can interrupt the first before it has moved.
- evidence: read
- severity: low
- fix:
- size: line
- cause: separate scroll assignments use automatic scroll behavior
- confidence: sure

## Inactive container queries can supply the Token readout's winning declaration
- where: packages/forge/src/shell/loupe/styleRules.ts:55 (applies)
- scenario: A story uses a base text token and switches to a compact token under `@container (width < 400px)`. Forge story hosts are size containers. At 600px the browser displays the base color, but the lookup includes the inactive rule and reports the compact token if that rule comes later at equal specificity.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: container conditions are treated as active
- confidence: sure

## Token lookup can pick a layered declaration over an unlayered override
- where: packages/forge/src/shell/loupe/tokenChain.ts:71 (winning)
- scenario: A story's unlayered `.label` sets its color to an override token. A component stylesheet inside `@layer components` uses `.panel .label` to set the same property to a default token. The browser shows the override because normal unlayered declarations outrank layered ones, while the Token readout names the default because its selector has higher specificity.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/styleRules.ts
- size: design
- cause: cascade layer ordering omitted
- confidence: sure

## Token lookup misses declarations on slotted elements from their shadow stylesheet
- where: packages/forge/src/shell/loupe/tokenChain.ts:158 (chainOf)
- scenario: A custom element styles its slotted label with `::slotted(.label) { color: var(--wzl-label) }`. The browser paints the slotted text using that token. The readout only checks the label's light-DOM stylesheet scope for declarations on the label, so it misses the shadow rule even though the style walk discovers the slot's scope.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/styleRules.ts
- size: design
- cause: declaration lookup confined to the element's own tree
- confidence: sure

## Backgrounds using currentColor lose the underlying token
- where: packages/forge/src/shell/loupe/tokenChain.ts:167 (chainOf)
- scenario: A swatch has `color: var(--wzl-accent); background-color: currentColor`. Aiming at its solid fill reports a background color and a computed literal, with no link to the accent token, because the walk only follows explicit var references.
- evidence: read
- severity: low
- fix:
- size: function
- cause: implicit dependency on the color property is omitted
- confidence: sure

## The Token readout on a Pixels lens misses local changes in the DOM it reads
- where: packages/forge/src/shell/loupe/readouts.tsx:264 (TokenReadout)
- scenario: Pin an uncompared Pixels lens over a button whose `:focus-visible` style switches its text to a different token. Tab to the button while the pointer and lens stay in place. The Token readout reads the main DOM, but subscribes only to the Pixels source, which emits capture status, trial or geometry invalidations, and story revisions. A local focus change produces none of those, so the readout keeps the previously reported token until another update.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/liveSource.ts
- size: design
- cause: DOM readout subscribes to capture changes
- confidence: sure

## A pending story with an interactive descendant can be selected by the loupe
- where: packages/forge/src/shell/loupe/trialAt.ts:34 (trialAt)
- scenario: A mounting story is hidden by Forge's `data-pending` styles, but its content includes an overlay with explicit `pointer-events: auto`. The overlay opts back into hit testing, even while the host paints at zero opacity. The loupe accepts that hidden trial through the overlay's hit instead of skipping it until it is revealed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pending state inferred from inherited pointer events
- confidence: sure

## Files read

packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/styleRules.ts
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/useCopyScroll.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 14 findings, files read: 7 -->
