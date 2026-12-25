## An open panel’s keyboard fold control overlays its header actions
- where: packages/ui/src/components/Properties/PropertyPanel.css:37 (.foldTwistyTrailing.foldTwistyQuiet)
- scenario: Give a titled panel both `twisty="folded"` and a trailing Switch in `actions`. Tab to the twisty while the panel is open. The twisty becomes visible and pointer-active at the absolute inline end, which is also where the action sits. The focused disclosure and action should remain visually distinct and independently operable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyPanel.tsx
- size: function
- cause: absolute disclosure placement ignores the action slot
- confidence: likely

## A nested panel cannot opt out of its debug parent’s text selection
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:77 (PropertyPanel)
- scenario: Put a regular panel with `selectable={false}` inside a debug panel. The inner panel omits the attribute just as it does for an unset prop, so the outer panel’s descendant rule in family.css still enables text selection for the inner panel and its lists and rows. Explicit false should disable the inherited selection behavior.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/family.css
- size: function
- cause: false and absent selection attributes are indistinguishable
- confidence: sure

## Enabling panel disclosure remounts its contents
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:86 (PropertyPanel)
- scenario: Type into an uncontrolled text input in an open panel, then enable `collapsible` in response to a mode change while leaving the panel open. React replaces the original body subtree with a div containing a fresh subtree, discarding the input value and focus even though the contents never folded. The body should retain its identity while disclosure is enabled or disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional body wrapper changes the reconciliation path
- confidence: sure

## Read-only fields ignore the property list’s field height
- where: packages/ui/src/components/Properties/PropertyReadout.module.css:7 (.readout)
- scenario: Render a number PropertyField in a tight PropertyList and switch it to read-only, for example on entering an inspection mode. The boxed field uses the list’s field height, but the replacement readout uses the standalone control height, so the row grows even though the readout is documented as occupying the control’s place at its height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readout height bypasses the scoped field token
- confidence: sure

## Files read

packages/ui/src/components/Properties/PropertyList.css
packages/ui/src/components/Properties/PropertyList.stories.module.css
packages/ui/src/components/Properties/PropertyList.stories.tsx
packages/ui/src/components/Properties/PropertyList.tsx
packages/ui/src/components/Properties/PropertyNote.stories.tsx
packages/ui/src/components/Properties/PropertyPanel.css
packages/ui/src/components/Properties/PropertyPanel.stance.css
packages/ui/src/components/Properties/PropertyPanel.stories.module.css
packages/ui/src/components/Properties/PropertyPanel.stories.tsx
packages/ui/src/components/Properties/PropertyPanel.tsx
packages/ui/src/components/Properties/PropertyReadout.module.css

<!-- done: 4 findings, files read: 11 -->
