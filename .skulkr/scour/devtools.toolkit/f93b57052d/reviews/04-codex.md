## Resolution verdicts stay stale after live selection changes
- where: packages/devtools/src/toolkit/ResolutionView.tsx:99 (ResolutionView)
- scenario: In Toolkit Builder, inspect a selection-dependent action such as Delete with the stable canvas resolver. Select or deselect a shape without changing the picked input, tool, or bindings. The layout effect has no dependency on the selection or live resolution context, so it continues showing the prior verdict until a picker or another listed dependency changes.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/ToolkitBuilder.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: design
- cause: live candidates cached without live context invalidation
- confidence: sure

## Action Table hides alternate keys in a single binding
- where: packages/devtools/src/toolkit/ActionTable.tsx:83 (renderSpec)
- scenario: The editing Delete action declares Delete and Backspace in one key spec. The singular shortcut helper returns only the first chip, so the table hides Backspace even though it dispatches the same action.
- evidence: read
- severity: medium
- size: function
- cause: one chip selected from a multi-key spec
- confidence: sure

## Action Table hides the direction of wheel bindings
- where: packages/devtools/src/toolkit/ActionTable.tsx:95 (renderSpec)
- scenario: Pass a wheel-up and a wheel-down action binding to the table. Both binding cells show wheel with the same label even though each responds to a different input.
- evidence: read
- severity: low
- size: line
- cause: wheel direction omitted from label
- confidence: sure

## Action Table can mislabel an eligibility failure as disabled
- where: packages/devtools/src/toolkit/ActionTable.tsx:31 (ActionTable)
- scenario: Put the table beside a canvas under a shared actions registry, with no dep registry around the table. When the active canvas rejects an action through its eligibility rule, useActionStates returns disabled without a reason. The separate eligibility read sees no local rule context and returns true, so the row says disabled instead of ineligible.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ActionBar/useActionStates.ts, packages/devtools/src/toolkit/ActionTable.tsx
- size: function
- cause: eligibility read from different scopes
- confidence: sure

## The default Resolution story describes a pan candidate that cannot match
- where: packages/devtools/src/toolkit/ResolutionView.stories.tsx:14 (Default)
- scenario: Open Default with its initial primary selected-body drag. The viewport fixture binds pan to a middle-button drag only, so the advertised ambient pan candidate is absent from the walk.
- evidence: read
- severity: low
- size: line
- cause: story expectation uses a different button from its fixture binding
- confidence: sure

## Route and conflict reflection select the wrong entry when slots share an ID
- where: packages/devtools/src/toolkit/useToolReflection.ts:163 (useToolReflection)
- scenario: Mount a registry tool whose ID is also used by a preset contribution with different bindings. SceneCanvas's routedEntries gives the contribution precedence over the registry tool, but the reflection selects the registry entry for building routes and conflicts. The route list describes bindings the dispatcher never walks and drops the contribution's actual routes and possible conflicts.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/RouteTable.tsx, packages/devtools/src/toolkit/useToolReflection.ts
- size: function
- cause: display slot precedence reused for dispatch reflection
- confidence: sure

## Standalone resolution picks the preset entry over a same-ID ambient entry
- where: packages/devtools/src/toolkit/ResolutionView.tsx:113 (ResolutionView)
- scenario: Feed reflection.bindingTools into standalone ResolutionView with an ambient entry and a preset contribution sharing an ID and binding different actions. Reflection orders ambient before preset and the map keeps the last value, so the preview resolves the preset's binding. SceneCanvas gives ambient precedence.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/useToolReflection.ts, packages/devtools/src/toolkit/ResolutionView.tsx
- size: design
- cause: picker input order doubles as duplicate-ID dispatch precedence
- confidence: sure

## Resolution cannot synthesize a physical-key match on a different layout
- where: packages/devtools/src/toolkit/resolutionInput.ts:100 (synthesizeInput)
- scenario: Path Tools Bridge declares Alt+j with physical code KeyJ so it can also match a press with a different key value on another keyboard layout. The picker offers only declared key strings and emits no code, so it cannot query the binding match for that physical press.
- evidence: read
- severity: low
- fix: packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx, packages/devtools/src/toolkit/resolutionInput.ts
- size: design
- cause: keyboard input modeled only as key text
- confidence: sure

## ResolutionInput advertises a pointerDown button option it ignores
- where: packages/devtools/src/toolkit/resolutionInput.ts:61 (ResolutionInput)
- scenario: A typed caller requests a middle-button pointerDown inspection using the documented button field. Synthesis emits a primary press and can return primary-only bindings. The real recognizer never dispatches the eager press stage for a middle button, so the input type and documentation should express that restriction.
- evidence: read
- severity: low
- size: design
- cause: button field documented for a gesture that always synthesizes primary
- confidence: sure

## Tool Table shows only the first switch shortcut
- where: packages/devtools/src/toolkit/ToolTable.tsx:30 (ToolTable)
- scenario: Configure two distinct switch keys for one tool through its shortcut list. Both keys can switch to the tool, but the Switch cell renders only the first entry and hides the other.
- evidence: read
- severity: low
- size: function
- cause: shortcut list truncated at index zero
- confidence: sure

## Resolution cannot inspect held-key bindings
- where: packages/devtools/src/toolkit/resolutionInput.ts:24 (RESOLUTION_GESTURES)
- scenario: Try to inspect the built-in held-Space offhand binding. The gesture control offers only key, the key list ignores keyHeld specs, and synthesized key events represent keystrokes. The held binding cannot be inspected even though dispatch treats it as a distinct gesture.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/resolutionInput.ts, packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: design
- cause: picker and synthesizer omit held-key input
- confidence: sure

## Files read

packages/devtools/src/toolkit/ActionTable.module.css
packages/devtools/src/toolkit/ActionTable.stories.tsx
packages/devtools/src/toolkit/ActionTable.tsx
packages/devtools/src/toolkit/ConflictTable.stories.tsx
packages/devtools/src/toolkit/ConflictTable.tsx
packages/devtools/src/toolkit/ResolutionControls.tsx
packages/devtools/src/toolkit/ResolutionView.module.css
packages/devtools/src/toolkit/ResolutionView.stories.tsx
packages/devtools/src/toolkit/ResolutionView.tsx
packages/devtools/src/toolkit/RouteTable.stories.tsx
packages/devtools/src/toolkit/RouteTable.tsx
packages/devtools/src/toolkit/ToolTable.stories.tsx
packages/devtools/src/toolkit/ToolTable.tsx
packages/devtools/src/toolkit/gridCells.tsx
packages/devtools/src/toolkit/resolutionInput.ts
packages/devtools/src/toolkit/tables.module.css
packages/devtools/src/toolkit/toolkit.fixtures.ts
packages/devtools/src/toolkit/useToolReflection.ts

<!-- done: 11 findings, files read: 18 -->
