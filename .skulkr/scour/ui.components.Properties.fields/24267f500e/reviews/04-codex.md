## PropertyField drops the mixed state on its row
- where: packages/ui/src/components/Properties/PropertyField.tsx:82 (PropertyField)
- scenario: Render a changed row for a multi-selection with `mixed` set. Its control renders mixed, but the row keeps the changed accent on its label instead of the warning color that `PropertyRow` gives mixed state precedence for. The same omission affects sliders because both paths use the same row props.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mixed passed only to the control
- confidence: sure

## Multi-control fields are classified as single-control rows
- where: packages/ui/src/components/Properties/PropertyField.tsx:127 (rowShape)
- scenario: Render a normal number slider with a finite value. Its editable spinbutton and separate range input both end up in one label, which may contain only its own labeled control. The helper also returns false for a color control with an opacity track or a number control with stepper buttons, so those composite controls produce the same invalid label markup.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/NumberControls.tsx
- size: function
- cause: row shape ignores the editable slider readout
- confidence: sure

## A group's spacing override leaves its field dimensions at the outer list's spacing
- where: packages/ui/src/components/Properties/PropertyGroup.css:22 (.groupBody)
- scenario: Put a `PropertyGroup spacing="tight"` with number and select fields inside a `PropertyList spacing="loose"`. The body uses the tight row and column gaps, but the fields keep the loose height and padding. The list computes `--wzl-field-h`, `--wzl-field-pad-x`, and `--wzl-select-h` at its own element, and the group inherits those resolved values even though it overrides the underlying spacing tokens.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: field dimensions resolve at the outer list
- confidence: sure

## Folding a described group leaves its body help visible
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Open a collapsible group with a paragraph in `description`, then fold it. The rows vanish but the paragraph above them still occupies space. The twisty also reports collapsed and points only to the rows, although the note is content for those rows. The group should fold the help together with the content it explains.
- evidence: read
- severity: low
- fix:
- size: line
- cause: note rendered outside the collapsible body
- confidence: sure

## A conditional group description can render an empty paragraph
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Pass `description={showHelp && 'Adjust the filter.'}` and turn `showHelp` off. React draws no text for false, but the group still inserts a `PropertyNote` paragraph with a bottom margin, so a group with no visible description retains extra space above its rows. Passing null has the same effect.
- evidence: read
- severity: low
- fix:
- size: line
- cause: description check treats null and booleans as visible
- confidence: sure

## The HeaderSlots story's Remove buttons cannot remove their groups
- where: packages/ui/src/components/Properties/PropertyGroup.stories.tsx:107 (HeaderSlots)
- scenario: Click the button named Remove Glow. The Effects story renders from a fixed tuple, and the button provides no action to remove the clicked entry. The group stays in place even though the story presents the button as a working remove action.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remove button has no handler or editable list
- confidence: sure

## A stacked auto readout changes the case of the value
- where: packages/ui/src/components/Properties/PropertyAutoReadout.tsx:9 (PropertyAutoReadout)
- scenario: Use `<PropertyAutoReadout value="12px" />` in a default stacked `PropertyRow`. The row puts the readout inside its label line, so the value inherits the label's uppercase transform and renders as `12PX`. The same value renders as `12px` in the inline story because the readout is outside the label. Only the word “auto” should take the label case.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyRow.auto.css
- size: line
- cause: value inherits the stacked label's case
- confidence: sure

## A conditional slider readout can hide the editable value even when it renders nothing
- where: packages/ui/src/components/Properties/PropertyField.tsx:99 (PropertyField)
- scenario: Pass `readout={auto && 'auto'}` to a slider with a finite value. When auto becomes false, the false value passes the slider's nullish replacement check, but `PropertyRow` draws no readout for it. The slider loses the visible value and its editable spinbutton instead of restoring the default editable readout when the custom text disappears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/NumberControls.tsx
- size: line
- cause: slider and row disagree on whether a React node draws a readout
- confidence: sure

## Inline sliders put their help description on the range instead of the editable tab stop
- where: packages/ui/src/components/Properties/PropertyField.tsx:99 (PropertyField)
- scenario: Tab to a described inline slider with a finite value. The range comes first in the row's DOM, so row help adds `aria-describedby` to the range, whose tab index is -1. The editable spinbutton is the tab stop and lacks the supplied description. A stacked slider does describe its spinbutton because the readout appears earlier in the DOM there.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/rowHelp.ts, packages/ui/src/components/Properties/NumberControls.tsx
- size: function
- cause: description target selected by DOM order instead of tab stop
- confidence: sure

## A conditional help label can leave no hover target
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:48 (PropertyHelp)
- scenario: A table cell has its own label and adds `<PropertyHelp within="tr" description="…" children={showExtraLabel && 'Size'} />`. With `showExtraLabel` false and the default icon setting, help draws an empty span as its hover target and omits the icon. The standalone row affordance should remain available when the supplied children render nothing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: null check treats false and empty strings as drawn labels
- confidence: sure

## Row help mounts rich auto values twice while the tooltip is open
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:80 (PropertyHelp)
- scenario: Pass a value component containing a stable DOM id as `autoValue` on a row. The hidden description mounts the component immediately, and hovering the help mounts it a second time in the tooltip. The document then has two elements with the same id, and any effects of the value component also run in the hidden description. The description needs the value's accessible text without mounting a second copy of its visual component.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the description portal renders the visual React node
- confidence: sure

## Help rendered into another document uses the host document for descriptions and Escape
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:82 (PropertyHelp)
- scenario: A host React app portals a properties panel into a same-origin iframe. The iframe's row control receives the help id, but the hidden description is attached to the host page's body, outside the control's document. Escape in the iframe also never reaches the host document listener registered for a bare label. Both operations need the document that owns the row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global document used for a DOM element owned by another document
- confidence: sure

## Files read

packages/ui/src/components/Properties/Properties.metrics.stories.tsx
packages/ui/src/components/Properties/Properties.module.css
packages/ui/src/components/Properties/PropertyAutoReadout.stories.tsx
packages/ui/src/components/Properties/PropertyAutoReadout.tsx
packages/ui/src/components/Properties/PropertyCaption.tsx
packages/ui/src/components/Properties/PropertyControl.stories.tsx
packages/ui/src/components/Properties/PropertyField.stories.module.css
packages/ui/src/components/Properties/PropertyField.stories.tsx
packages/ui/src/components/Properties/PropertyField.tsx
packages/ui/src/components/Properties/PropertyGroup.css
packages/ui/src/components/Properties/PropertyGroup.stories.tsx
packages/ui/src/components/Properties/PropertyGroup.tsx
packages/ui/src/components/Properties/PropertyHelp.module.css
packages/ui/src/components/Properties/PropertyHelp.stories.tsx
packages/ui/src/components/Properties/PropertyHelp.tsx

<!-- done: 12 findings, files read: 15 -->
