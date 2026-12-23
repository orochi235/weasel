## Loose captures leave an unbounded request index after failures
- where: packages/forge/src/shell/loupe/pixelsSource.ts:129 (createPixelsSource.capture)
- scenario: Use Difference over a story whose capture render returns HTTP 500, then close and reopen the lens repeatedly. Each new lens ID is recorded in newest before the POST, but rejected captures never enter shots, so the loose-shot sweep cannot remove their request entries. The source retains them for its lifetime instead of releasing them when the requests settle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: request entries evicted only with retained shots
- confidence: sure

## Pixel contrast keeps displaying the previous aim's verdict while a new capture is pending
- where: packages/forge/src/shell/loupe/readouts.tsx:175 (ContrastReadout)
- scenario: Turn on Contrast over black text on white, move the reticle off the trial, or switch through Live to Pixels at another location. Until the delayed read finishes, the readout presents the previous pixel verdict as current even when the Pixels lens has already blanked because there is no trial under the reticle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pixel result state has no request identity
- confidence: sure

## Token reports fallback tokens that did not supply the displayed color
- where: packages/forge/src/shell/loupe/tokenChain.ts:338 (chainOf)
- scenario: A story uses color: var(--wzl-primary, var(--wzl-secondary)) and both tokens are set. The displayed chain follows both tokens and places the unused secondary token immediately before the computed primary color. The chain should show the primary branch alone.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVarUse.ts
- size: design
- cause: reference enumeration ignores var fallback selection
- confidence: sure

## Explicit inheritance cuts off the token chain
- where: packages/forge/src/shell/loupe/tokenChain.ts:242 (declarationOf)
- scenario: A story heading sets color: inherit inside a section colored with var(--wzl-text). The readout displays only color and the final RGB because it stops at the heading's inherit keyword. The section's token supplied the color and should be shown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS-wide inheritance keyword treated as a terminal value
- confidence: sure

## Equal-valued state styles leave the old token cached
- where: packages/forge/src/shell/loupe/tokenChain.ts:320 (tokenChain)
- scenario: A focused button uses color: var(--wzl-focus) and its normal rule uses color: var(--wzl-text), with both tokens currently black. Focus changes which rule wins without changing the computed color, attributes, or sheet shape. Reprobing the same button still returns whichever token was cached first.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cache key omits selector state
- confidence: sure

## A false container query can supply the reported token
- where: packages/forge/src/shell/loupe/tokenChain.ts:119 (applies)
- scenario: A card at 300px uses color: var(--wzl-text), followed by an equal-specificity color: var(--wzl-wide-text) inside a container query requiring 600px. Token reports the wide token and the computed narrow color because it treats the query as active.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: container query condition ignored
- confidence: sure

## Cascade layers can reverse the declaration selected by Token
- where: packages/forge/src/shell/loupe/tokenChain.ts:221 (winning)
- scenario: An unlayered .card sets color from --wzl-text and a later equal-specificity .card in @layer defaults sets it from --wzl-default-text. The browser uses the unlayered declaration while the chain reports the default token.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cascade layer precedence omitted
- confidence: sure

## Difference retains decoded captures after a story revision
- where: packages/forge/src/shell/loupe/pixelsSource.ts:108 (createPixelsSource.attach)
- scenario: Open Difference without any attached Pixels cells, let it capture both sides, then edit or remove the story. The captures are revision-stale but the bitmap-closing revision handler was never subscribed. If the replacement story cannot be captured, no successful write runs the stale-shot sweep, and closing Difference supplies no detach hook. The old bitmaps remain held by the source.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: bitmap invalidation tied to attached cells only
- confidence: sure

## Live Contrast can certify white text against an invisible black background
- where: packages/forge/src/shell/loupe/readouts.tsx:85 (contrastAt)
- scenario: A heading sits on an element with black background-color and an opaque white CSS gradient as its background-image. White text is painted on white, but Contrast uses the black fallback color and reports 21:1 and AAA pass. The readout should use the painted backdrop or report that it cannot determine the ratio.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: design
- cause: background lookup ignores painted background images
- confidence: sure

## Token reads rules inside out-of-scope CSS scopes
- where: packages/forge/src/shell/loupe/tokenChain.ts:144 (collect)
- scenario: Two cards contain identical .label elements, and a later @scope (.featured) rule assigns a different token to .label. Aiming at the ordinary card reports the featured token because the collector passes the unqualified inner selector to Element.matches.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scoped rules flattened without scope boundaries
- confidence: sure

## Replacing a middle stylesheet rule can leave the old token cached
- where: packages/forge/src/shell/loupe/tokenChain.ts:281 (sheetShape)
- scenario: An interactive story uses CSSOM deleteRule and insertRule to replace the middle rule in a three-rule sheet with an equal-valued color from a different token. Reading again after both operations returns the old token because the sheet, count, first rule, last rule and computed color all match the cached key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stylesheet fingerprint omits middle rule identities
- confidence: sure

## Files read

packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 11 findings, files read: 5 -->
