## Removing a focused swatch leaves its color in the readout
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:22 (useSwatchReadout)
- scenario: Focus a color, then filter the palette so that button unmounts while the pointer is outside. DOM removal can omit blur, a case useSwatchStop explicitly handles. The readout still holds and reports the removed color until another focus event, and even entering and leaving another swatch can restore the stale color. The readout should clear the removed target and report the remaining target or null.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: readout membership is tracked only through events
- confidence: sure

## Rebuilding options while the pointer stays over a swatch prevents its leave from clearing the readout
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:40 (useSwatchReadout)
- scenario: In the Pinned story, use the keyboard to focus an unpinned color, put the pointer over a different unpinned color, then press Enter to reach the pin limit. The hovered color becomes disabled and is represented by a new option object. React keeps the button but its leave handler receives the replacement option. The identity check discards that leave, so moving onto a gap can retain the stale hover and leaving the group clears it only by the root handler. Leaving the button should release its hover.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: option object identity used as button identity
- confidence: sure

## Focus in a curved palette's lead keeps a previous swatch in the readout
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:50 (useSwatchReadout)
- scenario: In a ring group with an interactive lead and a readout, focus a swatch and Shift+Tab back to the lead with the pointer outside. The blur sees a target within the group and leaves the old swatch in the readout, while lead focus never replaces it. The readout should clear once no swatch holds focus or hover.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: group containment treated as swatch focus
- confidence: sure

## A newly added palette can disappear when it folds onto an existing ring
- where: packages/ui/src/components/SwatchGrid/ringPlan.ts:100 (shareFoldedRings)
- scenario: Start with one measured one-row palette on a 15 px radius arc, then add a second one-row palette. A curved SwatchStrip does this when it gains a recent-colors store and adds the recent group before its preset palette. The measured swatch pitch makes both groups share one ring. The folded block has two rings but spans.slice(0, 2) contains only the first ring's length, so splitRing emits one ring and the second group renders no Ring. With no Ring to measure, the missing span never arrives. Both groups should render so their spans can be measured.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: measured spans determine output ring count
- confidence: sure

## RTL arrows point the wrong way toward swatches clipped at a ring end
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:270 (ringSpotOf)
- scenario: On a top arc under RTL with enough colors to scroll, focus the last visible swatch near the left reading end and press Left to reach its wholly clipped successor. ringStep uses ahead for that successor, but the CSS angle points along the local left-to-right tangent and TrackRun reverses the reading tangent for RTL. The clipped successor is scored in the opposite direction, so Left can stall and Right can move focus toward the left instead.
- evidence: read
- severity: medium
- size: function
- cause: visual rotation substituted for reading tangent
- confidence: sure

## The pinned story disables pinned swatches when options have explicit ids
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx:79 (Pinned)
- scenario: Set the story's options to its glyph swatches, whose ids differ from their paint strings. Pin a tape to reach the limit. onSelect adds its id, then the disabled predicate compares the tape's paint against the pinned ids and disables the tape that was just pinned. The pressed tape should stay enabled so a click can unpin it. The same predicate also exempts the unpinned No tape option because its paint is null, so its non-null id can be added as a fourth pin.
- evidence: read
- severity: low
- size: line
- cause: limit predicate uses paint instead of selection id
- confidence: sure

## Changing the theme gap can leave ring spacing at the old value
- where: packages/ui/src/components/SwatchGrid/swatchMetrics.ts:24 (readMetrics)
- scenario: Render a curved grid with one swatch per ring, then change the ancestor theme's --wzl-space-2 override through its class or style without rerendering the palette. The CSS drag band immediately uses the new gap and each Ring's useRunGap observes the ancestor attribute change. A single swatch's measured row length excludes the gap, so the change does not propagate through onLength. The metrics observer watches the swatch and leads, whose sizes have not changed, and the rings keep the old pitch. The radial pitch and drag band should use the same gap.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: ring plan misses gap-only style changes
- confidence: sure

## An explicitly enabled swatch is styled as disabled
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.module.css:111 (disabled swatch selector)
- scenario: Render the public SwatchButton with a native aria-disabled={false}, for example when forwarding a boolean from the surrounding control, and an enabled option. React renders aria-disabled="false". The attribute-presence selectors dim it, show a forbidden cursor, and suppress its hover treatment while the button remains operable. An enabled swatch should have the normal appearance.
- evidence: read
- severity: low
- size: line
- cause: attribute presence matched without checking its value
- confidence: sure

## Files read

packages/ui/src/components/SwatchGrid/SwatchButton.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.module.css
packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.tsx
packages/ui/src/components/SwatchGrid/SwatchRings.tsx
packages/ui/src/components/SwatchGrid/index.ts
packages/ui/src/components/SwatchGrid/ringFocus.ts
packages/ui/src/components/SwatchGrid/ringPlan.ts
packages/ui/src/components/SwatchGrid/swatchMetrics.ts
packages/ui/src/components/SwatchGrid/swatchReadout.ts

<!-- done: 8 findings, files read: 10 -->
