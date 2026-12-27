## Token readout skips scoped rules inside shadow roots
- where: packages/forge/src/shell/loupe/styleRules.ts:178 (rootsOf)
- scenario: Inspect text inside a shadow-root story with `@scope (.card) { p { color: var(--wzl-card-text) } }` in its shadow stylesheet. The CSS applies, but the top-level scope search requires the document element to contain the shadow-internal .card. No candidate passes, so Token omits the declaration that painted the text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document-root containment used for shadow-tree scopes
- confidence: sure

## Token readout rewrites ampersands inside nested attribute selectors
- where: packages/forge/src/shell/loupe/styleRules.ts:130 (nest)
- scenario: A story styles a descendant with `.toolbar { [title="Save & close"] { color: var(--wzl-action-text) } }`. The browser treats the ampersand as text and matches the button under .toolbar. The readout replaces that character inside the quoted attribute value with the parent selector and loses the actual declaration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: textual replacement of CSS nesting tokens
- confidence: sure

## Token readout links to tokens from unused var fallbacks
- where: packages/forge/src/shell/loupe/tokenChain.ts:167 (chainOf)
- scenario: A story declares `color: var(--wzl-brand, var(--wzl-default))` and supplies both tokens. The browser uses only --wzl-brand, but the readout follows both references and displays --wzl-default as part of the color's provenance.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: all syntactic references are followed without substitution semantics
- confidence: sure

## Explicit color inheritance breaks the token chain
- where: packages/forge/src/shell/loupe/tokenChain.ts:96 (declarationOf)
- scenario: A story sets `.card { color: var(--wzl-card-text) }` and `.card button { color: inherit }`. Inspect the button text. The browser uses the card token, but the walk stops at the button's inherit declaration and Token shows only color and the computed value, with no link to --wzl-card-text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS-wide inheritance keywords treated as terminal values
- confidence: sure

## Token cache keeps the old declaration when a selector changes match at the same color
- where: packages/forge/src/shell/loupe/tokenChain.ts:150 (tokenChain)
- scenario: A story uses one token for a button's normal text and another for `button:hover`, with both tokens currently set to the same color. Pin a Live reticle to its text, read Token, then hover the button. The winning declaration changes but computed color, ancestor attributes and rule identities all stay equal. Even when the live source notifies the readout of the hover, it shows the old token link.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cache identity omits selector matching state
- confidence: sure

## Token reports a declaration from a nonmatching container query
- where: packages/forge/src/shell/loupe/styleRules.ts:55 (applies)
- scenario: A responsive story sets `p { color: var(--wzl-wide-text) }` and later `@container (width < 400px) { p { color: var(--wzl-narrow-text) } }`. Inspect text in a 600px container. The browser uses --wzl-wide-text, but the readout collects the inactive declaration and credits --wzl-narrow-text.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: container conditions accepted without evaluating the target's container
- confidence: sure

## Token credits a layered rule over a winning unlayered rule
- where: packages/forge/src/shell/loupe/tokenChain.ts:69 (winning)
- scenario: A story sets an unlayered `p { color: var(--wzl-plain-text) }` and later sets `@layer theme { #story p { color: var(--wzl-theme-text) } }`. The browser uses --wzl-plain-text because normal unlayered declarations outrank layered ones. Token credits --wzl-theme-text because the layered selector has higher specificity.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/styleRules.ts
- size: design
- cause: layer precedence missing from cascade comparison
- confidence: sure

## Replacing the Pixels source strands capture-only bitmaps and revision listeners
- where: packages/forge/src/shell/loupe/usePixelsSource.ts:31 (usePixelsSource)
- scenario: With Difference open, let its capture-only requests finish, then change the capture base in LoupeProvider while reusing the same revision object. The old hook cleanup removes its trial subscription. Its source still holds the two loose ImageBitmaps and stays reachable through the revision subscription installed by follow. Repeating the base change accumulates old sources, listeners and bitmaps until a story edit finally clears them.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/pixelsSource.ts, packages/forge/src/shell/loupe/captureShots.ts
- size: design
- cause: no disposal of source-owned captures on replacement
- confidence: sure

## Capture-only Pixels requests hit-test the wrong document
- where: packages/forge/src/shell/loupe/pixelsSource.ts:92 (capture)
- scenario: A caller sends the documented LensSourceRequest.doc with coordinates in a same-origin frame document that contains a registered trial. Labkit's Difference and grid paths supply the canvas ownerDocument for this purpose. Pixels queries the global document instead, so the same point can capture another trial or return “nothing under the reticle” even though attaching to a slot in the frame works.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: documented request document discarded
- confidence: sure

## Pixels Contrast can keep the old size's reading after its lens recaptures
- where: packages/forge/src/shell/loupe/pixelsSource.ts:50 (createPixelsSource)
- scenario: A story host changes width without changing trial inputs, window size or the lab body's box. For example, a CSS-driven panel inside that body narrows the host, making the story swap its text colors at a container breakpoint. The attached Pixels lens's size watcher measures the host and paints a new capture. The kept callback repaints the lens without notifying source subscribers, so Contrast still shows the old result at the stationary reticle until another event invalidates it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: attached host remeasurement bypasses capture-reader invalidation
- confidence: sure

## Token drops the color tokens behind currentColor backgrounds
- where: packages/forge/src/shell/loupe/tokenChain.ts:167 (chainOf)
- scenario: Aim at a solid swatch using background: currentColor, as in the Badge story stylesheet, when its text color comes from a theme token. Token reads the background and computes the correct final RGB, but its walk ends at currentColor and drops the color declaration and its token link.
- evidence: read
- severity: low
- fix:
- size: function
- cause: currentColor dependency omitted from the chain walk
- confidence: sure

## Copy scroll stops short when nested overflow grows without resizing a watched box
- where: packages/forge/src/shell/loupe/useCopyScroll.ts:26 (useCopyScroll)
- scenario: The main trial is already scrolled down when its Live copy mounts. The copy initially clamps the scroll offset because an image nested inside a fixed-height visible-overflow wrapper has yet to load. Decoding the image extends the copy's scroll range without resizing the scroller or its fixed-height direct child or changing DOM attributes. The copy stays at the clamped offset until another scroll or commit instead of catching up with the main story.
- evidence: read
- severity: low
- fix: packages/forge/src/watchContent.ts
- size: function
- cause: scroll-range changes outside the observed boxes go unheard
- confidence: likely

## Pixels Contrast reports a WCAG failure when the sample never reaches the background
- where: packages/forge/src/shell/loupe/readouts.tsx:57 (ofPixels)
- scenario: At 2× capture density, aim inside a solid black stroke at least three device pixels from its edge, such as the stem of a bold heading on white. Every pixel in the 5×5 sample is black, so Contrast says “1.00:1 · AA fail · AAA fail” for text with a 21:1 foreground/background ratio. The documented readout should measure text against its background or withhold the verdict when the sample contains no background.
- evidence: read
- severity: medium
- fix: packages/forge/README.md
- size: design
- cause: local pixel variation presented as a text contrast verdict
- confidence: sure

## Files read

packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/styleRules.ts
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/useCopyScroll.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 13 findings, files read: 7 -->
