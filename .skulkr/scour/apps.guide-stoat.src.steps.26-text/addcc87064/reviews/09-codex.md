## Resizing a box leaves its label centered and wrapped in the old rectangle
- where: apps/guide-stoat/src/steps/26-text/document.ts:42 (label)
- scenario: Resize Start from 120×80 to 60×40 using its bottom-right handle → the child text still lays out in its original 120×80 rectangle, so its center is now on the bottom-right corner instead of the center of the resized box. Drawn and added boxes likewise store a one-time copy of the dimensions.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/BoxInsert.tsx, apps/guide-stoat/src/steps/26-text/edits.ts, apps/guide-stoat/src/steps/26-text/label.ts
- size: design
- cause: label dimensions are independent of the parent box after insertion
- confidence: sure

## The color slider announces the previous swatch during a drag
- where: apps/guide-stoat/src/steps/26-text/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag Start's slider from blue to orange without releasing → the thumb and canvas preview advance but the thumb's aria-valuetext still says the stored blue hex. The slider prefers the supplied thumb valueText over its current numeric value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: accessible value text tracks the stored value only
- confidence: sure

## Add box can consume a slot in an invisible lane
- where: apps/guide-stoat/src/steps/26-text/edits.ts:34 (laneOf)
- scenario: Hide Lane in Paint order, then press Add box → the button stays enabled and writes a box under the hidden lane. Nothing appears on the canvas, but one of the lane's four slots is consumed. The command should decline when it has no visible lane to add to.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lane lookup uses structural render order without checking visibility
- confidence: sure

## Clearing a box label leaves its list row without a box name
- where: apps/guide-stoat/src/steps/26-text/SelectionList.tsx:29 (nameOf)
- scenario: Double-click Start, select all of its label, delete it, and press Enter → the Start row contains only its page caption. A box whose label has actually been removed gets its node ID as a fallback, but a committed empty or whitespace-only label suppresses that fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: existing blank label bypasses fallback naming
- confidence: sure

## The box insert type advertises fill and stroke overrides that it drops
- where: apps/guide-stoat/src/steps/26-text/BoxInsert.tsx:15 (InsertExtrasByKind.box)
- scenario: Use the insert dep's documented style contract with `{ kind: 'box', style: { fill: null, stroke: null } }` → it typechecks, but the box still receives both preference paints. Stroke width is read from the same options record, so a style mixing width and paint overrides is only partly honored.
- evidence: read
- severity: low
- fix:
- size: design
- cause: broad shared extras type for a partially implemented style contract
- confidence: sure

## Files read

apps/guide-stoat/src/steps/26-text/BoxColorSlider.tsx
apps/guide-stoat/src/steps/26-text/BoxInsert.tsx
apps/guide-stoat/src/steps/26-text/SelectionList.tsx
apps/guide-stoat/src/steps/26-text/Stoat.css
apps/guide-stoat/src/steps/26-text/Stoat.tsx
apps/guide-stoat/src/steps/26-text/StylePanel.tsx
apps/guide-stoat/src/steps/26-text/commands.ts
apps/guide-stoat/src/steps/26-text/connect.ts
apps/guide-stoat/src/steps/26-text/document.ts
apps/guide-stoat/src/steps/26-text/drawBox.ts
apps/guide-stoat/src/steps/26-text/edits.ts
apps/guide-stoat/src/steps/26-text/file.ts
apps/guide-stoat/src/steps/26-text/fonts.ts
apps/guide-stoat/src/steps/26-text/label.ts
apps/guide-stoat/src/steps/26-text/link.ts
apps/guide-stoat/src/steps/26-text/model.ts
apps/guide-stoat/src/steps/26-text/paint.ts
apps/guide-stoat/src/steps/26-text/preset.ts
<!-- done: 5 findings, files read: 18 -->
