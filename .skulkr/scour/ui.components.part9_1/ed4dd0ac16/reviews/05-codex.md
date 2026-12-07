## Uncontrolled tabs keep showing the selected panel when its last enabled tab becomes disabled
- where: packages/ui/src/components/Tabs/Tabs.tsx:93 (KeepChosen)
- scenario: Select B, then mark both A and B disabled → the search returns null and leaves B selected and its panel visible. An uncontrolled set with the same all-disabled tabs should have no selection, as it does when opened in that state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback only updates when an enabled tab exists
- confidence: sure

## The controlled disabled-tab warning repeats for previously warned keys
- where: packages/ui/src/components/Tabs/Tabs.tsx:104 (WarnHeldShown)
- scenario: A controlled set shows disabled A, then disabled B, then disabled A again → A is warned about twice despite the function's once-per-key contract.
- evidence: read
- severity: low
- fix:
- size: function
- cause: warning deduplication remembers only the last key
- confidence: sure

## Switch keyboard focus disappears in forced-colors mode
- where: packages/ui/src/components/Switch/Switch.module.css:34 (focused track)
- scenario: Tab to a switch in a forced-colors theme → the track opts out of forced color adjustment, leaving the outline transparent and the shadow dependent on the ordinary theme token. For a theme with a focus color matching the forced palette around the control, the keyboard focus indication disappears.
- evidence: read
- severity: low
- fix:
- size: line
- cause: forced-colors override omits a system-color focus outline
- confidence: likely

## Initial tab fallback can select a key disabled through disabledKeys
- where: packages/ui/src/components/Tabs/Tabs.tsx:93 (KeepChosen)
- scenario: Render uncontrolled Tabs with disabledKeys containing A and with A before enabled B → the fallback only checks item props, so it selects A. The initial selection should skip A and show B, just as when A has the individual disabled prop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback ignores the collection state's disabled-key set
- confidence: sure

## A conditional label can leave a switch inside a Field unnamed
- where: packages/ui/src/components/Switch/Switch.tsx:67 (Switch)
- scenario: Render a Field labeled Wifi containing a Switch with children={showInlineLabel && 'Wifi'} while showInlineLabel is false → the empty label span counts as an own label, so the switch drops the Field's name and the Field drops its label target. The switch should take its name from the Field.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tests for undefined instead of visible label content
- confidence: sure

## React Aria SwitchContext cannot initialize or control the wrapped switch
- where: packages/ui/src/components/Switch/Switch.tsx:73 (Switch)
- scenario: A React Aria SwitchContext provider supplies isSelected=true and the wrapper has no explicit selection props → the wrapper passes its own false to RACSwitch, overriding the provider. A provider supplying defaultSelected=true also loses because RACSwitch is always controlled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper resolves state before merging React Aria context
- confidence: likely

## Vertical curved tabs acquire a second, straight rule
- where: packages/ui/src/components/Tabs/Tabs.module.css:23 (vertical tab list)
- scenario: Render orientation="vertical" Tabs within a curved Along → the positioned joined list fills the run's box and the vertical descendant selector gives it a border at the box's inline end beside the SVG rule. Only the curve should draw the rule for a joined list.
- evidence: read
- severity: low
- fix:
- size: line
- cause: straight-list vertical border selector also matches joined lists
- confidence: sure

## Curved tabs lose their accent selection marker in forced colors
- where: packages/ui/src/components/Tabs/Tabs.module.css:175 (rule marker)
- scenario: Enable forced colors and open curved Tabs → the SVG line and selection marker both use forced foreground strokes, and the selected and unselected text can use the same forced color. The curved selection should retain a contrasting system highlight as the straight selection does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: curved indicator lacks the straight indicator's forced-colors treatment
- confidence: likely

## A stale section selection returns when the arc story adds tabs back
- where: packages/ui/src/components/Tabs/lab/TabsArcView.tsx:39 (TabsArcView)
- scenario: Select Fonts with six tabs, drop to four tabs so Export is chosen, then raise the count to six → the selection jumps back to Fonts without any tab activation. The fallback to Export should persist while Export remains present.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback displayed without updating the selected section
- confidence: sure

## A long unbroken toast title overlaps its dismiss button
- where: packages/ui/src/components/Toast/Toast.module.css:52 (toast title)
- scenario: Add a toast titled with a long filename or URL without break opportunities → the content flex item shrinks but the title text paints outside it into the dismiss button and can extend off-screen. The title should wrap within its allotted width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: text can overflow the shrinkable content box
- confidence: sure

## A toast stack extends beyond its container on short screens
- where: packages/ui/src/components/Toast/Toast.module.css:13 (toast region)
- scenario: Render a bottom-corner region in a 240px-tall positioned panel and add five sticky toasts with multiline descriptions → the stack grows above the panel, potentially hiding older dismiss buttons behind a clipped edge. The stack should remain reachable within its assigned box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: corner positioning has no vertical bound or scroll handling
- confidence: sure

## The toast story shares sticky notifications across instances
- where: packages/ui/src/components/Toast/Toast.stories.tsx:14 (Interactive story queue)
- scenario: Click the sticky danger button and remount the story → the old notification remains in the module queue. Mount two story previews and a click in either one shows the toast in both, even though each preview has its own buttons.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story state is stored in a module-level queue
- confidence: sure

## Files read

packages/ui/src/components/Switch/Switch.module.css
packages/ui/src/components/Switch/Switch.stories.tsx
packages/ui/src/components/Switch/Switch.tsx
packages/ui/src/components/Switch/index.ts
packages/ui/src/components/Tabs/TabListAlong.tsx
packages/ui/src/components/Tabs/TabRule.tsx
packages/ui/src/components/Tabs/Tabs.module.css
packages/ui/src/components/Tabs/Tabs.stories.tsx
packages/ui/src/components/Tabs/Tabs.tsx
packages/ui/src/components/Tabs/index.ts
packages/ui/src/components/Tabs/lab/TabsArc.stories.module.css
packages/ui/src/components/Tabs/lab/TabsArc.stories.tsx
packages/ui/src/components/Tabs/lab/TabsArcView.tsx
packages/ui/src/components/TextArea/TextArea.module.css
packages/ui/src/components/TextArea/TextArea.stories.tsx
packages/ui/src/components/TextArea/TextArea.tsx
packages/ui/src/components/TextArea/index.ts
packages/ui/src/components/Toast/Toast.module.css
packages/ui/src/components/Toast/Toast.stories.module.css
packages/ui/src/components/Toast/Toast.stories.tsx
packages/ui/src/components/Toast/Toast.tsx

<!-- done: 12 findings, files read: 21 -->
