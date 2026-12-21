## A pending Contrast capture repopulates the cache after its lens closes

- where: packages/forge/src/shell/loupe/pixelsSource.ts:106 (capture)
- scenario: Close the last Pixels lens while its Contrast POST is pending. Detach drops the side and unsubscribes from revision changes. When the POST resolves, capture puts the bitmap back even though the readout has unmounted and discards its result. The bitmap survives subsequent story edits until eviction or source collection.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/readouts.tsx, packages/labkit/src/loupe/sources/lensSource.ts
- size: design
- cause: capture completion has no caller lifetime
- confidence: sure

## Token readout reports a variable's input as the resulting color

- where: packages/forge/src/shell/loupe/readouts.tsx:187 (tokenAt)
- scenario: Set a story's text to `color: color-mix(in srgb, var(--wzl-ink), white)` with black ink. The chain ends in the ink's black declaration because there is only one variable reference. The displayed color is gray, so the readout should end with the computed mix.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: variable count substitutes for checking whether resolution transforms the color
- confidence: sure

## Token readout follows unused fallback variables

- where: packages/forge/src/shell/loupe/tokenChain.ts:305 (chainOf)
- scenario: A story uses `color: var(--wzl-ink, var(--wzl-fallback))` and both tokens are defined. The readout shows both token names as links in the chain even though the browser uses only ink.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/readouts.tsx
- size: design
- cause: follows all syntactic references irrespective of fallback selection
- confidence: sure

## Token provenance stays cached when an equal-color media rule takes over

- where: packages/forge/src/shell/loupe/tokenChain.ts:294 (tokenChain)
- scenario: Read a story whose default rule uses one token and whose wide-viewport media rule uses a second token with the same color. Resize across the breakpoint and read the same element again. The computed value, attributes and sheet shape are identical, so the old token link remains even though the browser now uses the second token.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: cache key omits rule applicability
- confidence: sure

## A higher-specificity rule in a lower-priority layer is reported as the color source

- where: packages/forge/src/shell/loupe/tokenChain.ts:197 (winning)
- scenario: An author stylesheet uses `@layer base { #label { color: var(--wzl-base) } }` and an unlayered `.label { color: var(--wzl-current) }` on the same text. The normal unlayered declaration wins in the browser. The Token readout follows the layered token because the ID has higher specificity.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: cascade layer precedence is absent
- confidence: sure

## Token readout considers inactive container-query declarations

- where: packages/forge/src/shell/loupe/tokenChain.ts:95 (applies)
- scenario: A story styles a label with one token and overrides it with a second token inside a minimum-width container query. Inspect the label in a narrow pane. The later query declaration wins the provenance walk while the rendered text uses the default token.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: container-query conditions are treated as true
- confidence: sure

## Explicit inheritance stops token tracing at the inheritance keyword

- where: packages/forge/src/shell/loupe/tokenChain.ts:215 (declarationOf)
- scenario: Set a story wrapper's color to `var(--wzl-ink)` and set its child button's color to `inherit`. Over the button text, the readout ends at `inherit` and omits the ink token controlling the rendered text.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: declaration lookup stops at CSS-wide inheritance keywords
- confidence: sure

## An older capture can replace the newer bitmap for the same side

- where: packages/forge/src/shell/loupe/pixelsSource.ts:106 (capture)
- scenario: With Contrast enabled, pause over story A until a request starts, then move to story B and pause until B's shot arrives. If A's slower request finishes last, the readout discards A's result but capture still replaces the side's cached B shot and closes its bitmap. The next read at B makes another capture despite B having already completed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache writes follow completion order within a revision
- confidence: sure

## Live Contrast skips translucent backgrounds that change the visible text contrast

- where: packages/forge/src/shell/loupe/readouts.tsx:86 (contrastAt)
- scenario: Read black text on a 90%-opaque black panel over an opaque white story surface. The readout skips the panel and reports 21:1 against white, passing AA and AAA. The effective background is dark gray and the text fails both.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: function
- cause: contrast uses the first opaque color without compositing intervening backgrounds
- confidence: sure

## Token provenance stays stale when a sibling gains a selector-matching class

- where: packages/forge/src/shell/loupe/tokenChain.ts:294 (tokenChain)
- scenario: A story has `.label { color: var(--wzl-a) }` and `.active + .label { color: var(--wzl-b) }`, with both tokens currently equal. Toggle the preceding sibling's active class and re-read the label. The class change switches its declaration but the cached readout still links to the previous token.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selector cache tracks only the target and its ancestors
- confidence: sure

## Files read

packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 10 findings, files read: 5 -->
