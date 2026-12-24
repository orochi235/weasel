## Failed Difference captures leave an unbounded side index
- where: packages/forge/src/shell/loupe/pixelsSource.ts:127 (createPixelsSource.capture)
- scenario: Open Difference lenses over a capturable trial while the capture endpoint's POSTs fail after a successful status check, then close them. Difference calls capture without attaching, and ask records both side keys before the POST. Rejection or refusal leaves their entries in newest. Eviction only visits shots and detach never runs for those sides, so repeating with new lenses grows the index beyond the loose-shot limit.
- evidence: read
- severity: low
- size: function
- cause: request metadata survives failed capture-only sides
- confidence: sure

## Contrast displays the previous aim's verdict while the new aim is pending
- where: packages/forge/src/shell/loupe/readouts.tsx:175 (ContrastReadout)
- scenario: Enable Contrast on a Pixels lens over black text on white, then move the reticle to a different trial or off the story. The old pass verdict stays visible during the rest delay and the next capture, potentially indefinitely if the request hangs. The verdict should disappear until there is a result for the current request, as GridCanvas does for its sample.
- evidence: read
- severity: medium
- size: function
- cause: reading state has no request identity
- confidence: sure

## Live contrast can pass text whose painted opacity fails AA
- where: packages/forge/src/shell/loupe/readouts.tsx:88 (contrastAt)
- scenario: Aim at ordinary black text on a white story background when the text's span has opacity: 0.4, a common disabled-state treatment. Computed color is opaque black and the readout reports 21:1. The displayed foreground is gray with roughly 2.85:1 contrast.
- evidence: read
- severity: medium
- size: function
- cause: element and group opacity omitted from contrast inputs
- confidence: sure

## Live contrast certifies text against a background color hidden by a gradient
- where: packages/forge/src/shell/loupe/readouts.tsx:86 (contrastAt)
- scenario: Aim at black text on an element styled with background-color: white and background-image: linear-gradient(black, black). The readout reports 21:1 against white while the foreground blends into the visible black background. Report an unavailable reading when the background cannot be determined from the supported layers.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: function
- cause: background images ignored by background lookup
- confidence: sure

## Token includes fallback tokens that did not supply the color
- where: packages/forge/src/shell/loupe/tokenChain.ts:339 (chainOf)
- scenario: A story declares color: var(--wzl-accent, var(--wzl-fg)) with both tokens defined. The browser uses accent alone, but the readout lists fg as another step and offers a link to edit it even though doing so cannot change this color.
- evidence: read
- severity: medium
- size: design
- cause: textual variable collection ignores substitution branches
- confidence: sure

## Explicit inherit ends the chain at the forwarding declaration
- where: packages/forge/src/shell/loupe/tokenChain.ts:242 (declarationOf)
- scenario: A story container sets color: var(--wzl-fg) and a child button sets color: inherit to override its default button color. Aiming at the label yields only color and its computed RGB, dropping the parent's fg token and the link to edit it.
- evidence: read
- severity: medium
- size: function
- cause: CSS-wide inheritance keyword treated as a terminal value
- confidence: sure

## Inactive container rules can win the displayed token chain
- where: packages/forge/src/shell/loupe/tokenChain.ts:119 (applies)
- scenario: Put color: var(--wzl-narrow) on a label and override it with color: var(--wzl-wide) in a min-width container query. Forge gives the trial a size container. In a narrow trial the override is inactive, but the later rule wins the lookup and the readout links to wide beside the computed narrow color.
- evidence: read
- severity: medium
- size: design
- cause: container conditions assumed true
- confidence: sure

## Cascade layers can reverse the token winner
- where: packages/forge/src/shell/loupe/tokenChain.ts:226 (winning)
- scenario: A story defines an unlayered .label rule with color: var(--wzl-fg) and later loads a layered .label rule with color: var(--wzl-accent). The browser uses fg, but the readout's source-order tiebreak displays accent as the origin.
- evidence: read
- severity: medium
- size: design
- cause: layer precedence absent from declaration ordering
- confidence: sure

## Same-color sibling changes leave stale token provenance
- where: packages/forge/src/shell/loupe/tokenChain.ts:320 (tokenChain)
- scenario: Give a label one token by default and a different token of the same current color under input:checked + .label. Read the label, then toggle the checkbox and read it again. Its computed RGB, ancestor attributes and sheets stay the same, so the cached chain keeps pointing to the original token.
- evidence: read
- severity: medium
- size: design
- cause: cache key excludes selector state outside ancestry
- confidence: sure

## Token's sheet cache misses nested CSSOM rule replacement
- where: packages/forge/src/shell/loupe/tokenChain.ts:281 (sheetShape)
- scenario: Read a label styled by a rule inside an active @media block, then use the grouping rule's deleteRule and insertRule to replace the label's rule with one using an equal-valued token. The top-level rule objects remain the same and no mutation record fires, so the chain continues to link the removed token.
- evidence: read
- severity: low
- size: function
- cause: top-level-only invalidation
- confidence: sure

## Live copies round away layout dimensions that Pixels preserves
- where: packages/forge/src/shell/loupe/trialAt.ts:38 (trialAt)
- scenario: A splitter leaves a trial 399.75 CSS px wide. Pixels captures its measured layout width, while LiveCopies sizes the copy from the rounded offsetWidth of 400. A story using a container query with min-width: 400px switches to the wide branch in the Live copy while the trial and Pixels still show the narrow branch.
- evidence: read
- severity: low
- size: line
- cause: returned dimensions discard the fractional layout box
- confidence: sure

## A stationary Pixels lens misses paused playhead changes
- where: packages/forge/src/shell/loupe/usePixelsSource.ts:25 (usePixelsSource)
- scenario: Pause an in-document timed story, aim a Pixels lens at it, and scrub to another time without moving the lens. CaptureInputs publishes a playhead getter and depends on clock identity, which stays the same on seek. The source only subscribes to registry publications, and the existing layout and revision signals need not fire, leaving the old frame until another event triggers capture.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/CaptureInputs.tsx, packages/forge/src/shell/loupe/captureContext.ts
- size: design
- cause: capture invalidation omits clock changes
- confidence: likely

## Story edits orphan successful Difference side keys
- where: packages/forge/src/shell/loupe/pixelsSource.ts:89 (revised)
- scenario: With an attached Pixels lens open, take a successful Difference capture in a second lens, then close the Difference lens and edit a story. The edit drains shots without clearing the corresponding newest entries. Repeat with distinct Difference lenses and edits. The side keys left by successful captures cannot be reached by later shot eviction, so the metadata grows despite the loose-shot limit.
- evidence: read
- severity: low
- size: line
- cause: revision clears images without clearing request metadata
- confidence: sure

## Files read

packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 12 findings, files read: 5 -->
