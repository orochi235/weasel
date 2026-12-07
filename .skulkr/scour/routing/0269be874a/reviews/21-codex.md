## Unmounting a canvas can overwrite a newer direct selection publish
- where: packages/routing/src/ambient/SelectionContext.tsx:135 (usePublishSelection)
- scenario: Canvas A publishes [a] through the hook. A sibling calls the public publishSelection([a]) directly and stays mounted while A unmounts. Cleanup sees matching content and clears the slot despite the more recent surviving publisher. Direct publishing needs to update ownership even when its content leaves the visible value unchanged.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: content equality substitutes for publisher identity
- confidence: sure

## Debug logging can throw when storage access is blocked
- where: packages/routing/src/dlog.ts:41 (read)
- scenario: A canvas or ingestion handler logs while hosted in a sandboxed iframe with an opaque origin. Evaluating the localStorage getter in the typeof check throws SecurityError before the catch, so the operation that attempted to log also fails. The debug helper should fall back to disabled.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: storage getter outside try block
- confidence: sure

## Paste discards admitted string flavors whose MIME has parameters
- where: packages/routing/src/ingestion/ingestItems.ts:157 (itemsFromClipboardData)
- scenario: Admit application/x-my-shape, then paste a payload whose clipboard type is application/x-my-shape;charset=utf-8. Drop reads the actual item type and strips the parameter. Paste asks getData only for the bare type, so the clipboard lookup misses the payload. It should look up the offered raw type and emit its normalized MIME.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canonicalized MIME used as the clipboard lookup key
- confidence: sure

## Paste drops an explicitly present empty string
- where: packages/routing/src/ingestion/ingestItems.ts:159 (itemsFromClipboardData)
- scenario: An editor pastes a registered string flavor whose empty text represents an empty value. Paste omits the item because its contents are falsy. Drop emits the same flavor and content. Paste should distinguish an absent type from an offered empty string.
- evidence: read
- severity: low
- fix:
- size: function
- cause: truthiness used to test MIME presence
- confidence: sure

## List and map menus ignore conditions on their item schema
- where: packages/routing/src/menus/resolveMenu.ts:240 (drawIn)
- scenario: A list has object items with enableIf reading the entry's own enabled flag. A false flag should disable the entry's editable fields, but the list renders the item through leafRows directly and skips the status checks groupRows applies to ordinary leaves. A scalar item's showIf is skipped by the same path.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/compoundRows.ts
- size: function
- cause: collection item rendering bypasses prefStatusUnder
- confidence: sure

## A nested section rendered as a submenu can share its parent's row key with a neighboring section
- where: packages/routing/src/menus/resolveMenu.ts:256 (groupRows)
- scenario: Two inline sections each contain a submenu section keyed more, with distinct settings in each. Inline sections pass the same value prefix to their descendants, so both submenus receive the same key more in one row list. They need distinct row identities while keeping their existing value paths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row and value prefixes are conflated across flattened sections
- confidence: sure

## Menu aliases bypass the target setting's visibility and enablement
- where: packages/routing/src/menus/resolveMenu.ts:207 (rowsOf)
- scenario: A menu aliases an editable setting whose group is disabled by an enableIf condition. The ordinary prefs status walk disables the setting, but the alias menu row can still write it. The renderer passes only the alias's own status to the target row and needs to include the target's effective status.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alias resolution copies the target control without narrowing by target status
- confidence: sure

## The schema root's menu conditions are skipped
- where: packages/routing/src/menus/resolveMenu.ts:310 (resolveSchemaMenu)
- scenario: A menu schema's root group has showIf requiring advanced mode. Opening by id outside that mode still shows its children because the walk starts at the children with unconditional ROOT status. The same omission allows edits under a root enableIf that evaluates false.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root group status never evaluated
- confidence: sure

## Generated merge keys can displace unrelated authored menu keys
- where: packages/routing/src/menus/pickMenu.ts:38 (mergeMenuDefs)
- scenario: The second contribution to a menu contains a value leaf keyed ~sep1. Merging inserts the synthetic separator at ~sep1 first, and then renames the real leaf even though no earlier contribution used its key. Its value lookup moves to an unrelated path. The separator should use a key absent from the authored children.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synthetic keys reserved ahead of authored keys
- confidence: sure

## Expanded enum menu rows lose their authored access letter
- where: packages/routing/src/menus/valueRows.ts:55 (enumRows)
- scenario: A writable enum declares an access letter and is resolved into radio rows. The leaf access letter reaches the readout case, but it is absent from all writable rows, so the menu has no row associated with that authored shortcut.
- evidence: read
- severity: low
- fix:
- size: function
- cause: editable enum expansion drops access metadata
- confidence: likely

