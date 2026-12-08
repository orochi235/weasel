## An unrelated pointer release can consume the opening gesture
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:163 (useKeepOpeningRelease)
- scenario: Open an over-trigger Select with a pen while another pointer is down, then lift the second pointer first. Its release consumes the one-shot listener and can be suppressed if it is near the trigger. Lifting the pen can then select a row and immediately close the popup. Only the release from the pointer that opened the list should be intercepted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opening press stores no pointer ID
- confidence: sure

## Unmounting the Select leaves its press listeners on the window
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:180 (useTriggerPress)
- scenario: Press a Select whose enclosing panel unmounts during the press. The window retains the hook's pointerup and pointercancel handlers after teardown. If the pointer is released outside the document without delivering either event, the handlers and their captured state stay until some later pointer ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: window listener cleanup depends on a pointer event
- confidence: sure

## An over-trigger menu can keep selected-row positioning after its selection is cleared
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:69 (AlignOverTrigger)
- scenario: An open controlled Select with matching horizontal edges produces a fresh nudge of offset 8 and crossOffset 0 while the trigger bottom is 4px from the viewport top and the 12px edge clamp applies. Clear its key while leaving it open, then move the trigger near the bottom, such as by expanding the section above it. The missing-row branch keeps skipping the fallback update because both numbers equal BELOW. Select still sees a different object and keeps flipping disabled when the placeholder menu needs to flip.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/Select.tsx
- size: line
- cause: fallback mode uses identity while its update uses numeric equality
- confidence: sure

## Native form changes turn numeric option keys into strings
- where: packages/ui/src/components/Select/Select.tsx:177 (Select)
- scenario: A named Select<number> offers numeric IDs 1 and 2. When browser autofill changes the native select to the option with value "2", React Aria's HiddenSelect calls setValue with that DOM string. The wrapper casts it to T and saves or reports "2". The numeric collection has no string key "2", so an uncontrolled trigger can show the placeholder and the callback receives a string instead of the promised number.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM string keys reach the typed callback without resolution against the collection
- confidence: sure

## Resetting a form can lose an uncontrolled Select's initial key when it mounted mixed
- where: packages/ui/src/components/Select/Select.tsx:176 (Select)
- scenario: Mount a named uncontrolled Select with mixed and defaultSelectedKey="r", then resolve mixed mode and select Green. Resetting the form should restore Red. React Aria initialized its form-reset default from the null value passed during mixed mode because the wrapper consumes defaultSelectedKey without forwarding it. Its reset sends null, which the wrapper stores and delivers through a callback typed to receive a key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper owns the default key but leaves the native reset default to React Aria
- confidence: sure

## Fit width misses labels supplied by item wrapper components
- where: packages/ui/src/components/Select/optionLabels.tsx:27 (optionLabels)
- scenario: Define a reusable option component that takes a name prop and returns a SelectItem with that name as its label. Pass instances as children to a fitted Select. React Aria collects and displays the options, but the hidden sizer reads children and icon directly off the wrapper elements, so it sizes to the placeholder and longer selected labels are clipped.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: design
- cause: intrinsic width is inferred from the input JSX instead of the resolved collection
- confidence: sure

## A conditional false icon still creates an icon column
- where: packages/ui/src/components/Select/optionLabels.tsx:36 (withIcon)
- scenario: Use icon={showIcons && glyph} on a list of options with showIcons false. React renders no glyph, but withIcon emits an empty icon span with its own inline margin. That span forces table layout throughout the menu and can override centered or end-aligned rows. A false icon should leave the text-only layout in place.
- evidence: read
- severity: low
- fix:
- size: line
- cause: icon presence test treats empty boolean React nodes as visible content
- confidence: sure

## An open menu can stop aligning when its controlled selection changes
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:60 (AlignOverTrigger)
- scenario: Hold an open Select at a stable options array and use external controls to change its selected key among several visible rows. Each row change needs a new offset, but all changes share the same four-pass budget. After four corrections the list no longer moves to align the new selected row. Changing width or text alignment after exhausting the same budget also leaves a stale position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: the convergence cap accumulates across separate measurements and resets only on content identity
- confidence: sure

## Switching an open Select to below placement keeps the over-mode width and alignment
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:87 (AlignOverTrigger)
- scenario: Open a wide Select in over mode with a short selected label and switch its popup prop to below while open. The placement effect unmounts while the same popover stays mounted, leaving data-align behind. The below menu still bypasses the trigger-width minimum and can retain over-mode row alignment.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: alignment attribute set imperatively without teardown
- confidence: sure

## Local right-to-left direction aligns the wrong edge of a menu in an English locale
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:86 (AlignOverTrigger)
- scenario: Put an Arabic-valued Select in a dir="rtl" subtree inside an English locale provider. The trigger's start-aligned text sits at its right edge. The popover uses the React Aria locale direction and stays LTR. The placement effect sets data-align="start" using the trigger's RTL direction, so the LTR menu aligns rows at the left while the calculation measures their right edges. Selecting a short row in a list with longer rows reveals the mismatched text column.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one direction is used for two different CSS alignment contexts
- confidence: sure

## An icon-only rich label can be announced as an unnamed option
- where: packages/ui/src/components/Select/selectItem.tsx:100 (SelectItem)
- scenario: Supply an options-array entry with an aria-hidden color swatch as label and textValue="Red", following the component's instructions for rich labels. Typeahead finds Red, but React Aria uses textValue for lookup and derives the accessible name from the rendered label or aria-label. The row has no accessible name, and choosing it leaves the trigger without accessible value text.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: the textual fallback for rich labels is only passed to collection search
- confidence: sure

## Bare Select ignores its documented focus styling hooks
- where: packages/ui/src/components/Select/Select.module.css:73 (.bare .trigger[data-focus-visible])
- scenario: Set --wzl-select-focus-outline or --wzl-select-focus-shadow for a bare Select on a custom surface and Tab to it. The bare focus rule hard-codes the outline and removes the shadow, overriding the hooks it shares with the boxed variant. The requested focus indicator never appears.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bare focus declarations override the variable-backed frame rules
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

<!-- done: 12 findings, files read: 11 -->
