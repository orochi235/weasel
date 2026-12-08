## Trigger presses can leave window listeners behind after the Select unmounts
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:228 (useTriggerPress)
- scenario: Press a Select and switch tabs before releasing the mouse, then return after the release and unmount the Select. If the original window received neither release nor cancellation, both listeners stay registered. Repeating interrupted presses can accumulate listeners. Unmount should release the listeners immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-press listeners have no lifecycle cleanup
- confidence: sure

## A canceled opening press can swallow the next click inside the list
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:208 (useKeepOpeningRelease)
- scenario: A mouse press opens the over-list, then pointer capture or a gesture controller cancels that press without closing the list. Click a row at the same point immediately afterward. The document listener still holds the canceled press, and if the mouse reuses its pointer ID, it suppresses the fresh release as if it ended the original press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release guard never clears on cancellation
- confidence: likely

## Different icon widths pull a selected popup label away from its trigger text
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:90 (AlignOverTrigger)
- scenario: Select a row with a 12 px icon in a list that also has a 24 px icon. The trigger text follows its 12 px icon, while the popup text starts after the shared 24 px icon column. The over-placement calculation aligns the selected icon's leading edge and leaves the text 12 px away from its trigger column even when there is room to align it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/listbox.module.css
- size: function
- cause: icon-grid alignment substitutes a cell edge for the selected text edge
- confidence: sure

## Resetting an initially blank form Select passes null to a non-null selection callback
- where: packages/ui/src/components/Select/Select.tsx:184 (Select)
- scenario: Render an uncontrolled Select in a form with no default selection and a callback that calls `key.toUpperCase()`. Choose a string option and press Reset. React Aria restores its initial null through the same selection handler, and the wrapper calls the callback with null, causing it to throw despite the callback's declared string parameter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nullable React Aria selection is cast to a non-null key
- confidence: sure

## Native autofill changes numeric option keys into strings
- where: packages/ui/src/components/Select/Select.tsx:184 (Select)
- scenario: Give a named form Select numeric options 1 and 2 and let native autofill select 2 through its hidden select. The native change delivers "2". The wrapper casts it to the numeric type and stores it, so the React Aria collection lookup misses the numeric item and the callback receives a string instead of 2.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native option values reach the public callback without key normalization
- confidence: sure

## A required form Select cannot submit a selected empty-string option
- where: packages/ui/src/components/Select/Select.tsx:183 (Select)
- scenario: Give a required named Select options with keys "" for "None" and "daily" for "Daily". Pick "None" and submit. The rendered trigger has a selected option, but React Aria's native select serializes that key as the same empty value as its placeholder, and native validation blocks submission.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/selectItem.tsx
- size: design
- cause: legal option key collides with the native empty-selection sentinel
- confidence: sure

## An uncontrolled Select reopens when read-only mode is lifted
- where: packages/ui/src/components/Select/Select.tsx:182 (Select)
- scenario: Open a Select without an `open` prop, switch it to read-only while the list is open, then switch it back. The held branch forces React Aria's displayed state to false but leaves its internal state at true. On release it resumes that old state and reopens without a new gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: temporary controlled state masks the uncontrolled open state
- confidence: sure

## Popup alignment stops responding after four corrections with the same text
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:61 (AlignOverTrigger)
- scenario: Keep a controlled popup open, move its trigger vertically several times near the viewport edge and rerender after each move. Once four corrections are spent, change the selected key or available height again while leaving the options' text unchanged. The pass guard skips the new geometry and leaves the selected label at the previous offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifetime correction budget resets only on concatenated list text
- confidence: sure

## A conditional false icon adds space and switches the whole list to an icon grid
- where: packages/ui/src/components/Select/optionLabels.tsx:49 (withIcon)
- scenario: Pass `icon: showIcon && <Icon />` with `showIcon` false. React renders no glyph, but the helper still adds a span with an inline-end margin, and the CSS and over-popup measurement both see that span as a real icon. An entirely iconless list can gain an empty icon column and lose its normal centered or end alignment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invisible boolean children create icon wrappers
- confidence: sure

## Rerendering a settled Select can move its popup after the user scrolls it
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:109 (AlignOverTrigger)
- scenario: Open a scrollable over-list well below the viewport top, scroll down to browse, then rerender the Select through an unrelated parent update. Settling prevented another revealRow call, but the effect still measures the selected row at its scrolled position. With room to move and passes left, it shifts the entire popup toward the trigger to compensate for the user's scroll.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alignment keeps using the live scrolled row rectangle after settling
- confidence: sure

## A visual-only option stays unnamed even when textValue is supplied
- where: packages/ui/src/components/Select/selectItem.tsx:87 (SelectItem)
- scenario: Supply an option with `label: <span aria-hidden="true" className="redSwatch" />` and `textValue: 'Red'` through the options array. Typeahead can find it, but the row has no accessible name and the selected visual trigger contributes no value text. Supplying textValue is the documented way to make rich option content readable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Select/Select.tsx
- size: function
- cause: textValue feeds collection search without supplying accessible text
- confidence: sure

## A disabled Select can leave its popup interactive
- where: packages/ui/src/components/Select/Select.tsx:182 (Select)
- scenario: Open an uncontrolled Select, then disable it without a reason while the popup is still open. This sets React Aria's isDisabled on the trigger, but the wrapper only forces the popup shut and drops selection callbacks for the focusable held state. The previously open list remains available and clicking a row can still change the disabled field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: popup and selection guards omit the unreachable disabled state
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
