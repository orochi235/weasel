## Disabled header menus leave their commands runnable
- where: packages/labkit/src/chrome/headerMenuEntries.ts:25 (headerMenuRows)
- scenario: Disable an Export submenu while an export is in progress, leaving its Export PNG child enabled. The menu cannot open that submenu, but the lab still registers Export PNG as an enabled command because the traversal discards ancestor state. Disabling the whole header menu has the same effect. Command availability should respect both levels.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabCommands.tsx
- size: function
- cause: inherited disabled state is discarded
- confidence: sure

## A slash in a menu key can alias a nested command
- where: packages/labkit/src/chrome/headerMenuEntries.ts:6 (labMenuEntryCommandId)
- scenario: Give a top-level preset the key "landscape/wide" and put a preset keyed "wide" inside the "landscape" submenu. The menu paths are distinct, but LabCommands gives both rows the same React key and action id. Both presets should have distinct commands.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unescaped path separator
- confidence: sure

## Header bindings accept gestures the lab dispatcher cannot hear
- where: packages/labkit/src/chrome/labTypes.ts:40 (LabHeaderItem)
- scenario: Set a header command's keys to a valid drag gesture such as { kind: 'drag' }. The command type accepts it and registration installs it on the lab registry, but LabKeys has no pointer surface and the command never fires from that gesture. The header binding type should reject gestures its dispatcher cannot hear.
- evidence: read
- severity: low
- fix:
- size: design
- cause: header keys inherit the generic gesture type
- confidence: sure

## Files read

packages/labkit/src/chrome/ChromeRegions.stories.tsx
packages/labkit/src/chrome/LabChrome.tsx
packages/labkit/src/chrome/builtins.tsx
packages/labkit/src/chrome/headerMenuEntries.ts
packages/labkit/src/chrome/index.ts
packages/labkit/src/chrome/labTypes.ts
packages/labkit/src/chrome/merge.ts
<!-- done: 3 findings, files read: 7 -->
