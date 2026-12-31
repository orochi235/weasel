## Label handlers replace root handlers when the badge has a single action surface
- where: packages/ui/src/components/Badge/Badge.tsx:256 (Badge)
- scenario: Put an onKeyDown handler on a clickable badge inside a keyboard-driven toolbar and a second onKeyDown in labelProps for the action target. Pressing a key on an ordinary badge calls only the label handler because both props are spread onto the same element. Adding onRemove moves the label handler onto a child and the same event can now reach the root handler by bubbling. The root's declared DOM handler should also receive the event on the single-surface badge.
- evidence: read
- severity: medium
- size: function
- cause: label attributes overwrite root event handlers
- confidence: sure

## Adding a tooltip to a removable span confines its click action to the inner label
- where: packages/ui/src/components/Badge/Badge.tsx:294 (Badge)
- scenario: Render <Badge as="span" onClick={open} onRemove={remove} tooltip="Details"><em>Draft</em></Badge> and click badge padding outside a custom label hit box, for example with labelProps={{style:{display:'inline-block',padding:0,margin:0}}}. Without the tooltip the padding click bubbles to the root action. With it, the root loses onClick and only the label receives it, so the same root click does nothing. This requires a tooltip and is distinct from the fixed unsplit span case.
- evidence: read
- severity: low
- size: function
- cause: click ownership changes with tooltip presence
- confidence: likely

## The remove button uses horizontal baseline compensation in vertical writing
- where: packages/ui/src/components/Badge/Badge.module.css:303 (.remove)
- scenario: Put a removable badge in a vertical-rl label. The remove control still subtracts its height from the physical top margin and offsets itself with physical bottom, shifting along the line and altering inline space. The baseline adjustment needs to operate across the line so the control remains centered beside the label and occupies its own inline space.
- evidence: read
- severity: low
- size: line
- cause: physical offsets used for block-axis alignment
- confidence: likely

## The wrapping story clips the badge's keyboard focus indicator
- where: packages/ui/src/components/Badge/Badge.stories.module.css:65 (.resizable)
- scenario: Resize the RemovableWrapping story until the clickable plain label spans the available width, then Tab to its action. The badge paints its outline 3px outside the inline box, but the resizable fixture clips at its content edges with no horizontal padding. The outline is cut where the badge fragment reaches the resize boundary. The demo should leave room for the focus indicator as well as the badge's in-flow width.
- evidence: read
- severity: low
- size: line
- cause: clipping container reserves no outline clearance
- confidence: likely

## The story's padding control rejects a pixel count entered as text
- where: packages/ui/src/components/Badge/Badge.stories.tsx:42 (meta)
- scenario: Enter 8 in the Default story's text control labeled as accepting px or a CSS padding string. Forge passes a string, so Badge generates per-side values of the unitless string 8. Adding those values to pixel insets in calc() invalidates the padding declaration. The control should apply 8px for a numeric pixel count or tell the user to enter a unit.
- evidence: read
- severity: low
- size: line
- cause: text control promises the number prop's pixel shorthand
- confidence: sure

## A badge style shorthand cannot override label padding longhands
- where: packages/ui/src/components/Badge/Badge.tsx:245 (Badge)
- scenario: In an unsplit badge use style={{padding: 4}} with labelProps={{style:{paddingLeft: 20}}}. The documented badge style priority implies 4px on the left too, but the object merge retains paddingLeft and liftPadding applies it after padding, yielding 20px. This lets a reusable label style defeat an explicit badge override.
- evidence: read
- severity: low
- size: function
- cause: style priority is lost when padding declarations are expanded after merging
- confidence: sure

## Files read

packages/ui/src/components/Badge/Badge.module.css
packages/ui/src/components/Badge/Badge.stories.module.css
packages/ui/src/components/Badge/Badge.stories.tsx
packages/ui/src/components/Badge/Badge.tsx
<!-- done: 6 findings, files read: 4 -->
