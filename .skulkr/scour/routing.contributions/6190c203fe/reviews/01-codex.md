## Alternative modifier keys can engage a tool whose unmodified bindings then fail
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Override Space-for-hand with a keyHeld spec listing Shift and Alt as alternatives, using optional modifiers. Either key engages hand, but the multi-key override returns no held modifier, so the ordinary hand drag rejects the Shift or Alt flag and does not pan.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts
- size: design
- cause: hold state does not carry the matched trigger
- confidence: sure

## An offhand override can loosen bindings in an open keymap
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: Keep a saved Shift override for tool.offhand.navigate after replacing the navigate tool with a keymap of the same contribution id. While that keymap is open, Shift plus a key matches its plain binding because the keymap's hotkey tier is mistaken for a physical hold, even though no navigate hold was registered.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/heldModifier.ts
- size: line
- cause: routing tier used as proof of a physical hold
- confidence: sure

## Programmatic holds relax modifiers for a key that was never pressed
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: Use the public `useTools().engageHotkey('hand')` API on a hand tool authored with Shift as its offhand key. A Shift-drag now matches the plain hand drag even though the hold came from the API and Shift was pressed separately. The same happens if the authored Shift trigger is replaced by a different trigger while a real hold remains down, because the drag reads the current declaration instead of the key that started the hold.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/actions/activeToolContext.tsx, packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: infers a hold's physical key from its current binding declaration
- confidence: sure

## Mode-machine shortcuts consume keys for lifecycle operations that the machine refuses
- where: packages/routing/src/contributions/modeShortcuts.ts:83 (createModeShortcutsContribution)
- scenario: Define a strict crop mode with an Escape exit shortcut using the public `ModeDefinition` fields and install `createModeMachineShortcuts`. With the crop default tool active, Escape passes the shortcut's gate and is consumed, but `machine.exitMode()` is a no-op for strict modes. A soft mode's commit or cancel shortcut similarly binds an operation the machine will refuse. The contribution should omit the inapplicable roles or the mode type should reject their declaration.
- evidence: read
- severity: medium
- fix: packages/modes/src/modeDefinition.ts
- size: design
- cause: shortcut roles are generated independently of mode kind
- confidence: sure

## Updating an unrelated hold changes which mounted caller wins a contested key
- where: packages/routing/src/contributions/useOffhandAction.ts:70 (useOffhandAction)
- scenario: An older caller binds Space for hand and a newer caller binds Space for loupe. Add another hold to the older caller while both remain mounted. Its effect removes its whole record and appends a replacement, so Space now picks hand even though loupe is still the newest caller.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/useOffhandAction.ts
- size: function
- cause: effect updates replace the caller's position in precedence order
- confidence: sure

## A valid zero-valued overlay is dropped
- where: packages/routing/src/contributions/useContributions.ts:129 (useContributions)
- scenario: In a consuming kernel using numeric overlay handles, an always-on contribution uses handle 0 for the first registered overlay. `overlays()` omits the handle when supplied as `overlay: 0`, and includes it as `overlay: [0]`. Both forms are declared equivalent.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/useContributions.ts
- size: line
- cause: truthiness test on a generic optional value
- confidence: sure

## A mode-barred offhand tool can steal a permitted tool's trigger
- where: packages/routing/src/contributions/useOffhandAction.ts:42 (addHolds)
- scenario: Two callers share an actions registry and declare Space holds. The newer caller's tool carries a capability the active mode bars, while the older caller's hand tool is allowed. Space starts the newer tool's generic hold and ends the key's candidate walk. `liveScope` then bars the held tool's actual bindings, so the allowed hand tool never engages and a Space-drag cannot pan.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: synthesized hold has no eligibility check for its target entry
- confidence: sure

## Files read

packages/routing/src/contributions/assemble.ts
packages/routing/src/contributions/conflictSig.ts
packages/routing/src/contributions/eligibility.ts
packages/routing/src/contributions/heldModifier.ts
packages/routing/src/contributions/index.ts
packages/routing/src/contributions/merge.ts
packages/routing/src/contributions/modeShortcuts.ts
packages/routing/src/contributions/types.ts
packages/routing/src/contributions/useContributions.ts
packages/routing/src/contributions/useOffhandAction.ts

<!-- done: 7 findings, files read: 10 -->
