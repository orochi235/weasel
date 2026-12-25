## Live resolution keeps old verdicts after the selection changes
- where: packages/devtools/src/toolkit/ResolutionView.tsx:100 (ResolutionView)
- scenario: In Toolkit Builder, select an object while inspecting an input whose action requires a selection. The stable canvas resolver reads the new selection when called, but the effect only runs when the input or listed props change, so the previous disabled verdict can persist until a picker changes.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/ToolkitBuilder.tsx
- size: design
- cause: no invalidation for changes to live resolver context
- confidence: sure

## The default resolution story promises a pan candidate its input cannot match
- where: packages/devtools/src/toolkit/ResolutionView.stories.tsx:14 (Default)
- scenario: Open Default. It starts on a primary-button drag over selected-body. The story promises an ambient pan below move, but the fixture's pan requires the middle button, so the ambient pan is absent.
- evidence: read
- severity: low
- fix: packages/devtools/src/toolkit/toolkit.fixtures.ts
- size: line
- cause: fixture button differs from the story's default input
- confidence: sure

## Route and conflict tables inspect the wrong binding when slots share an ID
- where: packages/devtools/src/toolkit/useToolReflection.ts:55 (slottedTools)
- scenario: Mount a registry tool and an ambient entry named hand, each with a different drag binding. Reflection keeps the registry entry and builds the routes and conflicts from it. The canvas uses routedEntries, which lets the ambient entry replace both the registry and preset entry. The tables can show a route the canvas cannot dispatch and omit the route it does dispatch.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/RouteTable.tsx
- size: function
- cause: reflection and dispatch use opposite slot precedence
- confidence: sure

## Standalone resolution picks a preset over an ambient entry with the same ID
- where: packages/devtools/src/toolkit/ResolutionView.tsx:113 (ResolutionView)
- scenario: Pass reflection.bindingTools to the standalone panel for a canvas with distinct ambient and preset bindings sharing an ID. The reflection array ends with presets, so the Map keeps the preset. The canvas keeps the ambient entry. A drag can resolve to a different action in the panel.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/useToolReflection.ts
- size: design
- cause: standalone resolver infers slot precedence from picker array order
- confidence: sure

## Resolution cannot inspect held-key actions
- where: packages/devtools/src/toolkit/resolutionInput.ts:24 (RESOLUTION_GESTURES)
- scenario: Inspect the registered offhand-tool binding for Space from toolOffhand.ts. The controls offer only key, whose synthesized event is rejected by the keyHeld matcher, and the key list ignores keyHeld specs. The user cannot ask which action starts when Space is held.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: function
- cause: picker models key presses only
- confidence: sure

## Resolution drops the physical key needed by code-based bindings
- where: packages/devtools/src/toolkit/resolutionInput.ts:98 (synthesizeInput)
- scenario: Inspect Bridge Paths with the path tools enabled. Its binding names j and KeyJ with Alt, so a physical KeyJ producing an Option character can match through code. The picker can only synthesize key j with no code and cannot reproduce the physical-key input. A binding declared solely by code has no usable picker entry.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ResolutionControls.tsx, packages/devtools/src/toolkit/ResolutionView.tsx
- size: design
- cause: key picker and event model omit code
- confidence: sure

## Action bindings show only the first distinct key in one spec
- where: packages/devtools/src/toolkit/ActionTable.tsx:83 (renderSpec)
- scenario: Pass a registered action with a single key spec naming Delete and Backspace, the same alternative-key form used by the pen fixture. Dispatch accepts either key. keySpecShortcut returns only the first distinct keycap, so the table lists Delete alone.
- evidence: read
- severity: medium
- fix: packages/devtools/src/toolkit/ActionTable.module.css
- size: function
- cause: single-chip projection of an alternative-key spec
- confidence: sure

## Action Table can report the wrong reason an action is unavailable
- where: packages/devtools/src/toolkit/ActionTable.tsx:30 (ActionTable)
- scenario: In a debug panel outside the active canvas's dep provider, inspect an action eligible only with a focused canvas. The active action scope can consider it ineligible, and useActionStates reports disabled with no reason for that verdict. The table independently asks the nearest dep provider and can get eligible through the missing-rule-context fallback, then displays disabled instead of ineligible.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ActionBar/useActionStates.ts
- size: function
- cause: disabled state and eligibility reason come from different scopes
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

<!-- done: 8 findings, files read: 18 -->
