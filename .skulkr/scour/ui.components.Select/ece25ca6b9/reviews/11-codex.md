## An unrelated pointer can consume the opening release guard
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:164 (useKeepOpeningRelease)
- scenario: Open the menu with a pen down and lift a second finger nearby before lifting the pen. The guard consumes the first pointerup regardless of pointer ID, can suppress the finger's release, and leaves the pen's opening release unguarded. A cancellation of the opening pointer also leaves the guard armed for a later pointerup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release guard has no pointer identity or cancellation handling
- confidence: sure

## Unmounting during a trigger press leaves listeners on the window
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:192 (useTriggerPress)
- scenario: A toolbar removes the Select on mouse-down without an ensuing pointerup or pointercancel in its window, such as when the release occurs outside the browser. Both window listeners retain the removed component's press state until a future release reaches the window. Unmounting should remove them immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: listener lifetime tied only to release
- confidence: sure

## An open menu keeps its old alignment after its selected label moves
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:56 (AlignOverTrigger)
- scenario: Open an end-aligned Select and let a web font finish loading while it remains open. The value and option text widths can change by different amounts, changing the horizontal correction. React Aria can reposition the popover with the existing crossOffset, but this measurement runs only on a React render and never observes those layout changes, so the selected label can stay offset from the trigger.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alignment invalidation depends on React renders
- confidence: likely

## A narrow option's icon leaves its label out of alignment with the trigger
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:101 (AlignOverTrigger)
- scenario: Give one option a 12px glyph and another a 32px glyph and open the over-trigger list on the first option with room on screen. The two icon starts line up, but the popup label starts after the shared 32px column while the trigger label starts after its own 12px icon. The selected option's label jumps 20px, although the over-trigger placement is defined by the label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.module.css, packages/ui/src/components/Select/optionLabels.tsx
- size: design
- cause: shared popup icon column and intrinsic trigger icon width
- confidence: sure

## A fitted trigger retains caret spacing when its theme hides the caret
- where: packages/ui/src/components/Select/Select.module.css:203 (.fit .trigger)
- scenario: Render a boxed width="fit" Select inside a property row, which sets --wzl-select-chevron to none. The caret stops generating a box, but the explicit two-column grid retains the column gap, enlarging the trigger beyond its widest label even with the row's zero padding.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explicit empty grid track still takes a gutter
- confidence: sure

## The top-edge story can pass without exercising selected-row placement
- where: packages/ui/src/components/Select/Select.stories.tsx:222 (AtTheTopEdge.play)
- scenario: The list opens but a regression leaves Nov unselected. The polling loop reaches its limit and accepts any overlay it found. A list hanging below the trigger can satisfy the top-edge assertion, so the example passes without exercising the selected-row alignment it claims to check.
- evidence: read
- severity: low
- fix:
- size: line
- cause: polling success condition is missing from the final assertion
- confidence: sure

## Controlled selection changes can exhaust alignment for the rest of an open menu
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:59 (AlignOverTrigger)
- scenario: Keep a menu open with open={true}, keep its options array stable, and move selectedKey through several different rows while there is room to align them. Each successful move uses one of the four correction passes. Once the counter reaches four, the next selected row cannot be aligned until the options reference changes or the menu is closed and reopened.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: convergence counter is shared across distinct selections
- confidence: sure

## A conditional icon that renders nothing still reserves space and changes list layout
- where: packages/ui/src/components/Select/optionLabels.tsx:35 (withIcon)
- scenario: Pass icon={showIcon && <svg />} with showIcon false. React renders no glyph, but withIcon creates a span with an inline-end margin. The trigger and fit sizer reserve space for the absent glyph, and the list switches every row to the icon grid because the empty span matches :has(.optionIcon).
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty React boolean nodes count as icons
- confidence: sure

## Files read
packages/ui/src/components/Select/Select.fontOptions.stories.module.css
packages/ui/src/components/Select/Select.fontOptions.stories.tsx
packages/ui/src/components/Select/Select.module.css
packages/ui/src/components/Select/Select.stories.module.css
packages/ui/src/components/Select/Select.stories.tsx
packages/ui/src/components/Select/Select.tsx
packages/ui/src/components/Select/alignOverTrigger.tsx
packages/ui/src/components/Select/index.ts
packages/ui/src/components/Select/listbox.module.css
packages/ui/src/components/Select/optionLabels.tsx
packages/ui/src/components/Select/selectItem.tsx
<!-- done: 8 findings, files read: 11 -->
