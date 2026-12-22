## Late captures can replace a newer side's cached shot
- where: packages/forge/src/shell/loupe/pixelsSource.ts:124 (createPixelsSource.capture)
- scenario: A pixel grid or contrast readout requests story A, moves to B while A is pending, and gets B first. When A finally returns, the readout ignores the old response but the source replaces its current B cache entry with A and closes B. Moving the reticle within the unchanged B story now forces another server capture for the same payload.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capture completion order controls replacement
- confidence: sure

## Live contrast skips translucent backgrounds when calculating the ratio
- where: packages/forge/src/shell/loupe/readouts.tsx:86 (contrastAt)
- scenario: Aim at black text over a 90% black background on a white host. The readout skips the translucent black layer and reports 21:1 and AAA pass against white, although the composited background is dark gray and the text fails AA.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/tokenChain.ts
- size: function
- cause: skipped background layers are never composited
- confidence: sure

## The Token readout substitutes an input color for a derived color
- where: packages/forge/src/shell/loupe/readouts.tsx:203 (tokenAt)
- scenario: A story uses color-mix(in srgb, var(--wzl-ink), white 50%) with --wzl-ink set to black. The readout ends on black because the chain has only one token reference. It should end on the mixed gray the story uses.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: token count is used to detect value transformations
- confidence: sure

## Inactive var fallbacks appear in the token chain
- where: packages/forge/src/shell/loupe/tokenChain.ts:315 (chainOf)
- scenario: A story declares color: var(--wzl-brand, var(--wzl-default)) and both tokens are defined. The readout links both tokens even though only --wzl-brand supplies the color. If --wzl-brand is missing, the same traversal drops that missing link without distinguishing the fallback from a second active reference.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/cssVarUse.ts
- size: function
- cause: syntactic references are followed without resolving fallback branches
- confidence: sure

## Explicit inherit hides the token supplying an inherited text color
- where: packages/forge/src/shell/loupe/tokenChain.ts:218 (declarationOf)
- scenario: A parent declares color: var(--wzl-ink) and a child button declares color: inherit to override its browser default. Aiming at the button's text ends the chain on inherit and omits --wzl-ink, although that token supplies the button's computed color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS-wide keywords are treated as terminal values
- confidence: sure

## Inactive container rules can take credit for a story's color
- where: packages/forge/src/shell/loupe/tokenChain.ts:95 (applies)
- scenario: A narrow story pane uses a base .label color token and overrides it with another token in a later @container (min-width: 600px) block. At 400px the browser uses the base token while the readout picks the inactive override.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: container predicates are ignored
- confidence: sure

## Layered rules can take credit for an unlayered color
- where: packages/forge/src/shell/loupe/tokenChain.ts:199 (winning)
- scenario: A story sets .label to var(--wzl-ink) in an unlayered rule, and a layered theme sets #preview .label to var(--wzl-muted). Normal unlayered declarations beat normal layered declarations, but the readout picks --wzl-muted by specificity.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cascade precedence omits layer order
- confidence: sure

## The cached token chain survives selector-state changes
- where: packages/forge/src/shell/loupe/tokenChain.ts:296 (tokenChain)
- scenario: A label uses --wzl-ink by default and --wzl-hover-ink on hover, with both tokens currently set to the same color. After the chain is first read, hovering changes the winning declaration but changes none of the cache inputs. Even an explicit reread returns the old token.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cache key omits dynamic selector state
- confidence: sure

## Live color hit testing misses visible text that takes no pointer events
- where: packages/forge/src/shell/loupe/tokenChain.ts:31 (topmostIn)
- scenario: A story overlays a visible status label with pointer-events: none so that canvas controls beneath it still receive gestures. Aim directly at the label. The pointer hit test omits the label, so Contrast says there is no text or reads another element and Token reports the color beneath the visible label.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pointer hit eligibility is used as paint visibility
- confidence: sure

## A literal var fallback is displayed as an unresolved expression
- where: packages/forge/src/shell/loupe/readouts.tsx:203 (tokenAt)
- scenario: A story declares color: var(--wzl-optional, black) with the optional token unset. The browser paints black but the readout ends on the whole unresolved var expression instead of the fallback color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the last declaration is assumed to be resolved
- confidence: sure

## Files read

packages/forge/src/shell/loupe/pixelsSource.ts
packages/forge/src/shell/loupe/readouts.tsx
packages/forge/src/shell/loupe/tokenChain.ts
packages/forge/src/shell/loupe/trialAt.ts
packages/forge/src/shell/loupe/usePixelsSource.ts

<!-- done: 10 findings, files read: 5 -->
