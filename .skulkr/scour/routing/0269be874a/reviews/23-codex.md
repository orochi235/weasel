## Whitespace in the primary debug flag masks the legacy flag
- where: packages/routing/src/dlog.ts:49 (read)
- scenario: Set `weasel.debug` to spaces and `weaseldraw.debug` to `*` → the primary key yields an empty namespace set and stops the scan, so tracing stays off. A blank key should behave like an empty key and allow the legacy setting to take effect.
- evidence: read
- severity: low
- size: line
- cause: blank test before trimming
- confidence: sure

## A typed rule can silently discard its selector tests
- where: packages/routing/src/eligibility/rule.ts:48 (Rule)
- scenario: Assign `{ all: [], focused: true }` to Rule → the union accepts the combination because both properties are known, and evaluate takes the all branch and returns true even on an unfocused canvas. The type should reject combining selector fields with an operator at the same level.
- evidence: read
- severity: medium
- size: design
- cause: overlapping union members
- confidence: sure

## Drop type inspection can disagree with the materialized file MIME
- where: packages/routing/src/ingestion/ingestItems.ts:122 (itemTypesFromDataTransfer)
- scenario: Add a File named `notes.txt` with an empty type to a DataTransfer and inspect it while readable → inspection reports UNKNOWN_MIME even though materialization reports application/octet-stream. A drop rule inspecting the readable file should see the MIME that dispatch will receive.
- evidence: read
- severity: medium
- size: line
- cause: treating readable untyped files as protected files
- confidence: sure

## Multi-variant action rows drop authored presentation and checked state
- where: packages/routing/src/menus/resolveMenu.ts:193 (actionRows)
- scenario: Add a menu action leaf with an icon or activeIf for an action with two variants → each generated row falls back to the action's icon or active predicate. The same leaf applies those authored options when it names a single variant.
- evidence: read
- severity: medium
- size: line
- cause: leaf options omitted when expanding variants
- confidence: sure

## Menu contributions lose their root visibility and enable conditions
- where: packages/routing/src/menus/pickMenu.ts:35 (mergeMenuDefs)
- scenario: Register an unconditional ambient menu and an active-tool contribution of the same id whose schema root has a false showIf → the tool's children still appear. Reverse the order of two ambient contributions and a false condition on the first root can hide the other contribution's rows as well. Each contribution's root condition should govern its own rows.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: flattening children under the first contribution's root
- confidence: sure

## An alias to a compound preference loses the target's self-enabling field
- where: packages/routing/src/menus/resolveMenu.ts:232 (rowsOf)
- scenario: Alias an object whose enableIf reads a boolean inside that object → with the boolean off, the alias passes the false status down, but the leafOwner still names the alias path. The target's field resolver cannot recover the controlling field, leaving it disabled and preventing the user from turning the object on through the alias.
- evidence: read
- severity: medium
- size: function
- cause: alias target path and field owner path disagree
- confidence: likely

## Content-box measurements round a fractional size when a transform flattens an axis
- where: packages/routing/src/viewport/clientToCanvas.ts:24 (layoutBoxOf)
- scenario: Measure a canvas with a 100.5px layout width under scaleX(0) → the zero-scale fallback returns the integer offsetWidth. The layout size should remain 100.5px across the transform.
- evidence: read
- severity: low
- size: function
- cause: collapsed-axis fallback uses rounded offset dimensions
- confidence: sure

## A failed live menu definition can leave an unreleasable registration
- where: packages/routing/src/menus/menuHost.ts:126 (hostOver)
- scenario: Open a menu, then define a same-id contribution with a duplicate key → redraw throws the documented merge error after the new entry has been pushed, before define can return its release. With the original mounted, later picks still throw even if the caller caught the failed registration.
- evidence: read
- severity: medium
- size: function
- cause: registration mutates before fallible redraw
- confidence: sure

## Files read

packages/routing/src/ambient/PointerContext.tsx
packages/routing/src/ambient/SelectionContext.tsx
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

<!-- done: 8 findings, files read: 27 -->
