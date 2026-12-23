## Multi-key modifier overrides engage a tool whose gestures still reject the held modifier
- where: packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)
- scenario: Override Space-for-hand with `{ kind: 'keyHeld', key: ['Shift', 'Alt'] }`. Either key engages hand, but its ordinary unmodified drag binding still forbids the modifier being held because two keys make the helper return null. The drag should work with whichever trigger engaged the tool, as it does when either modifier is configured alone. The same missing hold metadata means a programmatically engaged Shift-triggered pen accepts Shift-drag even when Shift did not engage it, and a Shift-held pen and Alt-held hand both reject a plain drag while both holds are down.
- evidence: read
- severity: medium
- fix: packages/routing/src/contributions/assemble.ts, packages/routing/src/interactions/actions/toolOffhand.ts
- size: design
- cause: modifier inference uses the whole override instead of the matched trigger
- confidence: sure

## Deduplicating shared offhand triggers drops a caller's capability fallback
- where: packages/routing/src/contributions/useOffhandAction.ts:32 (mergedSpecs)
- scenario: Mount an unrestricted Space-for-hand caller and then another caller declaring the same hand id and Space key with `capabilities: ['path.edit']`. In a mode that bars path editing, Space engages neither. The newer binding fails the capability gate and the older unrestricted binding was discarded. The fallback should remain available, as it does when the same callers bind Space to distinct tool ids.
- evidence: read
- severity: medium
- size: function
- cause: trigger equality ignores capabilities
- confidence: sure

## Overlay position documentation promises a fallback the API does not perform
- where: packages/routing/src/contributions/types.ts:78 (OverlayPosition)
- scenario: Give an ambient entry an overlay with `overlayPosition: 'after-selection'`, and use the public `useContributions().overlays()` selector in a custom canvas without selection chrome. The declared position documentation says that all positions collapse to top in this case, but the selector defaults to top and returns no layer. Core's layer composer explicitly requests all three positions and appends the anchored arrays before the top array in this case. The public documentation should say where the fallback runs and how to retrieve anchored overlays.
- evidence: read
- severity: low
- size: line
- cause: host composition behavior documented as position selector behavior
- confidence: sure

## Entry shortcut conflicts disappear when both mode targets are available
- where: packages/routing/src/contributions/modeShortcuts.ts:81 (createModeShortcutsContribution)
- scenario: A mode machine declares Enter as the entry shortcut for two different editing modes, and its target resolver returns the selected node for both. From normal mode both gates pass. Registry order silently decides which mode enters because supplying any canEnter predicate marks every entry binding as yielding. The overlapping entry bindings should be diagnosed. A target resolver only makes yielding possible and does not establish that the two entry gates are exclusive.
- evidence: read
- severity: low
- fix: packages/routing/src/tools/routing/reflection/conflicts.ts
- size: design
- cause: one blanket yields flag covers both intentional fallback and competing entry actions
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

<!-- done: 4 findings, files read: 10 -->
