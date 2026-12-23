## Failed capture requests leave an unbounded map of retired lens sides
- where: packages/forge/src/shell/loupe/pixelsSource.ts:52 (createPixelsSource)
- scenario: Repeatedly open and close Difference lenses on a server that refuses PNG captures or returns an error. Each capture-only side gets a newest request entry, but there is no attached side to detach and no successful shot for the loose-shot eviction loop to visit. A long-running workshop retains the entries for those closed lenses.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsSource.ts
- size: function
- cause: request bookkeeping outlives capture-only sides without cached shots
- confidence: sure

## Contrast can prevent a Pixels lens from painting its first capture
- where: packages/forge/src/shell/loupe/pixelsSource.ts:143 (createPixelsSource.capture)
- scenario: Enable Contrast on a Pixels lens and move it onto a different trial. The attached canvas and Contrast independently request the same side after resting. If Contrast starts its request second and its response arrives after the attached request, the attached response is discarded and measure sees no fresh shot. Contrast stores its later result without notifying the canvas, which must wait for another measure or another capture to paint.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsSource.ts, packages/forge/src/shell/loupe/pixelsLens.ts
- size: design
- cause: capture-only and attached consumers share request sequencing but lack a shared completion notification
- confidence: sure

## Polling a Live readout generates the mutations that poll it again
- where: packages/forge/src/shell/loupe/tokenChain.ts:34 (topmostIn)
- scenario: Turn on Token or Contrast over a Live story. Each snapshot adds and removes the probe attribute on the host. The Live source observes attributes on the main host or the subtree containing the compared host, so it schedules another notification. React checks the snapshot again on that notification and writes the attribute again, even when the pointer and story remain still and the snapshot string is unchanged.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts, packages/forge/src/shell/loupe/liveSource.ts
- size: function
- cause: probe mutations feed back into the Live readout subscription
- confidence: sure

## Token links include fallbacks the browser never used
- where: packages/forge/src/shell/loupe/tokenChain.ts:339 (chainOf)
- scenario: Set a story's text to `color: var(--wzl-fg, var(--wzl-fallback))` and define both tokens. The readout shows both token links as successive sources of the text color even though a valid foreground token prevents the fallback from being evaluated.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: lexical reference collection ignores var fallback selection
- confidence: sure

## Explicitly inherited text loses its token chain
- where: packages/forge/src/shell/loupe/tokenChain.ts:239 (declarationOf)
- scenario: A parent sets `color: var(--wzl-fg)` and a text child sets `color: inherit`. The browser uses the parent's token, but Token stops at the child's CSS-wide keyword and shows only the property and computed value. The same problem occurs when a child explicitly inherits a custom property.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: function
- cause: CSS-wide keywords are treated as terminal declarations
- confidence: sure

## Same-color hover rules leave the previous token link in place
- where: packages/forge/src/shell/loupe/tokenChain.ts:320 (tokenChain)
- scenario: A button switches from one foreground token to another on hover, and both currently resolve to the same color. The Live source notifies its readers on pointer entry, but the cache key remains the same, so the readout keeps linking to the resting token. Equal-valued tokens switched by a sibling selector or a media query can leave the same stale result.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: cache key omits selector and media state
- confidence: sure

## Token can report a declaration from an inactive container query
- where: packages/forge/src/shell/loupe/tokenChain.ts:119 (applies)
- scenario: A card sets `color: var(--wzl-fg)` and later sets `color: var(--wzl-accent-fg)` inside a minimum-width container query. Aim at the card in a narrow pane. The inactive rule participates in the readout's cascade and its token is presented beside the base rule's computed color.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: conditional collection assumes container queries match
- confidence: sure

## Layer priority can make Token link to the losing declaration
- where: packages/forge/src/shell/loupe/tokenChain.ts:221 (winning)
- scenario: A high-specificity rule in a theme layer sets a token for text that an unlayered story rule overrides with a lower-specificity selector. The browser prefers the unlayered declaration, but Token selects and links the theme token. Important declarations also require the reversed layer order.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: cascade comparison omits layer priority
- confidence: sure

## Disabled-looking text can get a passing Live contrast verdict
- where: packages/forge/src/shell/loupe/readouts.tsx:88 (contrastAt)
- scenario: A story renders black text in a label with `opacity: .3` over an opaque white card. Live Contrast uses computed black against white and reports 21:1 and AAA pass, although the label is painted gray and falls below AA for normal-sized text.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/readouts.tsx, packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: contrast models color alpha but ignores element and ancestor opacity
- confidence: sure

## Pixels Contrast keeps a verdict from before a story edit
- where: packages/forge/src/shell/loupe/readouts.tsx:175 (ContrastReadout)
- scenario: With a passing Pixels Contrast reading visible, edit the story so its contrast fails. The source invalidates the old image and the readout schedules a new capture, but the previous passing verdict remains visible during the wait. If the capture stalls, it remains visible indefinitely. Switching from Pixels to Live and back can also briefly expose the previous Pixels verdict.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/readouts.tsx
- size: function
- cause: displayed reading is untied to source invalidation or request identity
- confidence: sure

## Live Contrast gives a verdict for a background hidden by a gradient
- where: packages/forge/src/shell/loupe/tokenChain.ts:65 (backgroundOf)
- scenario: Aim at white text over a light portion of a gradient on a card whose fallback background-color is black. The gradient paints above the black, but Live Contrast reads black as the painted background and can report a passing verdict where the visible text fails.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts, packages/forge/src/shell/loupe/readouts.tsx
- size: function
- cause: opaque background-color is assumed to be visible through background images
- confidence: sure

## Difference-only captures survive story revision with no attached lenses
- where: packages/forge/src/shell/loupe/pixelsSource.ts:109 (createPixelsSource.attach)
- scenario: Capture a large story in Difference, then close the lens and edit the story with no regular Pixels lens attached. Difference never calls attach, so the revision cleanup never runs. The closed lens's stale bitmaps remain owned by the source until a later successful capture triggers eviction. Capture-only slots can retain several large screenshots this way.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsSource.ts, packages/forge/src/shell/loupe/usePixelsSource.ts
- size: design
- cause: bitmap invalidation is tied to attached lens lifetime
- confidence: sure

## Files read

packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 12 findings, files read: 5 -->