## A zero CSS scale produces NaN sizes and unstable resize snapshots
- where: packages/routing/src/viewport/clientToCanvas.ts:23 (layoutBoxOf)
- scenario: A mounted canvas starts an opening animation at scale(0) with positive layout dimensions. clientScaleOf returns zero and layoutBoxOf divides a zero client extent by zero. useElementSize then publishes NaN and treats each identical measurement as a new size. The layout size should remain finite, including when the visual transform collapses it.
- evidence: read
- severity: high
- fix: packages/gestures/src/ui/clientScale.ts, packages/routing/src/viewport/useElementSize.ts
- size: function
- cause: layout size reconstructed by dividing by a singular scale
- confidence: sure

## Size subscribers miss border-only changes
- where: packages/routing/src/viewport/useElementSize.ts:49 (elementSizeStore)
- scenario: Keep a canvas wrapper's content width fixed and change its border from 1px to 5px through a CSS class. The returned size measures the border box, while watchResize defaults to the content box, so the hook can retain the old size indefinitely. The observed box should match the measured box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize observer watches a different box from the snapshot
- confidence: sure

## Rebinding a tool hold to a modifier can leave the tool unable to route a drag
- where: packages/routing/src/contributions/assemble.ts:27 (scopeBindings)
- scenario: Override the hand tool's Space hold with a held Shift spec using optional modifiers. Shift now engages the tool, but its plain drag still forbids Shift because scopeBindings reads the original Space trigger to decide which modifier to loosen. It needs the effective trigger that actually engaged the tool.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/toolOffhand.ts, packages/routing/src/interactions/actions/activeToolContext.tsx
- size: design
- cause: engaged state retains the tool id but loses the effective hold key
- confidence: sure

## Development conflict checks throw on valid action parameters
- where: packages/routing/src/contributions/useContributions.ts:179 (useRouteConflictReport)
- scenario: A contribution gives a binding a bigint parameter such as a timestamp in nanoseconds, or passes a cyclic model object as a parameter. Routing accepts these values in params, but the development effect passes the entire binding to JSON.stringify, which throws. The conflict signature should serialize only fields the conflict check reads.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: diagnostic signature serializes opaque invocation payloads
- confidence: sure

## Choosing the selected union fallback writes a new value
- where: packages/routing/src/menus/compoundRows.ts:166 (unionRows)
- scenario: A missing setting displays its schema default variant as selected. Clicking that same selected radio row calls onChange with the default anyway, so an action-settings menu can run an action or materialize a previously unset override. The choice handler should use the same effective variant as the checked state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: checked state and change handler resolve the current variant differently
- confidence: sure

## List menu operations can exceed bounds after a concurrent edit
- where: packages/routing/src/menus/compoundRows.ts:110 (listRows)
- scenario: Open Add for a list with one item and maxItems 2. An external update adds the second item before the user clicks. Add remains enabled from the old snapshot and appends to the latest two items, writing three. Similarly, a previously enabled Remove can write below minItems. Each operation should recheck the bound against the list it actually edits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds checked at display time only
- confidence: sure

## Files read

packages/routing/src/ambient/PointerContext.tsx
packages/routing/src/ambient/SelectionContext.tsx
packages/routing/src/contributions/assemble.ts
packages/routing/src/contributions/eligibility.ts
packages/routing/src/contributions/heldModifier.ts
packages/routing/src/contributions/index.ts
packages/routing/src/contributions/merge.ts
packages/routing/src/contributions/modeShortcuts.ts
packages/routing/src/contributions/types.ts
packages/routing/src/contributions/useContributions.ts
packages/routing/src/dlog.ts
packages/routing/src/eligibility/deviceProfile.ts
packages/routing/src/eligibility/exclusive.ts
packages/routing/src/eligibility/index.ts
packages/routing/src/eligibility/rule.ts
packages/routing/src/eligibility/ruleCtx.ts
packages/routing/src/index.ts
packages/routing/src/ingestion/ingestItems.ts
packages/routing/src/internal.ts
packages/routing/src/kitSettings.ts
packages/routing/src/menus/MenuHostContext.tsx
packages/routing/src/menus/compoundRows.ts
packages/routing/src/menus/menuHost.ts
packages/routing/src/menus/paths.ts
packages/routing/src/menus/pickMenu.ts
packages/routing/src/menus/resolveMenu.ts
packages/routing/src/menus/separators.ts
packages/routing/src/menus/types.ts
packages/routing/src/menus/valueRows.ts
packages/routing/src/pbt.fixture.ts
packages/routing/src/react.ts
packages/routing/src/testing/registerAction.tsx
packages/routing/src/viewport/clientToCanvas.ts
packages/routing/src/viewport/useElementSize.ts
packages/routing/src/vocabulary.ts

<!-- done: 16 findings, files read: 35 -->
