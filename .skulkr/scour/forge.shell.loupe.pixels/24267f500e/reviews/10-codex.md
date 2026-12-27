## The Token readout drops the terminal color and disables the final token link
- where: packages/forge/src/shell/loupe/readouts.tsx:255 (tokenAt), :273 (TokenReadout)
- scenario: Inspect an element with `color: var(--wzl-ink)` and `--wzl-ink: #123456`. The readout computes the terminal color but renders only the property and token, and its last-step check makes the only token plain text. The readout should show the resolved color and let the user open the CSS vars panel at the token. The excess `end` field also conflicts with the declared `TokenReading` return type.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: terminal value stored outside the rendered steps
- confidence: sure

## The Token chain credits fallback tokens even when the primary variable resolves
- where: packages/forge/src/shell/loupe/tokenChain.ts:167 (chainOf)
- scenario: Inspect text styled with `color: var(--wzl-ink, var(--wzl-backup))` when both tokens are defined. The browser takes the ink token, but the chain also follows and displays the backup token as a source of the painted color. Only the branch used by the browser should contribute.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: variable scanning does not distinguish active branches
- confidence: sure

## An explicit inherit declaration cuts off the token it inherits from
- where: packages/forge/src/shell/loupe/tokenChain.ts:96 (declarationOf)
- scenario: A parent sets `color: var(--wzl-ink)` and its child sets `color: inherit`. Aiming at the child ends the provenance chain at the child's declaration even though the parent determines the color. The chain should lead to the parent's token. The same problem occurs with `unset` on inherited color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS-wide inheritance keywords treated as terminal values
- confidence: sure

## Token provenance becomes stale when a sibling changes which rule wins
- where: packages/forge/src/shell/loupe/tokenChain.ts:150 (tokenChain)
- scenario: A label uses `color: var(--wzl-idle)`, with `.toggle.on + .label { color: var(--wzl-active) }`. The two tokens currently resolve to the same color. Read the label, then toggle the preceding sibling's class. Even on another read, the cache returns the idle token although the active declaration now wins.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache key omits selector state outside the inspected ancestry
- confidence: sure

## Scoped declarations inside a shadow root are never credited
- where: packages/forge/src/shell/loupe/styleRules.ts:179 (rootsOf)
- scenario: A component's shadow stylesheet uses `@scope (.panel) { .label { color: var(--wzl-ink) } }` and the inspected label is in that panel. Matching starts from the document element and its containment check excludes every shadow descendant, so the readout cannot attribute the color to the scoped rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outermost scope search starts in the document tree
- confidence: sure

## Nesting rewrites ampersands inside attribute values
- where: packages/forge/src/shell/loupe/styleRules.ts:130 (nest), :122 (absolute)
- scenario: A story uses `.panel { &[data-label="R&D"] { color: var(--wzl-ink) } }`. The actual declaration matches the panel, but selector reconstruction changes the quoted `R&D` value along with the nesting selector, so the token lookup misses it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text replacement ignores CSS token boundaries
- confidence: sure

## A nonmatching container query can supply the reported token
- where: packages/forge/src/shell/loupe/styleRules.ts:55 (applies)
- scenario: A label uses `--wzl-narrow` by default and a later rule with the same selector uses `--wzl-wide` inside `@container (min-width: 600px)`. In a 400px container the label paints with the narrow token, but Token credits the wide token because the later rule is always collected as applicable.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: container conditions are ignored by rule matching
- confidence: sure

## A layered selector can outrank the unlayered declaration that actually paints
- where: packages/forge/src/shell/loupe/tokenChain.ts:74 (winning)
- scenario: A normal rule in `@layer defaults` sets `.panel .label { color: var(--wzl-muted) }` and an unlayered rule sets `.label { color: var(--wzl-ink) }`. The browser paints with ink because unlayered normal declarations outrank layered ones. Token credits muted because it compares specificity before accounting for the layer.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/styleRules.ts
- size: design
- cause: cascade comparator omits layer precedence
- confidence: sure

## An in-place host resize updates Pixels without invalidating its Contrast readout
- where: packages/forge/src/shell/loupe/pixelsSource.ts:50 (createPixelsSource)
- scenario: Keep a Pixels lens with Contrast aimed at a responsive story while the story host changes size inside an unchanged lab body, such as a CSS transition on its width. The lens's own size observer captures its newly wrapped content. The source paints the new shot but does not notify capture readers, so Contrast can remain on the old shot at the same reticle and lens dimensions.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsLens.ts
- size: function
- cause: per-host resize measurement bypasses reader invalidation
- confidence: likely

## Retiring a Pixels source leaves its capture-only bitmaps and revision listener alive
- where: packages/forge/src/shell/loupe/usePixelsSource.ts:31 (usePixelsSource), packages/forge/src/shell/loupe/pixelsSource.ts:40 (createPixelsSource)
- scenario: Take a Difference capture, then unmount the workshop or change the provider's capture base while its revision publisher stays alive. Difference takes captures without attaching a Pixels lens. The hook unsubscribes from trial changes but the old source still holds the loose bitmaps and its revision listener until a story edit. Repeatedly replacing the source without editing retains a separate cache and listener each time.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/captureShots.ts
- size: design
- cause: no source disposal for capture-only state
- confidence: sure

## Files read

packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/styleRules.ts
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/useCopyScroll.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 10 findings, files read: 7 -->
