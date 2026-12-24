## Merging shared offhand registrations drops a valid fallback in restricted modes
- where: packages/routing/src/contributions/useOffhandAction.ts:32 (mergedSpecs)
- scenario: Extend the shared-provider setup in useOffhandAction.test.tsx so both callers offer Space for the same tool id, with the older declaration untagged and the newer one tagged path.edit. In LIMITED the newer declaration is rejected and Space engages nothing. The older declaration is live in LIMITED and should still be considered, as it is when the two registrations use different tool ids.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/useOffhandAction.ts
- size: function
- cause: hold deduplication ignores capability gates
- confidence: sure

## A modified offhand shortcut blocks the held tool's ordinary bindings
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Use binding override sugar to rebind the hand tool's tool.offhand.hand to held('Shift+Space'). Press Shift+Space, keep both keys down and drag. The hold engages, but hand's unmodified drag refuses the Shift flag. The held tool should work during its configured chord, just as it does when held on Shift alone.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/heldModifier.ts, packages/routing/src/contributions/assemble.ts
- size: design
- cause: held modifier inference reads only the trigger key
- confidence: sure

## An offhand rebind changes which modifier is tolerated during the existing hold
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: In the modifier offhand picker setup in useContributions.offhandModifier.test.tsx, hold Alt to engage the picker and use ActionsRegistry.overrideBindings to move its trigger to Shift before releasing Alt. The current hold still belongs to the Alt keydown, but scopeBindings now allows Shift and refuses Alt, so the next otherwise ordinary Alt-held click stops reaching the picker. The existing hold should retain its press-time trigger semantics until it ends.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/actions/activeToolContext.tsx
- size: design
- cause: dispatch resolves the trigger from the current override instead of the active hold
- confidence: likely

## Holding Escape can leave a mode after only one physical press
- where: packages/routing/src/contributions/modeShortcuts.ts:89 (createModeShortcutsContribution)
- scenario: Install the mode-machine shortcuts for PATH_EDIT, switch from its anchors default to another permitted tool, then press and hold Escape. The initial keydown returns to anchors as intended. A repeated keydown from that same press calls exit and closes path edit. The advertised two-step behavior requires a fresh press to leave after returning to the default.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/modeShortcuts.ts
- size: function
- cause: mode shortcut actions run on auto-repeat
- confidence: sure

## Two leaving shortcuts on the same chord silently shadow one another
- where: packages/routing/src/contributions/modeShortcuts.ts:90 (createModeShortcutsContribution)
- scenario: Give a soft mode both exit and discard on Escape and install the machine shortcuts. Both generated actions pass in the same mode and phase, so exit always wins and Escape never discards. The dev conflict checker excuses the pair because the earlier binding says it yields, although its enabled check always passes where discard's does. The conflict should be reported.
- evidence: read
- severity: low
- fix: packages/routing/src/contributions/modeShortcuts.ts, packages/routing/src/tools/routing/reflection/conflictTies.ts
- size: function
- cause: leaving bindings mark unconditional competitors as yielding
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
<!-- done: 5 findings, files read: 10 -->
