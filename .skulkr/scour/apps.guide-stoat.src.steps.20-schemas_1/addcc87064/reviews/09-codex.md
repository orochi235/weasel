## The dispatch log drops Escape when it closes Arrange
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:96 (DispatchLog)
- scenario: Press A on the main canvas to open Arrange, then press Escape. The dispatcher handles Escape and closes Arrange without matching a binding. The log drops that record, so it omits the input that closed the keymap. Keep handled inputs even if no binding matched, and show how they were handled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: matched bindings used as a proxy for handled input
- confidence: sure

## The major-line control can display a count different from the grid's
- where: apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx:22 (AccentField)
- scenario: Type 2.5 into Major line every and press Enter. The number field accepts the fractional value inside its range and the preference keeps it, but the grid floors the count and accents every second line. The field and renderer should use the same whole-number count.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/20-schemas/prefs.ts
- size: line
- cause: a step of one affects nudges but does not validate typed counts
- confidence: sure

## Resizing a box leaves its label at the old center
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:88 (label)
- scenario: Select Start and drag its right resize handle outward while keeping the left edge fixed. The box grows but its text remains centered in the original 120-pixel label pose. The same happens to a drawn box because BoxInsert gives its child a fixed copy of the original dimensions. The label should stay centered in the resized box during the drag and after commit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx, apps/guide-stoat/src/steps/20-schemas/drawBox.ts
- size: design
- cause: the label's center comes from a static child pose
- confidence: sure

## The dispatch log can be unreachable for keyboard scrolling
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:106 (DispatchLog)
- scenario: In Safari, generate several dispatches in a short frame, then try to Tab into the log and scroll to an older record. The overflow list has no tab stop and its read-only tables have no focusable controls. The user can tab past the log but cannot focus it to scroll its contents with the keyboard.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unfocusable overflow container
- confidence: likely

## Turning off box snapping also turns off Alt-hover distance measurement
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:142 (StoatEditor)
- scenario: Select Start and Alt-hover Work to measure the gap. Uncheck To other boxes and repeat. The distance display disappears because the preference removes the entire spacing-hints preset, which owns both snapping and the separate Alt-hover measurement. The preference describes lining up dragged boxes, so measuring a gap should still work with it off.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one preference gates both the snap sources and the measurement contribution
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx
apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx
apps/guide-stoat/src/steps/20-schemas/GridField.tsx
apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx
apps/guide-stoat/src/steps/20-schemas/Stoat.css
apps/guide-stoat/src/steps/20-schemas/Stoat.tsx

<!-- done: 5 findings, files read: 6 -->
